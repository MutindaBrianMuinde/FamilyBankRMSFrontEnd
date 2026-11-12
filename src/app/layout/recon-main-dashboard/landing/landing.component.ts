import { trigger, state, style, transition, animate, keyframes } from '@angular/animations';
import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router, NavigationExtras } from '@angular/router';
import { Subscription } from 'rxjs';
import { TransferPointService } from 'src/app/shared/services/transfer-point.service';
import { getCookie } from '../recon-main-dashboard/globalFxn';
import {
  ApexChart, ApexAxisChartSeries, ApexXAxis, ApexYAxis,
  ApexStroke, ApexFill, ApexDataLabels, ApexTooltip, ApexGrid,
  ApexLegend, ApexNonAxisChartSeries, ApexPlotOptions,
} from 'ng-apexcharts';
import { AiDashboardSessionService } from 'src/app/core/service/ai-dashboard-session.service';
import { AiDashboardService } from 'src/app/admin/ai-dashboards/services/ai-dashboard.service';
import { ToastrService } from 'ngx-toastr';
import { OpenDashboardTab } from 'src/app/data/types/saved-dashboard.types';
import { DashboardSpec } from 'src/app/data/types/dashboard-spec.types';
import { SaveDashboardFormValue } from 'src/app/admin/ai-dashboards/components/save-dashboard-dialog/save-dashboard-dialog.component';
import { DashboardPromptSubmit } from 'src/app/admin/ai-dashboards/components/new-dashboard-canvas/new-dashboard-canvas.component';

// ── Interfaces ──────────────────────────────────────────────────────────────

interface KpiCard {
  label: string;
  value: number;
  change: string;
  icon: string;
  bgColor: string;
  iconColor: string;
  badgeClass: string;
  barColor: string;
  percent: number;
}

interface ModuleBreakdown { name: string; count: number; }

interface AuditEntry {
  timestamp: Date;
  activity: string;
  userEmail: string;
}

interface HealthItem { label: string; value: string; icon: string; ok: boolean; }
interface ConfigItem { label: string; count: number; icon: string; }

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
  selector: 'app-landing',
  templateUrl: './landing.component.html',
  styleUrls: ['./landing.component.scss'],
  animations: [
    trigger('typewriterAnimation', [
      state('in', style({ opacity: 1 })),
      transition(':enter', [
        style({ opacity: 0 }),
        animate('1s', style({ opacity: 1 })),
        animate('3s', keyframes([
          style({ opacity: 0, offset: 0 }),
          style({ opacity: 1, offset: 0.5 }),
          style({ opacity: 1, offset: 1 }),
        ]))
      ])
    ])
  ],
  standalone: false,
})
export class LandingComponent implements OnInit, OnDestroy {

  // ── Existing typewriter props (kept intact) ────────────────────────────
  hideReconTitle = false;
  subsidiary: any;
  displaySubsidiary: any;
  words = [
    'headquartered in Tatu City.',
    'the centre for digital banking!',
    'the home to financial Technology!',
  ];
  currentIndex = 0;
  currentWord = '';
  fontSize = '44px';

  // ── Dashboard props ────────────────────────────────────────────────────
  today = new Date();
  activePeriod = '7d';
  periods = ['7d', '14d', '30d'];
  matchRate = 90;

  // ── Tab bar state ──────────────────────────────────────────────────────
  /**
   * Active tab index:
   *   0    = default system dashboard (always present)
   *   1+   = AI-generated dashboard tabs
   *   -1   = new dashboard canvas
   */
  activeTabIndex = 0;
  aiTabs: OpenDashboardTab[] = [];
  showNewCanvas = false;

  // Save prompt state (shown 4s after unsaved AI tab renders)
  showSavePrompt = false;
  savingDashboard = false;
  private savePromptTimer: any = null;
  private tabsSub?: Subscription;
  private activeIndexSub?: Subscription;

  constructor(
    private transforPointManService: TransferPointService,
    private sessionService: AiDashboardSessionService,
    private aiDashboardApi: AiDashboardService,
    private router: Router,
    private toastr: ToastrService,
  ) { }

