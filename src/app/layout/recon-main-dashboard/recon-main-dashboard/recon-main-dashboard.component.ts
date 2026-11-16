import { Component, OnInit, OnDestroy, ViewChild } from "@angular/core";
import { Router } from "@angular/router";
import { ReconMainDashboardService } from "../recon-main-dashboard.service";
import { FormControl } from "@angular/forms";
import { BaseChartDirective } from "ng2-charts";
import { forkJoin, map, Observable, of, Subscription, take, tap } from "rxjs";
import { catchError, finalize } from "rxjs/operators";
import { SystemMonitoringService } from "src/app/admin/dashboard/system-monitoring/system-monitoring.service";
import {
  ApexChart, ApexAxisChartSeries, ApexXAxis, ApexYAxis,
  ApexStroke, ApexFill, ApexDataLabels, ApexTooltip, ApexGrid,
  ApexLegend, ApexNonAxisChartSeries, ApexPlotOptions,
} from "ng-apexcharts";
import { AuditService } from "src/app/admin/dashboard/auditing/services/audit.service";
import { DatePipe } from "@angular/common";
import { DashboardFilters } from "src/app/shared/components/dashboard-filter/dashboard-filter.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";
import { AiDashboardSessionService } from "src/app/core/service/ai-dashboard-session.service";
import { AiDashboardService } from "src/app/admin/ai-dashboards/services/ai-dashboard.service";
import { OpenDashboardTab, SavedDashboard } from "src/app/data/types/saved-dashboard.types";
import { SaveDashboardFormValue } from "src/app/admin/ai-dashboards/components/save-dashboard-dialog/save-dashboard-dialog.component";
import { DashboardPromptSubmit } from "src/app/admin/ai-dashboards/components/new-dashboard-canvas/new-dashboard-canvas.component";
import { SwitcherEntry } from "../dashboard-switcher/dashboard-switcher.component";

interface AnalyticsSummaryItem {
  count: number;
  amount: number;
  percentage: string;
}

interface AnalyticsSummary {
  matched: AnalyticsSummaryItem;
  exception: AnalyticsSummaryItem;
  autoReversal: AnalyticsSummaryItem;
  totalCount: number;
  totalAmount: number;
}

interface KpiCard {
  label: string; value: number; change: string; icon: string;
  bgColor: string; iconColor: string; badgeClass: string; barColor: string; percent: number;
}

interface ModuleBreakdown { name: string; count: number; }

interface GlAnalyticsValue { count: number; amount: number; countPercentage: number; }
type ModuleAnalyticsSummary = Record<string, GlAnalyticsValue>;

interface KpiTheme {
  icon: string; bgColor: string; iconColor: string; badgeClass: string; barColor: string;
}

interface TrendData {
  labels: string[];
  seriesByStatus: Record<string, number[]>;
}

export type TrendChartOptions = {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis;
  stroke: ApexStroke;
  fill: ApexFill;
  dataLabels: ApexDataLabels;
  tooltip: ApexTooltip;
  grid: ApexGrid;
  colors: string[];
  legend: ApexLegend;
};

export type DonutChartOptions = {
  series: ApexNonAxisChartSeries;
  chart: ApexChart;
  labels: string[];
  colors: string[];
  legend: ApexLegend;
  dataLabels: ApexDataLabels;
  plotOptions: ApexPlotOptions;
  tooltip: ApexTooltip;
};

