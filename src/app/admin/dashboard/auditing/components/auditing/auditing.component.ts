import { Component, computed, OnInit, signal } from "@angular/core";
import { AuditService } from "../../services/audit.service";
import {
  AuditCategory,
  AuditData,
  AuditSeverity,
  AuditStatus,
  DateRange,
} from "../../data/audit-data";
import { SpecialSnackbarService } from "src/app/shared/services/special-snackbar";

@Component({
  selector: "app-auditing",
  templateUrl: "./auditing.component.html",
  styleUrls: ["./auditing.component.sass"],
  standalone: false,
})
export class AuditingComponent implements OnInit {
  readonly AuditCategory = AuditCategory;
  readonly AuditSeverity = AuditSeverity;
  readonly AuditStatus = AuditStatus;

  loading = signal<boolean>(false);
  refreshing = signal<boolean>(false);
  lastUpdated = signal<Date>(new Date());

  logs = signal<AuditData[]>([]);
  totalRows = signal<number>(0);
  totalPages = signal<number>(1);

  selectedRange = signal<DateRange>("24h");
  selectedCategory = signal<AuditCategory | "ALL">("ALL");
  selectedSeverity = signal<AuditSeverity | "ALL">("ALL");
  selectedStatus = signal<AuditStatus | "ALL">("ALL");
  actorQuery = signal<string>("");
  resourceQuery = signal<string>("");

  pageSize = signal<number>(15);
  currentPage = signal<number>(0);

  // ── row expansion
  expandedId = signal<string | null>(null);

  shimmerRows = Array(8);

  readonly categoryTabs: Array<{
    key: AuditCategory | "ALL";
    label: string;
    icon: string;
  }> = [
    { key: "ALL", label: "All Events", icon: "bi bi-list-ul" },
    {
      key: AuditCategory.RECONCILIATION,
      label: "Reconciliation",
      icon: "bi bi-arrow-left-right",
    },
    { key: AuditCategory.SETTLEMENT, label: "Settlement", icon: "bi bi-bank" },
    {
      key: AuditCategory.SECURITY,
      label: "Security",
      icon: "bi bi-shield-lock",
    },
    {
      key: AuditCategory.REPORTING,
      label: "Reporting",
      icon: "bi bi-file-earmark-bar-graph",
    },
    {
      key: AuditCategory.CONFIGURATION,
      label: "Configuration",
      icon: "bi bi-sliders",
    },
  ];

  readonly rangeOptions: Array<{ key: DateRange; label: string }> = [
    { key: "1h", label: "Last hour" },
    { key: "24h", label: "Last 24h" },
    { key: "7d", label: "Last 7 days" },
    { key: "30d", label: "Last 30 days" },
    { key: "90d", label: "Last 90 days" },
    { key: "all", label: "All time" },
  ];