  // ─── KPI Cards (dummy — swap value props from API) ─────────────────────
  kpiCards: KpiCard[] = [
    {
      label: 'Total Transactions Today',
      value: 84_321,
      change: '+12%',
      icon: 'BarChart2',
      bgColor: 'bg-[#2A5CAA]/10',
      iconColor: 'text-[#2A5CAA]',
      badgeClass: 'bg-blue-50 text-[#2A5CAA]',
      barColor: 'bg-[#2A5CAA]',
      percent: 82,
    },
    {
      label: 'Matched',
      value: 76_104,
      change: '90.3%',
      icon: 'CircleCheck',
      bgColor: 'bg-green-50',
      iconColor: 'text-green-500',
      badgeClass: 'bg-green-50 text-green-600',
      barColor: 'bg-green-500',
      percent: 90,
    },
    {
      label: 'Exceptions',
      value: 6_219,
      change: '-3%',
      icon: 'TriangleAlert',
      bgColor: 'bg-red-50',
      iconColor: 'text-red-400',
      badgeClass: 'bg-red-50 text-red-500',
      barColor: 'bg-red-400',
      percent: 8,
    },
    {
      label: 'Pending HTTUM',
      value: 1_998,
      change: 'Action req.',
      icon: 'OctagonAlert',
      bgColor: 'bg-amber-50',
      iconColor: 'text-amber-500',
      badgeClass: 'bg-amber-50 text-amber-600',
      barColor: 'bg-amber-400',
      percent: 24,
    },
  ];

  // ─── Module Breakdown (dummy — fetched from /api/v1/module-type/getAll) ─
  moduleBreakdown: ModuleBreakdown[] = [
    { name: 'ATM', count: 32_410 },
    { name: 'Airtime', count: 21_800 },
    { name: 'Mobile', count: 15_600 },
    { name: 'Cards', count: 9_311 },
    { name: 'Nostros', count: 5_200 },
  ];
  donutColors = ['#2A5CAA', '#00a5e4', '#34d399', '#f59e0b', '#a78bfa'];

  // ─── Audit Entries (dummy — fetched from /api/v1/audit/get-by-date) ─────
  auditEntries: AuditEntry[] = [
    { timestamp: new Date(Date.now() - 2 * 60_000), activity: 'Initiated ATM reconciliation for today', userEmail: 'admin@emtech.co.ke' },
    { timestamp: new Date(Date.now() - 8 * 60_000), activity: 'Added matching configuration: Mobile_Rules_v3', userEmail: 'ops@emtech.co.ke' },
    { timestamp: new Date(Date.now() - 15 * 60_000), activity: 'Approved HTTUM record #TXN-2024-00821', userEmail: 'checker@emtech.co.ke' },
    { timestamp: new Date(Date.now() - 31 * 60_000), activity: 'Created recon status: Spillover (Cards)', userEmail: 'admin@emtech.co.ke' },
    { timestamp: new Date(Date.now() - 47 * 60_000), activity: 'Updated GL: 4010001 - Suspense Account', userEmail: 'ops@emtech.co.ke' },
  ];

  // ─── Pending HTTUM (dummy — fetched from HTTUM service) ─────────────────
  pendingHttum = 1_998;

  // ─── System Health (dummy — fetched from /actuator/health) ───────────────
  healthItems: HealthItem[] = [
    { label: 'System', value: 'UP', icon: 'Activity', ok: true },
    { label: 'Database', value: 'Connected', icon: 'Database', ok: true },
    { label: 'Mail Server', value: 'Active', icon: 'Mail', ok: true },
    { label: 'Disk Space', value: '73 GB free', icon: 'HardDrive', ok: true },
  ];

  // ─── Config Health (dummy — fetched from config APIs) ────────────────────
  configHealth: ConfigItem[] = [
    { label: 'Module Types', count: 7, icon: 'Layers' },
    { label: 'Recon Statuses', count: 23, icon: 'Tags' },
    { label: 'GL Accounts', count: 41, icon: 'Landmark' },
    { label: 'Matching Configs', count: 12, icon: 'ShieldCheck' },
  ];

