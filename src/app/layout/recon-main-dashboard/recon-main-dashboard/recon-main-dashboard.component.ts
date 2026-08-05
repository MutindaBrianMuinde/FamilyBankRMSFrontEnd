import { Component, OnInit, ViewChild } from "@angular/core";
import { ReconMainDashboardService } from "../recon-main-dashboard.service";
import { FormControl } from "@angular/forms";
import { BaseChartDirective } from "ng2-charts";
import { forkJoin, Observable, of, tap } from "rxjs";
import { catchError } from "rxjs/operators";
import { SystemMonitoringService } from "src/app/admin/dashboard/system-monitoring/system-monitoring.service";
import {
  ApexChart, ApexAxisChartSeries, ApexXAxis, ApexYAxis,
  ApexStroke, ApexFill, ApexDataLabels, ApexTooltip, ApexGrid,
  ApexLegend, ApexNonAxisChartSeries, ApexPlotOptions,
} from "ng-apexcharts";
import { AuditService } from "src/app/admin/dashboard/auditing/services/audit.service";
import { DatePipe } from "@angular/common";
import { DashboardFilters } from "src/app/shared/components/dashboard-filter/dashboard-filter.component";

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

interface DailyAnalyticsEntry {
  date: string;
  matchedCount: number;
  matchedAmount: number;
  exceptionCount: number;
  exceptionAmount: number;
  autoReversalCount: number;
  autoReversalAmount: number;
  totalCount: number;
  totalAmount: number;
}

interface ModuleSummary {
  moduleId: number;
  moduleName: string;
  moduleCode: string;
  subsidiaryId: number;
  summary: AnalyticsSummary;
}

interface KpiCard {
  label: string; value: number; change: string; icon: string;
  bgColor: string; iconColor: string; badgeClass: string; barColor: string; percent: number;
}

interface ModuleBreakdown { name: string; count: number; }

interface TrendData {
  labels: string[];
  matched: number[];
  exceptions: number[];
  autoReversals: number[];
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
export class ReconMainDashboardComponent implements OnInit {
  reconciliationKpis = {
    totalTransactions: 0,
    matched: 0,
    exceptions: 0,
    reversals: 0,
  };

  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;
  selectedPeriod = new FormControl("day");
  isLoading = false;
  isRefreshing = false;

  activePeriod = "7d";
  periods = ["7d", "14d", "30d"];
  matchRate = 90;
  pendingHttum = 1_998;
  referenceDate: Date = new Date();
  private readonly moduleBreakdownLookbackDays = 30;
  filters: DashboardFilters = {};
  moduleChartConfig = { maxSlices: 8 };
  dashboardPrefillFilters: DashboardFilters | null = null;
  allowedModules: any[] | null = null;

  kpiCards: KpiCard[] = [
    {
      label: "Total Transactions",
      value: 0,
      change: "today",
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
      icon: "RefreshCcw",
      bgColor: "bg-purple-50",
      iconColor: "text-purple-500",
      badgeClass: "bg-purple-50 text-purple-600",
      barColor: "bg-purple-500",
      percent: 0,
    },
  ];
  moduleBreakdown: ModuleBreakdown[] = [];
  private readonly donutColorPalette = [
    "#2A5CAA", "#00a5e4", "#34d399", "#f59e0b", "#a78bfa",
    "#f43f5e", "#14b8a6", "#eab308", "#6366f1", "#84cc16",
  ];
  donutColors: string[] = [];
  trendChart!: TrendChartOptions;
  donutChart!: DonutChartOptions;
  private trendData: Record<string, TrendData> = {};

  constructor(
    private systemService: SystemMonitoringService,
    private reconService: ReconMainDashboardService,
    private auditService: AuditService,
    private datePipe: DatePipe,
  ) { }

