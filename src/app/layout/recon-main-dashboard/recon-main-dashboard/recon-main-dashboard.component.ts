import { Component, OnInit, ViewChild } from "@angular/core";
import { FormControl } from "@angular/forms";
import { ChartConfiguration, ChartData, ChartType } from "chart.js";
import { BaseChartDirective } from "ng2-charts";
import { forkJoin } from "rxjs";
import { SystemMonitoringService } from "src/app/admin/dashboard/system-monitoring/system-monitoring.service";

export interface Metrics {
  jvmMemory: {
    used: number;
    max: number;
  };
  httpRequests: {
    total: number;
    success: number;
    errors: number;
  };
  responseTime: {
    avg: number;
    p95: number;
    p99: number;
  };
  threadPool: {
    active: number;
    max: number;
  };
}

interface ReconciliationStats {
  totalTransactions: number;
  matched: number;
  unmatched: number;
  exceptions: number;
  reversals: number;
  spillovers: number;
  matchRate: number;
  exceptionRate: number;
  totalAmount: number;
  matchedAmount: number;

  // New GL accounts counts
  imtsGls: number;
  imtsMatched: number;
  mobileGls: number;
  mobileMatched: number;
  cardsGls: number;
  cardsMatched: number;
  controlledGls: number;
  controlledMatched: number;
  atmGls: number;
  atmMatched: number;
  nostrosGls: number;
  nostrosMatched: number;
}

interface TrendData {
  label: string;
  matched: number;
  unmatched: number;
  exceptions: number;
  reversals: number;
  spillovers: number;
}

@Component({
  selector: "app-recon-main-dashboard",
  templateUrl: "./recon-main-dashboard.component.html",
  styleUrls: ["./recon-main-dashboard.component.scss"],
  standalone: false,
})
export class ReconMainDashboardComponent implements OnInit {
  metrics: Metrics = {
    jvmMemory: { used: 0, max: 0 },
    httpRequests: { total: 0, success: 0, errors: 0 },
    responseTime: { avg: 0, p95: 0, p99: 0 },
    threadPool: { active: 0, max: 0 },
  };

  @ViewChild(BaseChartDirective) chart?: BaseChartDirective;

  // Time period filter
  selectedPeriod = new FormControl("day");
  periods = [
    { value: "day", label: "Today" },
    { value: "week", label: "This Week" },
    { value: "month", label: "This Month" },
    { value: "quarter", label: "This Quarter" },
    { value: "year", label: "This Year" },
  ];

  // Loading states
  isLoading = false;
  isRefreshing = false;

  // Dashboard stats
  stats: ReconciliationStats = {
    totalTransactions: 0,
    matched: 0,
    unmatched: 0,
    exceptions: 0,
    reversals: 0,
    spillovers: 0,
    matchRate: 0,
    exceptionRate: 0,
    totalAmount: 0,
    matchedAmount: 0,
    imtsGls: 0,
    imtsMatched: 0,
    mobileGls: 0,
    mobileMatched: 0,
    cardsGls: 0,
    cardsMatched: 0,
    controlledGls: 0,
    controlledMatched: 0,
    atmGls: 0,
    atmMatched: 0,
    nostrosGls: 0,
    nostrosMatched: 0,
  };

  systemData: {
    diskSpace: { total: number; free: number };
  } = { diskSpace: { total: 0, free: 0 } };

  getJvmProgressData() {
    const used = this.metrics.jvmMemory.used;
    const max = this.metrics.jvmMemory.max;
    const percentage = max ? (used / max) * 100 : 0;

    let colorClass = "";
    if (percentage < 70) colorClass = "bg-success";
    else if (percentage < 90) colorClass = "bg-warning";
    else colorClass = "bg-danger";

    return {
      label: "JVM Memory",
      used: this.formatBytes(used),
      max: this.formatBytes(max),
      percentage: Math.round(percentage),
      colorClass,
    };
  }

