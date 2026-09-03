import { Component, OnInit, OnDestroy } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  SchedulerConfig,
  SchedulerRun,
  SchedulerLog,
  LogLevel,
} from "../../databridge.service";
import { AddSchedulerDialogComponent } from "../../dialogs/add-scheduler-dialog/add-scheduler-dialog.component";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

@Component({
  standalone: false,
  selector: "app-scheduler",
  templateUrl: "./scheduler.component.html",
  styleUrls: ["./scheduler.component.scss"],
})
export class SchedulerComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  isLoadingRuns = false;
  schedulers: SchedulerConfig[] = [];
  pagedSchedulers: SchedulerConfig[] = [];
  runs: SchedulerRun[] = [];
  filteredRuns: SchedulerRun[] = [];
  selectedSchedulerId: string | null = null;
  activeTab: "schedulers" | "runs" = "schedulers";
  expandedRunId: string | null = null;

  // Run history filters
  runSearch = "";
  runStatusFilter = "ALL";

  toggleRunExpand(runId: string): void {
    this.expandedRunId = this.expandedRunId === runId ? null : runId;
  }

  applyRunFilters(): void {
    let result = [...this.runs];
    if (this.runStatusFilter !== "ALL") {
      result = result.filter((r) => r.status === this.runStatusFilter);
    }
    if (this.runSearch.trim()) {
      const t = this.runSearch.toLowerCase();
      result = result.filter(
        (r) =>
          r.schedulerName.toLowerCase().includes(t) ||
          (r.errorMessage ?? "").toLowerCase().includes(t) ||
          (r.outputFile ?? "").toLowerCase().includes(t),
      );
    }
    this.filteredRuns = result;
  }

  onRunSearch(term: string): void {
    this.runSearch = term;
    this.applyRunFilters();
  }
  onRunStatusFilter(s: string): void {
    this.runStatusFilter = s;
    this.applyRunFilters();
  }

  // Log drawer state (for scheduler list)
  logDrawerOpen = false;
  logDrawerScheduler: SchedulerConfig | null = null;
  logs: SchedulerLog[] = [];
  filteredLogs: SchedulerLog[] = [];
  isLoadingLogs = false;
  logFilter: LogLevel | "ALL" = "ALL";
  logSearch = "";
  autoScroll = true;

  // Run History log drawer state (separate - dark slate design)
  runLogDrawerOpen = false;
  runLogDrawerRun: SchedulerRun | null = null;
  runLogs: SchedulerLog[] = [];
  isLoadingRunLogs = false;

  readonly logLevels = [
    { value: "ALL", label: "All" },
    { value: "INFO", label: "INFO" },
    { value: "WARN", label: "WARN" },
    { value: "ERROR", label: "ERROR" },
    { value: "DEBUG", label: "DEBUG" },
  ];

  // Pagination
  pageIndex = 0;
  readonly pageSize = 8;

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.schedulers.length / this.pageSize));
  }
  get pageStart(): number {
    return this.schedulers.length ? this.pageIndex * this.pageSize + 1 : 0;
  }
  get pageEnd(): number {
    return Math.min(
      (this.pageIndex + 1) * this.pageSize,
      this.schedulers.length,
    );
  }
  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePage();
    }
  }
  nextPage(): void {
    if (this.pageIndex < this.totalPages - 1) {
      this.pageIndex++;
      this.updatePage();
    }
  }
  updatePage(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedSchedulers = this.schedulers.slice(start, start + this.pageSize);
  }

  constructor(
    private svc: DatabridgeService,
    private dialog: MatDialog,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.loadSchedulers();
    this.loadRuns();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadSchedulers(): void {
    this.isLoading = true;
    this.svc
      .getSchedulers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (s) => {
          this.schedulers = s;
          this.pageIndex = 0;
          this.updatePage();
          this.isLoading = false;
        },
        error: () => {
          this.toast.alertError("Failed to load schedulers");
          this.isLoading = false;
        },
      });
  }

  loadRuns(schedulerId?: string): void {
    this.isLoadingRuns = true;
    this.svc
      .getSchedulerRuns(schedulerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (r) => {
          this.runs = r;
          this.applyRunFilters();
          this.isLoadingRuns = false;
        },
        error: () => {
          this.isLoadingRuns = false;
        },
      });
  }

  openAddDialog(scheduler?: SchedulerConfig): void {
    const ref = this.dialog.open(AddSchedulerDialogComponent, {
      width: "720px",
      maxWidth: "95vw",
      maxHeight: "92vh",
      panelClass: "app-databridge-dialog",
      disableClose: true,
      data: { scheduler: scheduler ?? null, mode: scheduler ? "edit" : "add" },
    });

    ref.afterClosed().subscribe((result: Partial<SchedulerConfig> | null) => {
      if (!result) return;
      if (scheduler) {
        this.svc
          .updateScheduler(scheduler.id, result)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.toast.alertSuccess("Scheduler updated");
              this.loadSchedulers();
            },
            error: () => this.toast.alertError("Failed to update scheduler"),
          });
      } else {
        this.svc
          .createScheduler(result)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.toast.alertSuccess("Scheduler created");
              this.loadSchedulers();
            },
            error: () => this.toast.alertError("Failed to create scheduler"),
          });
      }
    });
  }

  onToggle(scheduler: SchedulerConfig): void {
    this.svc
      .toggleScheduler(scheduler.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (updated) => {
          const idx = this.schedulers.findIndex((s) => s.id === scheduler.id);
          if (idx > -1) this.schedulers[idx] = updated;
          this.toast.alertSuccess(
            updated.enabled ? "Scheduler enabled" : "Scheduler paused",
          );
        },
        error: () => this.toast.alertError("Failed to toggle scheduler"),
      });
  }

  viewRuns(scheduler: SchedulerConfig): void {
    this.selectedSchedulerId = scheduler.id;
    this.activeTab = "runs";
    this.loadRuns(scheduler.id);
  }

  clearRunFilter(): void {
    this.selectedSchedulerId = null;
    this.loadRuns();
  }

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      SUCCESS: "text-[#2A5CAA] bg-[#2A5CAA]/10",
      RUNNING: "text-white bg-[#2A5CAA]",
      PENDING: "text-white bg-[#2A5CAA]",
      FAILED: "text-red-400 bg-[#2A5CAA]/10",
      PAUSED: "text-gray-500 bg-gray-200",
    };
    return map[status] ?? "bg-gray-100 text-gray-500";
  }

  getStubIcon(type: string): string {
    const map: Record<string, string> = {
      DATABASE: "storage",
      SFTP: "folder_open",
      EMAIL: "mail_outline",
      API: "api",
    };
    return map[type] ?? "device_hub";
  }

  countByStatus(status: string): number {
    return this.schedulers.filter((s) => s.status === status).length;
  }

  getDuration(start: string, end: string): string {
    const ms = new Date(end).getTime() - new Date(start).getTime();
    const s = Math.floor(ms / 1000);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return rem > 0 ? `${m}m ${rem}s` : `${m}m`;
  }

  getSchedulerById(id: string): SchedulerConfig | undefined {
    return this.schedulers.find((s) => s.id === id);
  }

  getRelativeTime(dateStr: string): string {
    const now = new Date();
    const date = new Date(dateStr);
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    if (diffDay > 0) return diffDay === 1 ? "1 day ago" : `${diffDay} days ago`;
    if (diffHour > 0)
      return diffHour === 1 ? "1 hour ago" : `${diffHour} hours ago`;
    if (diffMin > 0)
      return diffMin === 1 ? "1 minute ago" : `${diffMin} minutes ago`;
    return diffSec <= 10 ? "just now" : `${diffSec} seconds ago`;
  }

  // ── Log Drawer ───────────────────────────────────────────────────────────

  openLogs(scheduler: SchedulerConfig): void {
    this.logDrawerScheduler = scheduler;
    this.logDrawerOpen = true;
    this.logs = [];
    this.filteredLogs = [];
    this.logFilter = "ALL";
    this.logSearch = "";
    this.isLoadingLogs = true;
    this.svc
      .getLogs(scheduler.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (logs) => {
          this.logs = logs;
          this.applyLogFilter();
          this.isLoadingLogs = false;
        },
        error: () => {
          this.isLoadingLogs = false;
        },
      });
  }

  closeLogs(): void {
    this.logDrawerOpen = false;
    this.logDrawerScheduler = null;
  }

  applyLogFilter(): void {
    let result = [...this.logs];
    if (this.logFilter !== "ALL") {
      result = result.filter((l) => l.level === this.logFilter);
    }
    if (this.logSearch.trim()) {
      const t = this.logSearch.toLowerCase();
      result = result.filter(
        (l) =>
          l.message.toLowerCase().includes(t) ||
          l.timestamp.includes(t) ||
          l.level.toLowerCase().includes(t),
      );
    }
    this.filteredLogs = result;
  }

  onLogFilter(level: LogLevel | "ALL"): void {
    this.logFilter = level;
    this.applyLogFilter();
  }

  onLogSearch(term: string): void {
    this.logSearch = term;
    this.applyLogFilter();
  }

  getLogLevelClass(level: string): string {
    const map: Record<string, string> = {
      INFO: "bg-gray-100 text-gray-600",
      WARN: "bg-amber-50 text-amber-700",
      ERROR: "bg-red-50 text-red-600",
      DEBUG: "bg-slate-50 text-slate-400",
    };
    return map[level] ?? "bg-gray-100 text-gray-500";
  }

  getLogTextClass(level: string): string {
    const map: Record<string, string> = {
      INFO: "text-gray-700",
      WARN: "text-amber-700",
      ERROR: "text-red-600",
      DEBUG: "text-gray-400",
    };
    return map[level] ?? "text-gray-600";
  }

  get selectedSchedulerName(): string {
    return (
      this.schedulers.find((s) => s.id === this.selectedSchedulerId)?.name ?? ""
    );
  }

  // ── Run History Log Drawer (separate dark slate design) ─────────────────────

  openRunLogDrawer(run: SchedulerRun): void {
    this.runLogDrawerRun = run;
    this.runLogDrawerOpen = true;
    this.runLogs = [];
    this.isLoadingRunLogs = true;
    this.svc
      .getLogs(run.schedulerId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (logs) => {
          this.runLogs = logs;
          this.isLoadingRunLogs = false;
        },
        error: () => {
          this.isLoadingRunLogs = false;
        },
      });
  }

  closeRunLogDrawer(): void {
    this.runLogDrawerOpen = false;
    this.runLogDrawerRun = null;
  }

  getRunLogCounts(): { info: number; warn: number; error: number } {
    return {
      info: this.runLogs.filter((l) => l.level === "INFO").length,
      warn: this.runLogs.filter((l) => l.level === "WARN").length,
      error: this.runLogs.filter((l) => l.level === "ERROR").length,
    };
  }

  scrollToWarning(): void {
    const warnElement = document.querySelector(".warn-log-line");
    if (warnElement) {
      warnElement.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }

  downloadRunLogs(): void {
    if (!this.runLogDrawerRun || this.runLogs.length === 0) return;
    let content = "";
    this.runLogs.forEach((log, i) => {
      content += `${String(i + 1).padStart(3, "0")} [${log.timestamp}] ${log.level} ${log.message}\n`;
    });
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${this.runLogDrawerRun.schedulerName}-run-${this.runLogDrawerRun.id}-logs.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  copyRunId(): void {
    if (!this.runLogDrawerRun) return;
    navigator.clipboard.writeText(this.runLogDrawerRun.id);
  }
}