@Component({
  selector: "app-recon-main-dashboard",
  templateUrl: "./recon-main-dashboard.component.html",
  styleUrls: ["./recon-main-dashboard.component.scss"],
  standalone: false,
})
export class ReconMainDashboardComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;

  /** Fixed label/subtitle for the built-in system dashboard (switcher entry 0). */
  readonly defaultDashboardLabel = 'Reconciliation Overview';

  recentRecons: any[] = [];
  loadingRecentRecons = false;
  expandedReconIds = new Set<number>();

  reconciliationKpis = {
    totalTransactions: 0,
    matched: 0,
    exceptions: 0,
    reversals: 0,
  };

  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;
  selectedPeriod = new FormControl("day");
  isLoading = false;
  loadingKpiCards = false;
  isRefreshing = false;

  activePeriod = "7d";
  periods = ["7d", "14d", "30d"];
  matchRate = 90;
  pendingHttum = 1_998;
  referenceDate: Date = new Date();
  filters: DashboardFilters = {};
  moduleChartConfig = { maxSlices: 8 };
  dashboardPrefillFilters: DashboardFilters | null = null;
  allowedModules: any[] | null = null;

  kpiCards: KpiCard[] = this.getDefaultKpiCards();
  moduleBreakdown: ModuleBreakdown[] = [];
  private readonly matchedKpiTheme: KpiTheme = {
    icon: "CircleCheck", bgColor: "bg-green-50", iconColor: "text-green-500",
    badgeClass: "bg-green-50 text-green-600", barColor: "bg-green-500",
  };
  private readonly resolvedKpiTheme: KpiTheme = {
    icon: "CheckCircle", bgColor: "bg-green-50", iconColor: "text-green-500",
    badgeClass: "bg-green-50 text-green-600", barColor: "bg-green-500",
  };
  private readonly exceptionKpiTheme: KpiTheme = {
    icon: "TriangleAlert", bgColor: "bg-red-50", iconColor: "text-red-400",
    badgeClass: "bg-red-50 text-red-500", barColor: "bg-red-400",
  };
  private readonly genericKpiThemes: KpiTheme[] = [
    { icon: "RefreshCw", bgColor: "bg-purple-50", iconColor: "text-purple-500", badgeClass: "bg-purple-50 text-purple-600", barColor: "bg-purple-500" },
    { icon: "Layers", bgColor: "bg-amber-50", iconColor: "text-amber-500", badgeClass: "bg-amber-50 text-amber-600", barColor: "bg-amber-500" },
    { icon: "Activity", bgColor: "bg-teal-50", iconColor: "text-teal-500", badgeClass: "bg-teal-50 text-teal-600", barColor: "bg-teal-500" },
  ];
  private readonly donutColorPalette = [
    "#2A5CAA", "#00a5e4", "#34d399", "#f59e0b", "#a78bfa",
    "#f43f5e", "#14b8a6", "#eab308", "#6366f1", "#84cc16",
  ];
  donutColors: string[] = [];
  trendChart!: TrendChartOptions;
  donutChart!: DonutChartOptions;
  private trendData: Record<string, TrendData> = {};

  constructor(
    private reconService: ReconMainDashboardService,
    private router: Router,
    private dialog: MatDialog,
    private snackbar: NotificationToastService,
    private sessionService: AiDashboardSessionService,
    private aiDashboardApi: AiDashboardService,
  ) { }

  // ── AI dashboard tab state ────────────────────────────────────────────────
  /**
   * Active tab index:
   *   0   = default system dashboard (this component's existing content)
   *   1+  = AI-generated dashboard tabs (from AiDashboardSessionService)
   *   -1  = new dashboard canvas
   */
  activeTabIndex = 0;
  aiTabs: OpenDashboardTab[] = [];
  /** The user's saved AI dashboards — feeds the switcher popover. */
  savedDashboards: SavedDashboard[] = [];
  showNewCanvas = false;
  showSavePrompt = false;
  savingDashboard = false;
  private savePromptTimer: any = null;
  private tabsSub?: Subscription;
  private activeIndexSub?: Subscription;

  ngOnInit(): void {
    this.isLoading = true;
    this.getDashboardVisibleModules().subscribe((modules) => {
      this.allowedModules = modules;
      this.applyModuleBreakdownFromAllowedModules(modules);

      const first = modules[0];
      if (first) {
        const gls = first.gls || [];
        this.dashboardPrefillFilters = {
          subsidiaryId: first.subsidiaryId ?? undefined,
          moduleId: first.id ?? undefined,
          glAccountId: gls.length === 1 ? gls[0].id : undefined,
          startDate: first.latestSuccessfulReconDate ?? undefined,
        };

        // Send defaults to endpoint
        this.filters = {
          subsidiaryId: this.dashboardPrefillFilters.subsidiaryId,
          moduleId: this.dashboardPrefillFilters.moduleId,
          glAccountId: this.dashboardPrefillFilters.glAccountId,
          startDate: this.dashboardPrefillFilters.startDate,
        };

        this.buildKpiCardsFromModuleAnalytics(first.analyticsSummary);
        this.loadRecentRecons(first.id);
      }

      // First load only: KPI cards
      this.loadDashboard(!!first);
    });

    this.selectedPeriod.valueChanges.subscribe(() => {
      this.loadDashboard();
    });

    // ── AI dashboard tab wiring ───────────────────────────────────────────
    // Load the user's saved dashboards for the switcher popover
    this.loadSavedDashboards();

    // Consume any spec queued from chat widget or manage page
    const queued = this.sessionService.consumeQueuedSpec();
    if (queued) {
      this.sessionService.addTab(queued.spec, queued.savedId);
    }

    // Check if navigation state requests opening the new canvas directly
    const navState = window.history.state as any;
    if (navState?.openNewCanvas) {
      this.sessionService.setActiveTabIndex(-1);
    }

    // Keep local state in sync with session service
    this.tabsSub = this.sessionService.tabs$.subscribe(tabs => {
      this.aiTabs = tabs;
    });
    this.activeIndexSub = this.sessionService.activeTabIndex$.subscribe(idx => {
      this.activeTabIndex = idx;
      this.showNewCanvas = idx === -1;
    });
  }

  ngOnDestroy(): void {
    this.tabsSub?.unsubscribe();
    this.activeIndexSub?.unsubscribe();
    if (this.savePromptTimer) clearTimeout(this.savePromptTimer);
  }

  // ── Dashboard switcher ────────────────────────────────────────────────────

  /** Load the user's saved AI dashboards for the switcher popover. */
  private loadSavedDashboards(): void {
    this.aiDashboardApi.listDashboards(0, 100).subscribe({
      next: (res) => (this.savedDashboards = res.dashboards ?? []),
      error: () => (this.savedDashboards = []),
    });
  }

  /**
   * Builds the switcher rows from the permanent default dashboard, the user's saved
   * dashboards, and any open-but-unsaved AI tabs. The default dashboard is always
   * pinned first as a favourite and is active when no AI tab/canvas is showing.
   */
  get switcherEntries(): SwitcherEntry[] {
    const entries: SwitcherEntry[] = [
      {
        key: 'default',
        label: this.defaultDashboardLabel,
        subtitle: 'Live reconciliation overview',
        kind: 'default',
        favourite: true,
        active: this.activeTabIndex === 0 && !this.showNewCanvas,
      },
    ];

    const activeSavedId = this.activeAiTab?.savedId;
    for (const d of this.savedDashboards) {
      entries.push({
        key: d.id,
        label: d.name,
        subtitle: this.dashboardRecency(d),
        kind: 'saved',
        favourite: !!d.favourite,
        savedId: d.id,
        active: activeSavedId === d.id,
      });
    }

    // Open AI tabs that haven't been saved yet aren't in savedDashboards — surface
    // them so the user can switch back to a dashboard they just generated.
    this.aiTabs.forEach((t, i) => {
      if (!t.savedId) {
        entries.push({
          key: t.id,
          label: t.label,
          subtitle: 'Unsaved · AI-generated',
          kind: 'saved',
          favourite: false,
          tabId: t.id,
          active: this.activeTabIndex === i + 1,
        });
      }
    });

    return entries;
  }

  get activeLabel(): string {
    if (this.showNewCanvas) return 'New Dashboard';
    return this.activeAiTab?.label ?? this.defaultDashboardLabel;
  }

  get activeSubtitle(): string {
    if (this.showNewCanvas) return 'Describe the dashboard you want the AI to build';
    const tab = this.activeAiTab;
    if (tab) return tab.isSaved ? 'AI-generated dashboard' : 'Unsaved · AI-generated dashboard';
    return 'Live reconciliation overview';
  }

  get activeIsSaved(): boolean {
    return !!this.activeAiTab?.isSaved;
  }

  onSwitcherSelect(entry: SwitcherEntry): void {
    if (entry.kind === 'default') {
      this.activateTab(0);
      return;
    }
    if (entry.tabId) {
      const idx = this.aiTabs.findIndex(t => t.id === entry.tabId);
      if (idx !== -1) {
        this.activateTab(idx + 1);
        this.onAiTabActivated(this.aiTabs[idx]);
      }
      return;
    }
    if (entry.savedId) {
      const saved = this.savedDashboards.find(d => d.id === entry.savedId);
      if (saved) this.sessionService.openSavedDashboard(saved);
    }
  }

  onToggleFavourite(entry: SwitcherEntry): void {
    if (!entry.savedId) return;
    const saved = this.savedDashboards.find(d => d.id === entry.savedId);
    if (!saved) return;
    const next = !saved.favourite;
    saved.favourite = next; // optimistic
    this.aiDashboardApi.setFavourite(saved.id, next).subscribe({
      next: (updated) => (saved.favourite = updated?.favourite ?? next),
      error: () => {
        saved.favourite = !next; // revert
        this.snackbar.alertError('Could not update favourite.');
      },
    });
  }

  goToManageDashboards(): void {
    this.router.navigate(['/admin/ai-dashboards']);
  }

  private dashboardRecency(d: SavedDashboard): string {
    const iso = d.lastRunAt || d.updatedAt;
    if (!iso) return 'AI-generated dashboard';
    const then = new Date(iso).getTime();
    if (isNaN(then)) return 'AI-generated dashboard';
    const days = Math.floor((Date.now() - then) / 86_400_000);
    if (days <= 0) return 'Opened today';
    if (days === 1) return 'Opened yesterday';
    return `Opened ${days} days ago`;
  }

  // ── Tab management ────────────────────────────────────────────────────────

  activateTab(index: number): void {
    this.showNewCanvas = false;
    this.showSavePrompt = false;
    this.sessionService.setActiveTabIndex(index);
  }

  openNewCanvas(): void {
    this.showNewCanvas = true;
    this.showSavePrompt = false;
    this.sessionService.setActiveTabIndex(-1);
  }

  closeTab(aiTabIndex: number, event: MouseEvent): void {
    event.stopPropagation();
    this.sessionService.closeTab(aiTabIndex);
    this.showSavePrompt = false;
  }

  get activeAiTab(): OpenDashboardTab | null {
    if (this.activeTabIndex <= 0) return null;
    return this.aiTabs[this.activeTabIndex - 1] ?? null;
  }

  onAiTabActivated(tab: OpenDashboardTab): void {
    if (!tab.isSaved) {
      if (this.savePromptTimer) clearTimeout(this.savePromptTimer);
      this.savePromptTimer = setTimeout(() => { this.showSavePrompt = true; }, 4000);
    }
  }

  onNewDashboardPrompt(event: DashboardPromptSubmit): void {
    // Close canvas, return to default tab — user will type in the chat widget
    this.sessionService.setActiveTabIndex(0);
    this.snackbar.alertInfo(`Open the AI assistant and ask: "${event.prompt}"`);
  }

  onSaveDashboard(value: SaveDashboardFormValue): void {
    const tab = this.activeAiTab;
    if (!tab) return;
    this.savingDashboard = true;
    this.aiDashboardApi.saveDashboard({
      name: value.name,
      description: value.description || undefined,
      spec: tab.spec,
    }).subscribe({
      next: (saved) => {
        this.sessionService.markTabSaved(tab.id, saved.id, saved.name);
        if (!this.savedDashboards.some(d => d.id === saved.id)) {
          this.savedDashboards = [saved, ...this.savedDashboards];
        }
        this.showSavePrompt = false;
        this.savingDashboard = false;
        this.snackbar.alertSuccess('Dashboard saved!');
      },
      error: () => {
        this.savingDashboard = false;
        this.snackbar.alertError('Could not save dashboard.');
      },
    });
  }

  onDismissSavePrompt(): void {
    this.showSavePrompt = false;
    if (this.savePromptTimer) clearTimeout(this.savePromptTimer);
  }

  get selectedModuleName(): string | null {
    return this.allowedModules?.find((m: any) => m.id === this.filters.moduleId)?.name ?? null;
  }

  onFiltersChanged(filters: DashboardFilters): void {
    const isEchoOfCurrentFilters = filters.subsidiaryId === this.filters.subsidiaryId
      && filters.moduleId === this.filters.moduleId
      && filters.glAccountId === this.filters.glAccountId
      && filters.startDate === this.filters.startDate
      && filters.endDate === this.filters.endDate;

    const moduleChanged = filters.moduleId !== this.filters.moduleId;
    this.filters = filters;

    if (isEchoOfCurrentFilters) {
      return;
    }

    if (moduleChanged) {
      const selectedModule = this.allowedModules?.find((m: any) => m.id === filters.moduleId);
      if (selectedModule) {
        this.buildKpiCardsFromModuleAnalytics(selectedModule.analyticsSummary);
        this.refreshTrendChartForFilters();
        this.loadRecentRecons(selectedModule.id);
        return;
      }
    } else if (filters.moduleId) {
      this.refreshKpiCardValuesForFilters(filters);
      return;
    }

    this.isLoading = true;

    this.loadKpiSummary(this.activePeriod).subscribe({
      next: () => (this.isLoading = false),
      error: (err) => {
        console.error("Failed to load filtered KPI summary", err);
        this.isLoading = false;
      },
    });
  }

  private refreshKpiCardValuesForFilters(filters: DashboardFilters): void {
    if (!filters.moduleId || !filters.startDate) {
      return;
    }

    this.loadingKpiCards = true;

    this.reconService.getAnalyticsSummary({
      date: filters.startDate,
      endDate: filters.endDate,
      moduleId: filters.moduleId,
      glMaintenanceId: filters.glAccountId,
    }).pipe(
      finalize(() => (this.loadingKpiCards = false)),
    ).subscribe({
      next: (res: any) => {
        const entity = res?.entity;
        const summary = entity?.mode === "per_gl" ? entity?.glBreakdown?.[0] : entity?.aggregate;
        const statusBreakdown = summary?.statusBreakdown || {};
        const totalCount = summary?.totalCount ?? 0;

        const updatedCards: KpiCard[] = this.kpiCards.map((card) => {
          const isTotal = card.label === "Total Transactions";
          const count = isTotal ? totalCount : (statusBreakdown[card.label]?.count ?? 0);
          const percent = totalCount ? Math.round((count / totalCount) * 100) : 0;
          return { ...card, value: count, percent, change: isTotal ? "" : `${percent}%` };
        });

        this.animateKpiCardValues(updatedCards);
      },
      error: (err) => console.error("Failed to refresh KPI card values for date change", err),
    });
  }

  private refreshTrendChartForFilters(): void {
    this.loadTrendData(this.activePeriod).subscribe({
      error: (err) => console.error("Failed to refresh trend chart for filter change", err),
    });
  }

  private loadRecentRecons(moduleId?: number): void {
    this.expandedReconIds.clear();

    if (!moduleId) {
      this.recentRecons = [];
      return;
    }

    this.loadingRecentRecons = true;
    this.reconService.getLatestSuccessfulRecons(moduleId, 5).pipe(
      finalize(() => (this.loadingRecentRecons = false)),
    ).subscribe({
      next: (res: any) => {
        this.recentRecons = Array.isArray(res) ? res : [];
      },
      error: (err) => {
        console.error("Failed to load recent recons", err);
        this.recentRecons = [];
      },
    });
  }

  toggleReconExpanded(reconId: number): void {
    if (this.expandedReconIds.has(reconId)) {
      this.expandedReconIds.delete(reconId);
    } else {
      this.expandedReconIds.add(reconId);
    }
  }

  isReconExpanded(reconId: number): boolean {
    return this.expandedReconIds.has(reconId);
  }
  getGlAnalyticsStatuses(recon: any): string[] {
    const statuses = new Set<string>();
    (recon.glReconMgts || []).forEach((gl: any) => {
      Object.keys(gl.analyticsSummary || {}).forEach((status) => {
        if (status !== "All") {
          statuses.add(status);
        }
      });
    });
    return [...statuses, "All"];
  }

  goToInitiateRecon(): void {
    const selectedModule = this.allowedModules?.find((m: any) => m.id === this.filters.moduleId);
    this.router.navigate(["/users/reconciliation-dashboard"], {
      state: {
        moduleTypeId: this.filters.moduleId,
        reconType: selectedModule?.reconType,
        data: {
          permissions: [
            this.permissionsReference.INITIALIZE_RECONCILIATION,
            this.permissionsReference.DOWNLOAD_SUMMARY,
            this.permissionsReference.CHECK_VARIANCE,
            this.permissionsReference.VALIDATE_HTTUM,
            this.permissionsReference.VERIFY_HTTUM,
            this.permissionsReference.VIEW_RECON_MANAGEMENT_RECORDS,
          ],
        },
      },
    });
  }

  goToReconManagement(): void {
    const moduleTypeId = this.filters.moduleId;

    if (!moduleTypeId) {
      return;
    }

    this.router.navigate(["/admin/configurations/view"], {
      state: {
        moduleTypeId: moduleTypeId,
      }
    });
  }

  setPeriod(p: string): void {
    this.activePeriod = p;
    this.loadTrendData(p).subscribe({
      error: (err) => console.error("Failed to load trend data for new period", err),
    });
  }

  loadDashboard(skipKpi = false) {
    this.isLoading = true;
    forkJoin({
      trend: this.loadTrendData(this.activePeriod),
      kpi: skipKpi ? of(null) : this.loadKpiSummary(this.activePeriod),
    }).subscribe({
      next: () => {
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Failed to load dashboard data", err);
        this.isLoading = false;
      },
    });
  }

  refresh(): void {
    this.isRefreshing = true;
    this.getDashboardVisibleModules().pipe(
      finalize(() => (this.isRefreshing = false)),
    ).subscribe((modules) => {
      this.allowedModules = modules;
      this.applyModuleBreakdownFromAllowedModules(modules);

      if (this.filters.moduleId) {
        this.refreshKpiCardValuesForFilters(this.filters);
        this.refreshTrendChartForFilters();
      }
    });
  }

  /**
   * Dashboard visibility is broader than permission to initiate reconciliation.
   *
   * - INITIALIZE_RECONCILIATION preserves access for users who can run a module.
   * - VIEW_RECON_MANAGEMENT_RECORDS exposes modules the user can manage/view.
   * - MANAGEMENT_REPORTS exposes the full module set returned for report viewers.
   *
   * The backend applies the user's module scope for each permission. Combining the
   * responses here lets the dashboard show every module available through any of
   * those responsibilities without granting initiation rights in the UI.
   */
  private getDashboardVisibleModules(): Observable<any[]> {
    const permissions = [
      this.permissionsReference.INITIALIZE_RECONCILIATION,
      this.permissionsReference.VIEW_RECON_MANAGEMENT_RECORDS,
      this.permissionsReference.MANAGEMENT_REPORTS,
    ];

    return forkJoin(
      permissions.map((permission) =>
        this.reconService.getModulesWithPermission(permission).pipe(
          catchError((err) => {
            console.error(`Failed to load dashboard modules for ${permission}:`, err);
            return of({ result: [] });
          }),
        ),
      ),
    ).pipe(
      map((responses) => {
        const modulesById = new Map<number, any>();

        responses.forEach((response) => {
          const modules = Array.isArray(response?.result) ? response.result : [];
          modules.forEach((module: any) => {
            if (module?.id != null && !modulesById.has(module.id)) {
              modulesById.set(module.id, module);
            }
          });
        });

        return Array.from(modulesById.values());
      }),
    );
  }
  exportReport(): void {
    if (!this.filters.moduleId || !this.filters.startDate) {
      this.snackbar.alertError('Select a module and a date before exporting.');
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '500px',
      disableClose: true,
      data: {
        title: 'Export Module Status Trend',
        message: `Choose a format to export the 14-day status trend for <strong>${this.selectedModuleName}</strong> ending <strong>${this.filters.startDate}</strong>.`,
        confirmText: 'PDF',
        secondaryConfirmText: 'Excel',
        cancelText: 'Cancel',
      }
    });

    dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(() => {
      this.downloadModuleStatusTrend(dialogRef, 'pdf');
    });
    dialogRef.componentInstance.secondaryConfirmed.pipe(take(1)).subscribe(() => {
      this.downloadModuleStatusTrend(dialogRef, 'excel');
    });
  }

  private downloadModuleStatusTrend(dialogRef: MatDialogRef<ConfirmDialogComponent>, format: 'pdf' | 'excel'): void {
    const moduleId = this.filters.moduleId!;
    const date = this.filters.startDate!;

    this.reconService.exportModuleAnalyticsTrend(moduleId, 14, date, format).subscribe({
      next: (res) => {
        const a = document.createElement('a');
        document.body.appendChild(a);
        const url = window.URL.createObjectURL(res.data);
        a.href = url;
        a.download = `Module_Status_Trend_${date}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
        a.click();
        window.URL.revokeObjectURL(url);
        dialogRef.close(true);
        this.snackbar.alertSuccess('Report generated successfully');
      },
      error: (err) => {
        dialogRef.close(true);
        this.snackbar.alertError(err?.error?.message || 'Report could not be generated');
      }
    });
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES", minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
  }

  formatPercentage(value: number): string { return value.toFixed(1) + "%"; }

  getStatusColor(type: string): string {
    const colors: { [key: string]: string } = {
      matched: "#10b981", unmatched: "#f59e0b", exceptions: "#ef4444", reversals: "#8b5cf6", spillovers: "#3b82f6",
    };
    return colors[type] || "#6b7280";
  }

  private getDefaultKpiCards(): KpiCard[] {
    return [
      {
        label: "Total Transactions",
        value: 0,
        change: "",
        icon: "BarChart2",
        bgColor: "bg-[#2A5CAA]/10",
        iconColor: "text-[#2A5CAA]",
        badgeClass: "bg-blue-50 text-[#2A5CAA]",
        barColor: "bg-[#2A5CAA]",
        percent: 0,
      },
      {
        label: "Matched",
        value: 0,
        change: "—",
        icon: "CircleCheck",
        bgColor: "bg-green-50",
        iconColor: "text-green-500",
        badgeClass: "bg-green-50 text-green-600",
        barColor: "bg-green-500",
        percent: 0,
      },
      {
        label: "Exceptions",
        value: 0,
        change: "—",
        icon: "TriangleAlert",
        bgColor: "bg-red-50",
        iconColor: "text-red-400",
        badgeClass: "bg-red-50 text-red-500",
        barColor: "bg-red-400",
        percent: 0,
      },
      {
        label: "Auto Reversals",
        value: 0,
        change: "—",
        icon: "RefreshCw",
        bgColor: "bg-purple-50",
        iconColor: "text-purple-500",
        badgeClass: "bg-purple-50 text-purple-600",
        barColor: "bg-purple-500",
        percent: 0,
      },
    ];
  }

  private buildKpiCardsFromModuleAnalytics(analyticsSummary: ModuleAnalyticsSummary | null | undefined): void {
    if (!analyticsSummary || Object.keys(analyticsSummary).length === 0) {
      this.kpiCards = this.getDefaultKpiCards();
      return;
    }

    const total = analyticsSummary["All"]?.count ?? 0;

    const totalCard: KpiCard = {
      label: "Total Transactions",
      value: total,
      change: "",
      icon: "BarChart2",
      bgColor: "bg-[#2A5CAA]/10",
      iconColor: "text-[#2A5CAA]",
      badgeClass: "bg-blue-50 text-[#2A5CAA]",
      barColor: "bg-[#2A5CAA]",
      percent: 100,
    };

    const statusEntries = Object.entries(analyticsSummary)
      .filter(([status, value]) => status !== "All" && (value?.count ?? 0) > 0)
      .sort(([a], [b]) => this.kpiStatusPriority(a) - this.kpiStatusPriority(b));

    let genericThemeIndex = 0;
    const statusCards: KpiCard[] = statusEntries.slice(0, 3).map(([status, value]) => {
      const theme = /match/i.test(status)
        ? this.matchedKpiTheme
        : /resolved/i.test(status)
          ? this.resolvedKpiTheme
          : /except/i.test(status)
            ? this.exceptionKpiTheme
            : this.genericKpiThemes[genericThemeIndex++ % this.genericKpiThemes.length];

      const percent = value?.countPercentage ?? (total ? Math.round((value.count / total) * 100) : 0);

      return {
        label: status,
        value: value?.count ?? 0,
        change: `${percent}%`,
        percent,
        ...theme,
      };
    });

    // Fewer than 3 real
    const placeholdersNeeded = 3 - statusCards.length;
    if (placeholdersNeeded > 0) {
      const conceptPatterns: RegExp[] = [/match/i, /except/i, /revers/i];
      const isConceptCovered = (label: string): boolean => {
        const pattern = conceptPatterns.find((p) => p.test(label));
        return !!pattern && statusCards.some((card) => pattern.test(card.label));
      };

      const placeholders = this.getDefaultKpiCards()
        .slice(1) // drop "Total Transactions" - totalCard above already covers that slot
        .filter((card) => !isConceptCovered(card.label))
        .slice(0, placeholdersNeeded);

      statusCards.push(...placeholders);
    }

    this.animateKpiCardValues([totalCard, ...statusCards]);
  }

  private animateKpiCardValues(cards: KpiCard[]): void {
    const targets = cards.map((card) => card.value);
    cards.forEach((card) => (card.value = 0));
    this.kpiCards = cards;
    const durationMs = 1400;
    const start = performance.now();

    const step = (now: number) => {
      const progress = Math.min((now - start) / durationMs, 1);

      this.kpiCards.forEach((card, i) => {
        card.value = Math.round(targets[i] * progress);
      });

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  }

  private kpiStatusPriority(status: string): number {
    if (/match/i.test(status)) return 0;
    if (/except/i.test(status)) return 1;
    return 2;
  }

  loadKpiSummary(period: string): Observable<any> {
    const { startDate, endDate } = this.filters.startDate && this.filters.endDate
      ? { startDate: this.filters.startDate, endDate: this.filters.endDate }
      : this.resolvePeriodDateRange(period);

    return this.reconService.getDashboardAnalytics({
      subsidiaryId: this.filters.subsidiaryId,
      moduleId: this.filters.moduleId,
      glAccountId: this.filters.glAccountId,
      startDate,
      endDate,
    }).pipe(
      tap((res: any) => {
        const summary: AnalyticsSummary = res.entity?.summary;

        this.reconciliationKpis = {
          totalTransactions: summary?.totalCount ?? 0,
          matched: summary?.matched?.count ?? 0,
          exceptions: summary?.exception?.count ?? 0,
          reversals: summary?.autoReversal?.count ?? 0,
        };

        const total = this.reconciliationKpis.totalTransactions || 1;

        this.kpiCards[0].value = this.reconciliationKpis.totalTransactions;
        this.kpiCards[0].percent = 100;

        this.kpiCards[1].value = this.reconciliationKpis.matched;
        this.kpiCards[1].percent = Math.round((this.reconciliationKpis.matched / total) * 100);
        this.kpiCards[1].change = this.kpiCards[1].percent + "%";

        this.kpiCards[2].value = this.reconciliationKpis.exceptions;
        this.kpiCards[2].percent = Math.round((this.reconciliationKpis.exceptions / total) * 100);
        this.kpiCards[2].change = this.kpiCards[2].percent + "%";

        this.kpiCards[3].value = this.reconciliationKpis.reversals;
        this.kpiCards[3].percent = Math.round((this.reconciliationKpis.reversals / total) * 100);
        this.kpiCards[3].change = this.kpiCards[3].percent + "%";

        this.matchRate = Math.round((this.reconciliationKpis.matched / total) * 100);
      }),
    );
  }

  loadTrendData(period: string): Observable<any> {
    const moduleId = this.filters.moduleId;
    if (!moduleId) {
      this.trendData[period] = { labels: [], seriesByStatus: {} };
      this.buildTrendChart(period);
      return of(null);
    }

    const days = this.getPeriodDays(period);

    return this.reconService.getModuleAnalyticsTrend(moduleId, days).pipe(
      tap((res: any) => {
        const trendPoints: Array<{ date: string; analyticsSummary: ModuleAnalyticsSummary }> = res?.entity?.trend ?? [];

        const labels = trendPoints.map((p) => this.formatLabel(new Date(p.date)));
        const seriesByStatus: Record<string, number[]> = {};

        trendPoints.forEach((point, dayIndex) => {
          Object.entries(point.analyticsSummary || {}).forEach(([status, value]) => {
            if (status === "All") {
              return;
            }
            if (!seriesByStatus[status]) {
              seriesByStatus[status] = new Array(trendPoints.length).fill(0);
            }
            seriesByStatus[status][dayIndex] = value?.count ?? 0;
          });
        });

        this.trendData[period] = { labels, seriesByStatus };
        this.buildTrendChart(period);
      }),
    );
  }
  private applyModuleBreakdownFromAllowedModules(modules: any[]): void {
    this.moduleBreakdown = this.buildModuleBreakdownFromAllowedModules(modules);
    this.donutColors = this.getDonutColors(this.moduleBreakdown.length);
    this.buildDonutChart();
  }

  private resolvePeriodDateRange(period: string): { startDate: string; endDate: string } {
    const days = this.getPeriodDays(period);
    const dateRange = this.buildDateRange(days);
    return {
      startDate: this.formatApiDate(dateRange[0]),
      endDate: this.formatApiDate(dateRange[dateRange.length - 1]),
    };
  }

  private getPeriodDays(period: string): number {
    const map: Record<string, number> = { "7d": 7, "14d": 14, "30d": 30 };
    return map[period] ?? 7;
  }

  private buildDateRange(days: number, anchor: Date = this.referenceDate): Date[] {
    const dates: Date[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(anchor);
      d.setDate(d.getDate() - i);
      dates.push(d);
    }
    return dates;
  }

  private formatApiDate(d: Date): string {
    return d.toISOString().split("T")[0];
  }

  private formatLabel(d: Date): string {
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }

  private buildModuleBreakdownFromAllowedModules(modules: any[]): ModuleBreakdown[] {
    const countOf = (m: any): number => m.analyticsSummary?.All?.count ?? 0;
    const sorted = [...modules].sort((a, b) => countOf(b) - countOf(a));

    const max = this.moduleChartConfig.maxSlices;

    if (sorted.length <= max) {
      return sorted.map((m) => ({ name: (m.name || "").trim(), count: countOf(m) }));
    }

    const top = sorted.slice(0, max - 1);
    const rest = sorted.slice(max - 1);
    const otherCount = rest.reduce((sum, m) => sum + countOf(m), 0);

    return [
      ...top.map((m) => ({ name: (m.name || "").trim(), count: countOf(m) })),
      { name: "Other", count: otherCount },
    ];
  }

  private getDonutColors(count: number): string[] {
    if (count <= this.donutColorPalette.length) {
      return this.donutColorPalette.slice(0, count);
    }
    const colors = [...this.donutColorPalette];
    const extra = count - colors.length;
    for (let i = 0; i < extra; i++) {
      const hue = Math.round((360 / extra) * i);
      colors.push(`hsl(${hue}, 65%, 55%)`);
    }
    return colors;
  }

  private buildTrendChart(period: string): void {
    const d = this.trendData[period] ?? { labels: [], seriesByStatus: {} };

    const statuses = Object.keys(d.seriesByStatus).sort(
      (a, b) => this.kpiStatusPriority(a) - this.kpiStatusPriority(b),
    );

    let genericColorIndex = 0;
    const seriesColor = (status: string): string => {
      if (/match/i.test(status)) return "#10b981";
      if (/resolved/i.test(status)) return "#22c55e";
      if (/except/i.test(status)) return "#ef4444";
      return this.donutColorPalette[genericColorIndex++ % this.donutColorPalette.length];
    };

    this.trendChart = {
      series: statuses.map((status) => ({ name: status, data: d.seriesByStatus[status] })),
      chart: {
        type: "bar", height: 270,
        toolbar: { show: false }, stacked: false,
        fontFamily: "Inter, sans-serif",
      },
      colors: statuses.map(seriesColor),
      stroke: { show: true, width: 2, colors: ["transparent"] },
      fill: { opacity: 1 },
      dataLabels: { enabled: false },
      xaxis: {
        categories: d.labels,
        labels: { style: { fontSize: "10px", colors: "#94a3b8" } },
        axisBorder: { show: false }, axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { fontSize: "10px", colors: "#94a3b8" },
          formatter: (v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`,
        },
      },
      grid: { borderColor: "#f1f5f9", strokeDashArray: 4 },
      tooltip: { y: { formatter: (v: number) => v.toLocaleString() }, theme: "light", style: { fontSize: "11px", fontFamily: "Inter, sans-serif" }, },
      legend: { position: "top", horizontalAlign: "right", fontSize: "11px", markers: { size: 6 } as any },
    };
  }

  private buildDonutChart(): void {
    this.donutChart = {
      series: this.moduleBreakdown.map((m) => m.count),
      chart: { type: "donut", height: 180, toolbar: { show: false }, fontFamily: "Inter, sans-serif" },
      labels: this.moduleBreakdown.map((m) => m.name),
      colors: this.donutColors,
      legend: { show: false },
      dataLabels: { enabled: false },
      plotOptions: {
        pie: {
          donut: {
            size: "65%",
            labels: {
              show: true,
              total: {
                show: true, label: "Total", fontSize: "11px", color: "#64748b",
                formatter: (w: any) =>
                  w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0).toLocaleString(),
              },
            },
          },
        },
      },
      tooltip: { y: { formatter: (v: number) => v.toLocaleString() } },
    };
  }
}