  ngOnInit(): void {
    this.isLoading = true;

    // Both the reference date (needed to resolve period date ranges) and the prefill module must
    // resolve before the first analytics load, so loadDashboard() runs with the right scope from
    // the start instead of firing once unfiltered (via loadReferenceDate) and again once the
    // filter form's own emission catches up.
    forkJoin({
      referenceDate: this.loadReferenceDate().pipe(
        catchError((err) => {
          console.error("Failed to load last recon date, falling back to today", err);
          return of(null);
        }),
      ),
      modulesWithPermission: this.reconService.getModulesWithPermission('INITIALIZE_RECONCILIATION').pipe(
        catchError((err) => {
          console.error('Failed to load modules with permission for dashboard prefill:', err);
          return of(null);
        }),
      ),
    }).subscribe(({ modulesWithPermission }) => {
      const modules = modulesWithPermission?.result || [];
      this.allowedModules = modules;

      const first = modules[0];
      if (first) {
        // GL account defaults to "all GLs" for the module (left unset) — unless the module only
        // has exactly one GL, in which case there's no ambiguity and it's prefilled directly.
        const gls = first.gls || [];
        this.dashboardPrefillFilters = {
          subsidiaryId: first.subsidiaryId ?? undefined,
          moduleId: first.id ?? undefined,
          glAccountId: gls.length === 1 ? gls[0].id : undefined,
          startDate: first.latestSuccessfulReconDate ?? undefined,
        };

        // Same defaults drive the actual analytics load, not just the UI fields.
        this.filters = {
          subsidiaryId: this.dashboardPrefillFilters.subsidiaryId,
          moduleId: this.dashboardPrefillFilters.moduleId,
          glAccountId: this.dashboardPrefillFilters.glAccountId,
        };
      }

      this.loadDashboard();
    });

    this.selectedPeriod.valueChanges.subscribe(() => {
      this.loadDashboard();
    });
  }
  onFiltersChanged(filters: DashboardFilters): void {
    this.filters = filters;
    this.isLoading = true;

    this.loadKpiSummary(this.activePeriod).subscribe({
      next: () => (this.isLoading = false),
      error: (err) => {
        console.error("Failed to load filtered KPI summary", err);
        this.isLoading = false;
      },
    });
  }
  loadReferenceDate(): Observable<any> {
    return this.reconService.getDashboardAnalytics({}).pipe(
      tap((res: any) => {
        const reconDateStr: string | undefined =
          res.entity?.availableReconDates?.[0] ?? res.entity?.reconDate;

        this.referenceDate = reconDateStr ? new Date(reconDateStr) : new Date();
      }),
    );
  }

  setPeriod(p: string): void {
    this.activePeriod = p;
    this.isLoading = true;

    forkJoin({
      trend: this.loadTrendData(p),
      kpi: this.loadKpiSummary(p),
    }).subscribe({
      next: () => (this.isLoading = false),
      error: (err) => {
        console.error("Failed to load data for new period", err);
        this.isLoading = false;
      },
    });
  }

  loadDashboard() {
    this.isLoading = true;
    forkJoin({
      trend: this.loadTrendData(this.activePeriod),
      moduleBreakdown: this.loadModuleBreakdown(),
      kpi: this.loadKpiSummary(this.activePeriod),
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

  refresh(): void { this.isRefreshing = true; setTimeout(() => (this.isRefreshing = false), 800); }
  exportReport(): void { console.log("Exporting report..."); }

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
    const { startDate, endDate } = this.resolvePeriodDateRange(period);

    return this.reconService.getDashboardAnalytics({ startDate, endDate }).pipe(
      tap((res: any) => {
        const dailyAnalytics: DailyAnalyticsEntry[] = res.entity?.dailyAnalytics ?? [];

        this.trendData[period] = {
          labels: dailyAnalytics.map((d) => this.formatLabel(new Date(d.date))),
          matched: dailyAnalytics.map((d) => d.matchedCount),
          exceptions: dailyAnalytics.map((d) => d.exceptionCount),
          autoReversals: dailyAnalytics.map((d) => d.autoReversalCount),
        };
        this.buildTrendChart(period);
      }),
    );
  }

  loadModuleBreakdown(): Observable<any> {
    const dateRange = this.buildDateRange(this.moduleBreakdownLookbackDays);
    const startDate = this.formatApiDate(dateRange[0]);
    const endDate = this.formatApiDate(dateRange[dateRange.length - 1]);

    return this.reconService.getDashboardAnalytics({ startDate, endDate }).pipe(
      tap((res: any) => {
        const moduleSummaries: ModuleSummary[] = res.entity?.moduleSummaries ?? [];

        this.moduleBreakdown = this.buildModuleBreakdownList(moduleSummaries);
        this.donutColors = this.getDonutColors(this.moduleBreakdown.length);
        this.buildDonutChart();
      }),
    );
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

  private buildModuleBreakdownList(moduleSummaries: ModuleSummary[]): ModuleBreakdown[] {
    const sorted = [...moduleSummaries].sort(
      (a, b) => (b.summary?.totalCount ?? 0) - (a.summary?.totalCount ?? 0),
    );

    const max = this.moduleChartConfig.maxSlices;

    if (sorted.length <= max) {
      return sorted.map((m) => ({
        name: m.moduleName.trim(),
        count: m.summary?.totalCount ?? 0,
      }));
    }

    const top = sorted.slice(0, max - 1);
    const rest = sorted.slice(max - 1);
    const otherCount = rest.reduce((sum, m) => sum + (m.summary?.totalCount ?? 0), 0);

    return [
      ...top.map((m) => ({ name: m.moduleName.trim(), count: m.summary?.totalCount ?? 0 })),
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
    const d = this.trendData[period] ?? { labels: [], matched: [], exceptions: [], autoReversals: [] };
    this.trendChart = {
      series: [
        { name: "Matched", data: d.matched },
        { name: "Exceptions", data: d.exceptions },
        { name: "Auto Reversals", data: d.autoReversals },
      ],
      chart: {
        type: "bar", height: 220,
        toolbar: { show: false }, stacked: false,
        fontFamily: "Inter, sans-serif",
      },
      colors: ["#10b981", "#f59e0b", "#8b5cf6"],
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
      tooltip: { y: { formatter: (v: number) => v.toLocaleString() }, theme: "light" },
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