  pages = computed<(number | "…")[]>(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (total <= 7) return Array.from({ length: total }, (_, i) => i);
    const arr: (number | "…")[] = [0];
    if (current > 3) arr.push("…");
    for (
      let i = Math.max(1, current - 1);
      i <= Math.min(total - 2, current + 1);
      i++
    )
      arr.push(i);
    if (current < total - 4) arr.push("…");
    arr.push(total - 1);
    return arr;
  });

  constructor(
    private auditService: AuditService,
    private snackbar: SpecialSnackbarService,
  ) {}

  ngOnInit(): void {
    this.fetch();
  }

  private fetch(isRefresh = false): void {
    if (isRefresh) {
      this.refreshing.set(true);
    } else {
      this.loading.set(true);
    }

    const { from, to } = this.rangeToInstants(this.selectedRange());
    const category = this.selectedCategory();
    const severity = this.selectedSeverity();
    const status = this.selectedStatus();

    this.auditService
      .filter({
        from,
        to,
        category: category !== "ALL" ? category : undefined,
        severity: severity !== "ALL" ? severity : undefined,
        status: status !== "ALL" ? status : undefined,
        actor: this.actorQuery() || undefined,
        resource: this.resourceQuery() || undefined,
        page: this.currentPage(),
        size: this.pageSize(),
        sortBy: "timestamp",
        direction: "desc",
      })
      .subscribe({
        next: (res) => {
          const paged = res?.result;
          const raw: any[] = paged?.data ?? [];

          this.logs.set(
            raw.map((item: any) => ({
              ...item,
              timestamp: item.timestamp ? new Date(item.timestamp) : new Date(),
              changes: Array.isArray(item.changes) ? item.changes : [],
            })),
          );

          this.totalRows.set(paged?.totalItems ?? raw.length);
          this.totalPages.set(paged?.totalPages ?? 1);
          this.lastUpdated.set(new Date());
        },
        error: (err) => {
          console.error("Audit fetch error", err);
          this.snackbar.showErrorNotification(
            "Could not load audit events. Please try again.",
          );
        },
        complete: () => {
          this.loading.set(false);
          this.refreshing.set(false);
        },
      });
  }

  // filter actions
  refresh(): void {
    this.fetch(true);
  }

  setRange(r: DateRange): void {
    this.selectedRange.set(r);
    this.currentPage.set(0);
    this.fetch();
  }

  setCategory(c: AuditCategory | "ALL"): void {
    this.selectedCategory.set(c);
    this.currentPage.set(0);
    this.fetch();
  }

  setSeverity(s: AuditSeverity | "ALL"): void {
    this.selectedSeverity.set(s);
    this.currentPage.set(0);
    this.fetch();
  }

  setStatus(s: AuditStatus | "ALL"): void {
    this.selectedStatus.set(s);
    this.currentPage.set(0);
    this.fetch();
  }

  onActorInput(ev: Event): void {
    this.actorQuery.set((ev.target as HTMLInputElement).value);
    this.currentPage.set(0);
    this.fetch();
  }

  onResourceInput(ev: Event): void {
    this.resourceQuery.set((ev.target as HTMLInputElement).value);
    this.currentPage.set(0);
    this.fetch();
  }

  clearFilters(): void {
    this.selectedCategory.set("ALL");
    this.selectedSeverity.set("ALL");
    this.selectedStatus.set("ALL");
    this.selectedRange.set("24h");
    this.actorQuery.set("");
    this.resourceQuery.set("");
    this.currentPage.set(0);
    this.fetch();
  }

  // pagination
  goToPage(p: number): void {
    if (p >= 0 && p < this.totalPages()) {
      this.currentPage.set(p);
      this.fetch();
    }
  }

  prevPage(): void {
    if (this.currentPage() > 0) {
      this.currentPage.update((v) => v - 1);
      this.fetch();
    }
  }

  nextPage(): void {
    if (this.currentPage() < this.totalPages() - 1) {
      this.currentPage.update((v) => v + 1);
      this.fetch();
    }
  }

  onPageSizeChange(ev: Event): void {
    this.pageSize.set(Number((ev.target as HTMLSelectElement).value));
    this.currentPage.set(0);
    this.fetch();
  }

  toggleExpand(id: string): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }

  exportCsv(): void {
    const rows = [
      [
        "Timestamp",
        "Category",
        "Severity",
        "Status",
        "Event Type",
        "Activity",
        "User",
        "Role",
        "Resource",
        "Resource ID",
        "IP",
      ],
      ...this.logs().map((l) => [
        l.timestamp instanceof Date ? l.timestamp.toISOString() : l.timestamp,
        l.category,
        l.severity,
        l.status,
        l.eventType,
        (l.activity || "").replace(/"/g, '""'),
        l.userEmail,
        l.actorRole ?? "",
        l.resource ?? "",
        l.resourceId ?? "",
        l.ipAddress ?? "",
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `recon-audit-${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  trackRow = (_: number, row: AuditData) => row.id;
  trackPage = (_: number, p: number | "…") => p;
  min = (a: number, b: number) => Math.min(a, b);

  categoryBadge(c: AuditCategory): string {
    const map: Partial<Record<AuditCategory, string>> = {
      [AuditCategory.RECONCILIATION]:
        "bg-blue-50 text-blue-700 border-blue-200",
      [AuditCategory.SETTLEMENT]:
        "bg-emerald-50 text-emerald-700 border-emerald-200",
      [AuditCategory.SECURITY]: "bg-rose-50 text-rose-700 border-rose-200",
      [AuditCategory.REPORTING]:
        "bg-violet-50 text-violet-700 border-violet-200",
      [AuditCategory.CONFIGURATION]:
        "bg-amber-50 text-amber-700 border-amber-200",
    };
    return map[c] ?? "bg-gray-100 text-gray-600 border-gray-200";
  }

  severityDot(s: AuditSeverity): string {
    const map: Record<AuditSeverity, string> = {
      [AuditSeverity.INFO]: "bg-blue-500",
      [AuditSeverity.WARNING]: "bg-amber-500",
      [AuditSeverity.ERROR]: "bg-rose-500",
      [AuditSeverity.CRITICAL]: "bg-red-600 ring-2 ring-red-300",
    };
    return map[s] ?? "bg-gray-400";
  }

  severityBadge(s: AuditSeverity): string {
    const map: Record<AuditSeverity, string> = {
      [AuditSeverity.INFO]: "bg-blue-100 text-blue-800",
      [AuditSeverity.WARNING]: "bg-yellow-100 text-yellow-800",
      [AuditSeverity.ERROR]: "bg-rose-100 text-rose-800",
      [AuditSeverity.CRITICAL]: "bg-red-100 text-red-800",
    };
    return map[s] ?? "bg-gray-100 text-gray-800";
  }

  statusBadge(s: AuditStatus): string {
    const map: Record<AuditStatus, string> = {
      [AuditStatus.SUCCESS]: "text-[#2A5CAA] bg-[#2A5CAA]/10",
      [AuditStatus.FAILURE]: "text-red-500 bg-[#2A5CAA]/10",
      [AuditStatus.BLOCKED]: "text-red-500 bg-[#2A5CAA]/10",
      [AuditStatus.PENDING]: "text-white bg-[#2A5CAA]",
    };
    return map[s] ?? "text-gray-600 bg-gray-200";
  }

  relativeTime(d: Date | string): string {
    const date = d instanceof Date ? d : new Date(d);
    const diff = (Date.now() - date.getTime()) / 1000;
    if (diff < 60) return `${Math.floor(diff)}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 7 * 86400) return `${Math.floor(diff / 86400)}d ago`;
    return date.toLocaleDateString();
  }

  formatTimestamp(d: Date | string): string {
    const date = d instanceof Date ? d : new Date(d);
    return date.toLocaleString();
  }

  objectEntries(obj: any): [string, any][] {
    return obj ? Object.entries(obj) : [];
  }

  private rangeToInstants(r: DateRange): { from?: string; to?: string } {
    const now = new Date();
    if (r === "all") return {};

    const msMap: Record<Exclude<DateRange, "all">, number> = {
      "1h": 1 * 3600 * 1000,
      "24h": 24 * 3600 * 1000,
      "7d": 7 * 24 * 3600 * 1000,
      "30d": 30 * 24 * 3600 * 1000,
      "90d": 90 * 24 * 3600 * 1000,
    };

    const from = new Date(
      now.getTime() - msMap[r as Exclude<DateRange, "all">],
    );
    return {
      from: from.toISOString(),
      to: now.toISOString(),
    };
  }
}
