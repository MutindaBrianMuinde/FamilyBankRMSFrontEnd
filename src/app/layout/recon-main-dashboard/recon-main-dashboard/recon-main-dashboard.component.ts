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
  selectedPeriod = new FormControl("day");
  isLoading = false;
  isRefreshing = false;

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

  constructor(private systemService: SystemMonitoringService) {}

  ngOnInit(): void {
    this.loadSystemMonitoringData();
    this.loadMetrics();
    // setInterval(() => this.loadMetrics(), 5000);
  }

  loadMetrics() {
    forkJoin({
      total: this.systemService.getHttpRequests(),
      success: this.systemService.getHttpRequestsByOutcome("SUCCESS"),
      clientError: this.systemService.getHttpRequestsByOutcome("CLIENT_ERROR"),
    }).subscribe(({ total, success, clientError }) => {
      const totalCount =
        total.measurements.find((m) => m.statistic === "COUNT")?.value ?? 0;

      const totalTime =
        total.measurements.find((m) => m.statistic === "TOTAL_TIME")?.value ??
        0;

      const successCount =
        success.measurements.find((m) => m.statistic === "COUNT")?.value ?? 0;

      const clientErrorCount =
        clientError.measurements.find((m) => m.statistic === "COUNT")?.value ??
        0;

      this.metrics.httpRequests = {
        total: totalCount,
        success: successCount,
        errors: clientErrorCount, // ← THIS WAS THE ISSUE
      };

      this.metrics.responseTime.avg =
        totalCount > 0 ? Math.round((totalTime / totalCount) * 1000) : 0;
    });
  }

  loadSystemMonitoringData(): void {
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

  refresh(): void {
    this.isRefreshing = true;
    setTimeout(() => (this.isRefreshing = false), 800);
  }

  exportReport(): void {
    console.log("Exporting report...");
  }

  formatCurrency(value: number): string {
    return new Intl.NumberFormat("en-KE", {
      style: "currency",
      currency: "KES",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  }

  formatPercentage(value: number): string {
    return value.toFixed(1) + "%";
  }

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