  // ─── Chart data ────────────────────────────────────────────────────────
  private trendData: Record<string, { labels: string[]; ingested: number[]; processed: number[] }> = {
    '7d': {
      labels: ['Jul 9', 'Jul 10', 'Jul 11', 'Jul 12', 'Jul 13', 'Jul 14', 'Jul 15'],
      ingested: [92_000, 88_500, 95_000, 101_000, 97_800, 89_000, 84_321],
      processed: [87_000, 83_000, 90_500, 98_200, 93_100, 85_200, 80_102],
    },
    '14d': {
      labels: Array.from({ length: 14 }, (_, i) => `Jul ${i + 1}`),
      ingested: [78000, 82000, 85000, 88000, 90000, 92000, 88500, 95000, 101000, 97800, 89000, 84321, 86000, 88000],
      processed: [74000, 78000, 80000, 84000, 86000, 87000, 83000, 90500, 98200, 93100, 85200, 80102, 82000, 84000],
    },
    '30d': {
      labels: Array.from({ length: 30 }, (_, i) => `Jun ${16 + i > 30 ? 'Jul ' + (i - 14) : 16 + i}`),
      ingested: [65000, 68000, 70000, 72000, 75000, 78000, 82000, 85000, 88000, 90000, 92000, 88500, 95000, 101000, 97800, 89000, 84321, 86000, 88000, 90000, 91000, 93000, 95000, 98000, 100000, 97000, 94000, 91000, 88000, 85000],
      processed: [61000, 64000, 66000, 68000, 71000, 74000, 78000, 80000, 84000, 86000, 87000, 83000, 90500, 98200, 93100, 85200, 80102, 82000, 84000, 86000, 87000, 89000, 91000, 94000, 96000, 93000, 90000, 87000, 84000, 81000],
    },
  };

  trendChart!: TrendChartOptions;
  donutChart!: DonutChartOptions;