  getDiskProgressData() {
    const used =
      this.systemData.diskSpace.total - this.systemData.diskSpace.free;
    const max = this.systemData.diskSpace.total;
    const percentage = max ? (used / max) * 100 : 0;

    let colorClass = "";
    if (percentage < 70) colorClass = "bg-success";
    else if (percentage < 90) colorClass = "bg-warning";
    else colorClass = "bg-danger";

    return {
      label: "Disk Usage",
      used: this.formatBytes(used),
      max: this.formatBytes(max),
      percentage: Math.round(percentage),
      colorClass,
    };
  }

  formatBytes(bytes: number, decimals = 1): string {
    if (!bytes) return "0 B";

    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["B", "KB", "MB", "GB", "TB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(dm))} ${sizes[i]}`;
  }

  // Chart data
  statusDistributionData: ChartData<"doughnut"> = {
    labels: ["Matched", "Unmatched", "Exceptions", "Reversals", "Spillovers"],
    datasets: [
      {
        data: [],
        backgroundColor: [
          "#ef4444", // Green - Matched
          "#f59e0b", // Amber - Unmatched
          "#10b981", // Red - Exceptions
          "#8b5cf6", // Purple - Reversals
          "#3b82f6", // Blue - Spillovers
        ],
        borderWidth: 0,
      },
    ],
  };

  // GL Accounts Grouped Bar Chart Data
  glAccountsBarChartData: ChartData<"bar"> = {
    labels: ["IMTS", "CONTROLLED", "CARDS", "MOBILES", "ATM", "NOSTROS"],
    datasets: [
      {
        label: "Opening Balance",
        data: [],
        backgroundColor: "#3b82f6",
        borderRadius: 4,
      },
      {
        label: "Closing Balance",
        data: [],
        backgroundColor: "#10b981",
        borderRadius: 4,
      },
    ],
  };

  trendChartData: ChartData<"line"> = {
    labels: [],
    datasets: [
      {
        label: "Matched",
        data: [],
        borderColor: "#10b981",
        backgroundColor: "rgba(16, 185, 129, 0.1)",
        tension: 0.4,
        fill: true,
      },
      {
        label: "Exceptions",
        data: [],
        borderColor: "#ef4444",
        backgroundColor: "rgba(239, 68, 68, 0.1)",
        tension: 0.4,
        fill: true,
      },
    ],
  };

  amountBarChartData: ChartData<"bar"> = {
    labels: [],
    datasets: [
      {
        label: "Total Amount",
        data: [],
        backgroundColor: "#3b82f6",
        borderRadius: 8,
      },
      {
        label: "Matched Amount",
        data: [],
        backgroundColor: "#10b981",
        borderRadius: 8,
      },
    ],
  };

  // Chart options
  doughnutChartOptions: ChartConfiguration["options"] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          padding: 15,
          font: { size: 12, family: "Inter, sans-serif" },
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        padding: 12,
        titleFont: { size: 14, weight: "bold" },
        bodyFont: { size: 13 },
        callbacks: {
          label: (context) => {
            const label = context.label || "";
            const value = context.parsed || 0;
            const total = (context.dataset.data as number[]).reduce(
              (a: number, b: any) => a + Number(b),
              0,
            );
            const percentage = ((value / total) * 100).toFixed(1);
            return `${label}: ${value.toLocaleString()} (${percentage}%)`;
          },
        },
      },
    },
  };

  // GL Accounts Bar Chart Options
  glAccountsBarChartOptions: ChartConfiguration["options"] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: {
          padding: 15,
          font: { size: 12, family: "Inter, sans-serif" },
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        padding: 12,
        titleFont: { size: 14, weight: "bold" },
        bodyFont: { size: 13 },
        callbacks: {
          label: (context) => {
            const label = context.dataset.label || "";
            const value = context.parsed.y || 0;
            return `${label}: KSH ${value.toLocaleString()}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: "rgba(0, 0, 0, 0.05)" },
        ticks: {
          font: { size: 11 },
          callback: (value) => "KSH " + Number(value).toLocaleString(),
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
      },
    },
  };

  lineChartOptions: ChartConfiguration["options"] = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index",
      intersect: false,
    },
    plugins: {
      legend: {
        position: "top",
        labels: {
          padding: 15,
          font: { size: 12, family: "Inter, sans-serif" },
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        padding: 12,
        titleFont: { size: 14, weight: "bold" },
        bodyFont: { size: 13 },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: "rgba(0, 0, 0, 0.05)" },
        ticks: { font: { size: 11 } },
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
      },
    },
  };

  barChartOptions: ChartConfiguration["options"] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: "top",
        labels: {
          padding: 15,
          font: { size: 12, family: "Inter, sans-serif" },
          usePointStyle: true,
        },
      },
      tooltip: {
        backgroundColor: "rgba(0, 0, 0, 0.8)",
        padding: 12,
        titleFont: { size: 14, weight: "bold" },
        bodyFont: { size: 13 },
        callbacks: {
          label: (context) => {
            const label = context.dataset.label || "";
            const value = context.parsed.y || 0;
            return `${label}: KSH ${value.toLocaleString()}`;
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: "rgba(0, 0, 0, 0.05)" },
        ticks: {
          font: { size: 11 },
          callback: (value) => "KSH " + Number(value).toLocaleString(),
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
      },
    },
  };

  constructor(private systemService: SystemMonitoringService) {}

  ngOnInit(): void {
    this.loadSystemMonitoringData();
    this.loadMetrics();
    // setInterval(() => this.loadMetrics(), 5000);
    this.loadDashboardData();

    this.selectedPeriod.valueChanges.subscribe(() => {
      this.loadDashboardData();
    });
  }

  loadMetrics() {
    forkJoin({
      total: this.systemService.getHttpRequestsTotal(),
      success: this.systemService.getHttpRequestsSuccess(),
      errors: this.systemService.getHttpRequestsErrors(),
    }).subscribe(({ total, success, errors }) => {
      const totalCount =
        total.measurements?.find((m) => m.statistic === "COUNT")?.value ?? 0;
      const totalTime =
        total.measurements?.find((m) => m.statistic === "TOTAL_TIME")?.value ??
        0;
      const avgMs = totalCount > 0 ? (totalTime / totalCount) * 1000 : 0;
      const successCount =
        success.measurements?.find((m) => m.statistic === "COUNT")?.value ?? 0;
      const errorCount =
        errors.measurements?.find((m) => m.statistic === "COUNT")?.value ?? 0;

      this.metrics = {
        ...this.metrics,
        httpRequests: {
          total: totalCount,
          success: successCount,
          errors: errorCount,
        },
        responseTime: {
          ...this.metrics.responseTime,
          avg: Math.round(avgMs), // ms
        },
      };
    });
  }

  loadSystemMonitoringData(): void {
    // JVM memory
    forkJoin({
      used: this.systemService.getJvmMemoryUsed(),
      total: this.systemService.getJvmMemoryTotal(),
    }).subscribe(({ used, total }) => {
      this.metrics.jvmMemory.used = used.measurements?.[0]?.value ?? 0;
      this.metrics.jvmMemory.max = total.measurements?.[0]?.value ?? 0;
    });

    // Disk usage
    this.systemService.getHealth().subscribe((health) => {
      this.systemData.diskSpace.total =
        health.components.diskSpace.details.total ?? 0;
      this.systemData.diskSpace.free =
        health.components.diskSpace.details.free ?? 0;
    });
  }

  loadDashboardData(): void {
    this.isLoading = true;

    // Simulate API call
    setTimeout(() => {
      const period = this.selectedPeriod.value || "day";

      // Generate mock data based on period
      this.stats = this.generateMockStats(period);
      this.updateStatusDistribution();
      this.updateTrendChart(period);
      this.updateAmountChart(period);
      this.updateGLAccountsChart();

      this.isLoading = false;
    }, 800);
  }

  /**
   * Generate mock statistics
   */
  private generateMockStats(period: string): ReconciliationStats {
    const multiplier = this.getPeriodMultiplier(period);

    const matched = Math.floor(Math.random() * 5000 * multiplier + 10000);
    const unmatched = Math.floor(Math.random() * 500 * multiplier + 200);
    const exceptions = Math.floor(Math.random() * 300 * multiplier + 100);
    const reversals = Math.floor(Math.random() * 150 * multiplier + 50);
    const spillovers = Math.floor(Math.random() * 200 * multiplier + 80);
    const totalTransactions =
      matched + unmatched + exceptions + reversals + spillovers;

    return {
      totalTransactions,
      matched,
      unmatched,
      exceptions,
      reversals,
      spillovers,
      matchRate: (matched / totalTransactions) * 100,
      exceptionRate: (exceptions / totalTransactions) * 100,
      totalAmount: Math.floor(Math.random() * 10000000 * multiplier + 5000000),
      matchedAmount: Math.floor(Math.random() * 8000000 * multiplier + 4500000),

      // New GL accounts data
      imtsGls: Math.floor(Math.random() * 1000 * multiplier + 5000),
      imtsMatched: Math.floor(Math.random() * 800 * multiplier + 4500),
      mobileGls: Math.floor(Math.random() * 800 * multiplier + 3000),
      mobileMatched: Math.floor(Math.random() * 700 * multiplier + 2500),
      cardsGls: Math.floor(Math.random() * 600 * multiplier + 2000),
      cardsMatched: Math.floor(Math.random() * 500 * multiplier + 1800),
      controlledGls: Math.floor(Math.random() * 400 * multiplier + 1500),
      controlledMatched: Math.floor(Math.random() * 350 * multiplier + 1200),
      atmGls: Math.floor(Math.random() * 300 * multiplier + 1000),
      atmMatched: Math.floor(Math.random() * 250 * multiplier + 800),
      nostrosGls: Math.floor(Math.random() * 200 * multiplier + 800),
      nostrosMatched: Math.floor(Math.random() * 180 * multiplier + 600),
    };
  }

  /**
   * Update status distribution doughnut chart
   */
  private updateStatusDistribution(): void {
    this.statusDistributionData.datasets[0].data = [
      this.stats.matched,
      this.stats.unmatched,
      this.stats.exceptions,
      this.stats.reversals,
      this.stats.spillovers,
    ];
  }

  /**
   * Update GL accounts bar chart
   */
  private updateGLAccountsChart(): void {
    this.glAccountsBarChartData.datasets[0].data = [
      this.stats.imtsGls,
      this.stats.controlledGls,
      this.stats.cardsGls,
      this.stats.mobileGls,
      this.stats.atmGls,
      this.stats.nostrosGls,
    ];

    this.glAccountsBarChartData.datasets[1].data = [
      this.stats.imtsMatched,
      this.stats.controlledMatched,
      this.stats.cardsMatched,
      this.stats.mobileMatched,
      this.stats.atmMatched,
      this.stats.nostrosMatched,
    ];
  }

  /**
   * Update trend line chart
   */
  private updateTrendChart(period: string): void {
    const trendData = this.generateMockTrendData(period);
    this.trendChartData.labels = trendData.map((d) => d.label);
    this.trendChartData.datasets[0].data = trendData.map((d) => d.matched);
    this.trendChartData.datasets[1].data = trendData.map((d) => d.exceptions);
  }

  /**
   * Update amount bar chart
   */
  private updateAmountChart(period: string): void {
    const amountData = this.generateMockAmountData(period);
    this.amountBarChartData.labels = amountData.labels;
    this.amountBarChartData.datasets[0].data = amountData.totalAmounts;
    this.amountBarChartData.datasets[1].data = amountData.matchedAmounts;
  }

  /**
   * Generate mock trend data
   */
  private generateMockTrendData(period: string): TrendData[] {
    const dataPoints = this.getDataPointsForPeriod(period);
    const result: TrendData[] = [];
    for (let i = 0; i < dataPoints.count; i++) {
      result.push({
        label: this.generateLabel(period, i, dataPoints.count),
        matched: Math.floor(Math.random() * 2000 + 8000),
        unmatched: Math.floor(Math.random() * 200 + 100),
        exceptions: Math.floor(Math.random() * 150 + 50),
        reversals: Math.floor(Math.random() * 100 + 30),
        spillovers: Math.floor(Math.random() * 120 + 40),
      });
    }
    return result;
  }

  /**
   * Generate mock amount data
   */
  private generateMockAmountData(period: string): any {
    const dataPoints = this.getDataPointsForPeriod(period);
    const labels: string[] = [];
    const totalAmounts: number[] = [];
    const matchedAmounts: number[] = [];
    for (let i = 0; i < dataPoints.count; i++) {
      labels.push(this.generateLabel(period, i, dataPoints.count));
      const total = Math.floor(Math.random() * 2000000 + 5000000);
      const matched = Math.floor(total * (0.85 + Math.random() * 0.1));
      totalAmounts.push(total);
      matchedAmounts.push(matched);
    }
    return { labels, totalAmounts, matchedAmounts };
  }

  /**
   * Get data points configuration for period
   */
  private getDataPointsForPeriod(period: string): {
    count: number;
    interval: string;
  } {
    switch (period) {
      case "day":
        return { count: 24, interval: "hour" };
      case "week":
        return { count: 7, interval: "day" };
      case "month":
        return { count: 30, interval: "day" };
      case "quarter":
        return { count: 12, interval: "week" };
      case "year":
        return { count: 12, interval: "month" };
      default:
        return { count: 7, interval: "day" };
    }
  }

  /**
   * Generate label based on period
   */
  private generateLabel(period: string, index: number, total: number): string {
    const now = new Date();
    switch (period) {
      case "day":
        return `${index}:00`;
      case "week":
        const weekDay = new Date(now.setDate(now.getDate() - (6 - index)));
        return weekDay.toLocaleDateString("en-US", { weekday: "short" });
      case "month":
        return `Day ${index + 1}`;
      case "quarter":
        return `Week ${index + 1}`;
      case "year":
        const months = [
          "Jan",
          "Feb",
          "Mar",
          "Apr",
          "May",
          "Jun",
          "Jul",
          "Aug",
          "Sep",
          "Oct",
          "Nov",
          "Dec",
        ];
        return months[index];
      default:
        return `Point ${index + 1}`;
    }
  }

  /**
   * Get multiplier based on period
   */
  private getPeriodMultiplier(period: string): number {
    switch (period) {
      case "day":
        return 1;
      case "week":
        return 7;
      case "month":
        return 30;
      case "quarter":
        return 90;
      case "year":
        return 365;
      default:
        return 1;
    }
  }

  /**
   * Refresh dashboard
   */
  refresh(): void {
    this.isRefreshing = true;
    this.loadDashboardData();
    setTimeout(() => (this.isRefreshing = false), 800);
  }

  /**
   * Export report
   */
  exportReport(): void {
    console.log("Exporting report...");
    // TODO: Call API to generate and download report
  }

  /**
   * Format currency in Kenyan Shillings
   */
  formatCurrency(value: number): string {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  }

  /**
   * Format percentage
   */
  formatPercentage(value: number): string {
    return value.toFixed(1) + "%";
  }

  /**
   * Get status color
   */
  getStatusColor(type: string): string {
    const colors: { [key: string]: string } = {
      matched: "#10b981",
      unmatched: "#f59e0b",
      exceptions: "#ef4444",
      reversals: "#8b5cf6",
      spillovers: "#3b82f6",
    };
    return colors[type] || "#6b7280";
  }
}