  ngOnInit(): void {
    // Existing typewriter setup
    this.typeNextWord();

    const getReceivedSubsidiary = () => {
      const cookieValue = getCookie('selected_Subsidiary');
      return JSON.parse(cookieValue) || null;
    };

    this.subsidiary = getReceivedSubsidiary();
    this.displaySubsidiary = this.subsidiary === 'DRC' ? 'BCDC' : this.subsidiary;

    if (this.subsidiary === 'Grouped Recon' || this.subsidiary === 'AdminModule') {
      this.hideReconTitle = true;
    }

    // Build charts
    this.buildTrendChart(this.activePeriod);
    this.buildDonutChart();

    // ── AI dashboard tab integration ──────────────────────────────────────

    // Check if navigation state requests opening the new canvas
    const navState = this.router.getCurrentNavigation()?.extras?.state
      ?? (window.history.state as any);
    if (navState?.openNewCanvas) {
      this.showNewCanvas = true;
      this.activeTabIndex = -1;
    }

    // Consume any spec queued from chat widget or manage page
    const queued = this.sessionService.consumeQueuedSpec();
    if (queued) {
      this.sessionService.addTab(queued.spec, queued.savedId);
    }

    // Keep local aiTabs in sync with the session service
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

  // ── Tab management ────────────────────────────────────────────────────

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

  /** Called when an AI tab becomes active — schedule save prompt if unsaved. */
  onAiTabActivated(tab: OpenDashboardTab): void {
    if (!tab.isSaved) {
      if (this.savePromptTimer) clearTimeout(this.savePromptTimer);
      this.savePromptTimer = setTimeout(() => {
        this.showSavePrompt = true;
      }, 4000);
    }
  }

  get activeAiTab(): OpenDashboardTab | null {
    if (this.activeTabIndex <= 0) return null;
    return this.aiTabs[this.activeTabIndex - 1] ?? null;
  }

  // ── New canvas prompt submitted ───────────────────────────────────────

  onNewDashboardPrompt(event: DashboardPromptSubmit): void {
    // Transition: canvas fades, the VISUALIZE request goes via the chat widget's
    // existing pipeline. For now we close the canvas and let the chat widget handle it.
    // The chat widget is always present in main-layout and the user can type there.
    // Future: auto-populate the chat input and trigger the send.
    this.showNewCanvas = false;
    this.sessionService.setActiveTabIndex(0);
    // Notify the user to use the chat widget with their prompt
    this.toastr.info(
      `Open the AI assistant and ask: "${event.prompt}"`,
      'Use the chat widget',
      { timeOut: 6000 },
    );
  }

  // ── Save dashboard prompt ─────────────────────────────────────────────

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
        this.showSavePrompt = false;
        this.savingDashboard = false;
        this.toastr.success('Dashboard saved!', 'Success');
      },
      error: () => {
        this.savingDashboard = false;
        this.toastr.error('Could not save dashboard.', 'Error');
      },
    });
  }

  onDismissSavePrompt(): void {
    this.showSavePrompt = false;
    if (this.savePromptTimer) clearTimeout(this.savePromptTimer);
  }

  // ── Period toggle ────────────────────────────────────────────────────────
  setPeriod(p: string): void {
    this.activePeriod = p;
    this.buildTrendChart(p);
  }

  // ── Build trend chart ────────────────────────────────────────────────────
  private buildTrendChart(period: string): void {
    const d = this.trendData[period];
    this.trendChart = {
      series: [
        { name: 'Files Ingested', data: d.ingested },
        { name: 'Records Processed', data: d.processed },
      ],
      chart: {
        type: 'bar',
        height: 220,
        toolbar: { show: false },
        stacked: false,
        fontFamily: 'Inter, sans-serif',
      },
      colors: ['#2A5CAA', '#00a5e4'],
      stroke: { show: true, width: 2, colors: ['transparent'] },
      fill: { opacity: 1 },
      dataLabels: { enabled: false },
      xaxis: {
        categories: d.labels,
        labels: { style: { fontSize: '10px', colors: '#94a3b8' } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { fontSize: '10px', colors: '#94a3b8' },
          formatter: (v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`,
        },
      },
      grid: { borderColor: '#f1f5f9', strokeDashArray: 4 },
      tooltip: {
        y: { formatter: (v: number) => v.toLocaleString() },
        theme: 'light',
      },
      legend: {
        position: 'top',
        horizontalAlign: 'right',
        fontSize: '11px',
        markers: { size: 6 } as any,
      },
    };
  }

  // ── Build donut chart ────────────────────────────────────────────────────
  private buildDonutChart(): void {
    this.donutChart = {
      series: this.moduleBreakdown.map(m => m.count),
      chart: {
        type: 'donut',
        height: 180,
        toolbar: { show: false },
        fontFamily: 'Inter, sans-serif',
      },
      labels: this.moduleBreakdown.map(m => m.name),
      colors: this.donutColors,
      legend: { show: false },
      dataLabels: { enabled: false },
      plotOptions: {
        pie: {
          donut: {
            size: '65%',
            labels: {
              show: true,
              total: {
                show: true,
                label: 'Total',
                fontSize: '11px',
                color: '#64748b',
                formatter: (w: any) =>
                  w.globals.seriesTotals
                    .reduce((a: number, b: number) => a + b, 0)
                    .toLocaleString(),
              },
            },
          },
        },
      },
      tooltip: { y: { formatter: (v: number) => v.toLocaleString() } },
    };
  }

  // ── Existing typewriter methods (kept intact) ────────────────────────────
  typeNextWord() {
    this.currentWord = '';
    const targetWord = this.words[this.currentIndex];
    let charIndex = 0;
    const typingInterval = setInterval(() => {
      this.currentWord += targetWord[charIndex];
      charIndex++;
      if (charIndex === targetWord.length) {
        clearInterval(typingInterval);
        setTimeout(() => this.backspaceEffect(targetWord, typingInterval), 50);
      }
    }, 100);
  }

  changeFontSize(newSize: string) { this.fontSize = newSize; }
  onTextClick() { this.changeFontSize('30px'); }

  backspaceEffect(targetWord: string, typingInterval: any) {
    let charIndex = targetWord.length - 1;
    const backspaceInterval = setInterval(() => {
      this.currentWord = this.currentWord.slice(0, -1);
      charIndex--;
      if (charIndex < 0) {
        clearInterval(backspaceInterval);
        this.currentIndex = (this.currentIndex + 1) % this.words.length;
        setTimeout(() => this.typeNextWord(), 1000);
      }
    }, 50);
  }
}
