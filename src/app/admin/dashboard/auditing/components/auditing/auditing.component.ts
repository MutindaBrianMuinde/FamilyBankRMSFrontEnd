import { Component, computed, OnInit, signal } from "@angular/core";
import {
  AuditCategory,
  AuditData,
  AuditSeverity,
  AuditStatus,
  DateRange,
} from "../../data/audit-data";

@Component({
  selector: "app-auditing",
  templateUrl: "./auditing.component.html",
  styleUrls: ["./auditing.component.sass"],
  standalone: false,
})
export class AuditingComponent implements OnInit {
  // ── expose enums to template ────────────────────────────────────────
  readonly AuditCategory = AuditCategory;
  readonly AuditSeverity = AuditSeverity;
  readonly AuditStatus = AuditStatus;

  // ── state ────────────────────────────────────────────────────────────
  loading = signal<boolean>(false);
  refreshing = signal<boolean>(false);
  lastUpdated = signal<Date>(new Date());
  allLogs = signal<AuditData[]>([]);

  // filters
  selectedRange = signal<DateRange>("24h");
  selectedCategory = signal<AuditCategory | "ALL">("ALL");
  selectedSeverity = signal<AuditSeverity | "ALL">("ALL");
  selectedStatus = signal<AuditStatus | "ALL">("ALL");
  actorQuery = signal<string>("");
  resourceQuery = signal<string>("");

  // pagination
  pageSize = signal<number>(15);
  currentPage = signal<number>(0);

  // row expansion (accordion feel)
  expandedId = signal<string | null>(null);

  // shimmer placeholder rows
  shimmerRows = Array(8);

  // ── tab / filter config ──────────────────────────────────────────────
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

  // ── computed ─────────────────────────────────────────────────────────
  filteredLogs = computed<AuditData[]>(() => {
    const cutoff = this.rangeCutoff(this.selectedRange());
    const cat = this.selectedCategory();
    const sev = this.selectedSeverity();
    const status = this.selectedStatus();
    const actorQ = this.actorQuery().toLowerCase().trim();
    const resourceQ = this.resourceQuery().toLowerCase().trim();

    return this.allLogs().filter((l) => {
      const ts =
        l.timestamp instanceof Date ? l.timestamp : new Date(l.timestamp);
      if (cutoff && ts < cutoff) return false;
      if (cat !== "ALL" && l.category !== cat) return false;
      if (sev !== "ALL" && l.severity !== sev) return false;
      if (status !== "ALL" && l.status !== status) return false;
      if (actorQ && !(l.userEmail || "").toLowerCase().includes(actorQ))
        return false;
      if (resourceQ) {
        const hay =
          `${l.resource ?? ""} ${l.resourceName ?? ""} ${l.resourceId ?? ""}`.toLowerCase();
        if (!hay.includes(resourceQ)) return false;
      }
      return true;
    });
  });

  totalRows = computed(() => this.filteredLogs().length);
  totalPages = computed(() =>
    Math.max(1, Math.ceil(this.totalRows() / this.pageSize())),
  );

  pagedLogs = computed<AuditData[]>(() => {
    const start = this.currentPage() * this.pageSize();
    return this.filteredLogs().slice(start, start + this.pageSize());
  });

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

  constructor() {}

  ngOnInit(): void {
    // Load mock data immediately — swap loadLogs() for API call when backend is ready
    this.allLogs.set(this.mockLogs());
    this.lastUpdated.set(new Date());
  }

  // ── actions ───────────────────────────────────────────────────────────
  refresh(): void {
    this.refreshing.set(true);
    setTimeout(() => {
      this.allLogs.set(this.mockLogs());
      this.lastUpdated.set(new Date());
      this.refreshing.set(false);
    }, 400);
  }

  setCategory(c: AuditCategory | "ALL"): void {
    this.selectedCategory.set(c);
    this.currentPage.set(0);
  }
  setSeverity(s: AuditSeverity | "ALL"): void {
    this.selectedSeverity.set(s);
    this.currentPage.set(0);
  }
  setStatus(s: AuditStatus | "ALL"): void {
    this.selectedStatus.set(s);
    this.currentPage.set(0);
  }
  setRange(r: DateRange): void {
    this.selectedRange.set(r);
    this.currentPage.set(0);
  }

  onActorInput(ev: Event): void {
    this.actorQuery.set((ev.target as HTMLInputElement).value);
    this.currentPage.set(0);
  }
  onResourceInput(ev: Event): void {
    this.resourceQuery.set((ev.target as HTMLInputElement).value);
    this.currentPage.set(0);
  }

  clearFilters(): void {
    this.selectedCategory.set("ALL");
    this.selectedSeverity.set("ALL");
    this.selectedStatus.set("ALL");
    this.selectedRange.set("24h");
    this.actorQuery.set("");
    this.resourceQuery.set("");
    this.currentPage.set(0);
  }

  toggleExpand(id: string): void {
    this.expandedId.set(this.expandedId() === id ? null : id);
  }

  goToPage(p: number): void {
    if (p >= 0 && p < this.totalPages()) this.currentPage.set(p);
  }
  prevPage(): void {
    if (this.currentPage() > 0) this.currentPage.update((v) => v - 1);
  }
  nextPage(): void {
    if (this.currentPage() < this.totalPages() - 1)
      this.currentPage.update((v) => v + 1);
  }
  onPageSizeChange(ev: Event): void {
    this.pageSize.set(Number((ev.target as HTMLSelectElement).value));
    this.currentPage.set(0);
  }

  exportCsv(): void {
    const logs = this.filteredLogs();
    const rows = [
      [
        "Timestamp",
        "Category",
        "Severity",
        "Status",
        "Event Type",
        "Activity",
        "User",
        "Resource",
        "Resource ID",
        "IP",
      ],
      ...logs.map((l) => [
        l.timestamp instanceof Date ? l.timestamp.toISOString() : l.timestamp,
        l.category,
        l.severity,
        l.status,
        l.eventType,
        (l.activity || "").replace(/"/g, '""'),
        l.userEmail,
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

  // ── display helpers ──────────────────────────────────────────────────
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

  private rangeCutoff(r: DateRange): Date | null {
    const now = Date.now();
    const map: Record<DateRange, number | null> = {
      "1h": 3600 * 1000,
      "24h": 24 * 3600 * 1000,
      "7d": 7 * 24 * 3600 * 1000,
      "30d": 30 * 24 * 3600 * 1000,
      "90d": 90 * 24 * 3600 * 1000,
      all: null,
    };
    const ms = map[r];
    return ms ? new Date(now - ms) : null;
  }

  // ── mock data ────────────────────────────────────────────────────────
  private mockLogs(): AuditData[] {
    const now = Date.now();
    const min = 60 * 1000,
      hr = 60 * min,
      day = 24 * hr;
    const logs: AuditData[] = [
      // RECONCILIATION
      {
        id: "ra-001",
        timestamp: new Date(now - 3 * min),
        category: AuditCategory.RECONCILIATION,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "RECON_MATCHED",
        activity:
          "Batch RECON-20458 matched successfully — 4,200 transactions cleared",
        userEmail: "sarah.omondi@emtech.co.ke",
        actorRole: "RECONCILER",
        resource: "Reconciliation",
        resourceId: "recon_20458",
        resourceName: "RECON-20458",
        ipAddress: "10.10.1.45",
        metadata: {
          totalTx: 4200,
          matchedTx: 4200,
          unmatchedTx: 0,
          period: "2026-08-02",
          channel: "M-Pesa",
          branch: "HQ",
        },
      },
      {
        id: "ra-002",
        timestamp: new Date(now - 18 * min),
        category: AuditCategory.RECONCILIATION,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.SUCCESS,
        eventType: "RECON_PARTIAL",
        activity:
          "Partial match on RECON-20455 — 12 unmatched items require review",
        userEmail: "james.karanja@emtech.co.ke",
        actorRole: "RECONCILER",
        resource: "Reconciliation",
        resourceId: "recon_20455",
        resourceName: "RECON-20455",
        ipAddress: "10.10.1.46",
        changes: [
          { field: "status", before: "IN_PROGRESS", after: "PARTIAL_MATCH" },
        ],
        metadata: {
          totalTx: 3850,
          matchedTx: 3838,
          unmatchedTx: 12,
          period: "2026-08-01",
          channel: "Card",
          branch: "Westlands",
        },
      },
      {
        id: "ra-003",
        timestamp: new Date(now - 1.2 * hr),
        category: AuditCategory.RECONCILIATION,
        severity: AuditSeverity.ERROR,
        status: AuditStatus.FAILURE,
        eventType: "RECON_FAILED",
        activity:
          "Reconciliation RECON-20451 failed — source file format mismatch",
        userEmail: "SYSTEM",
        resource: "Reconciliation",
        resourceId: "recon_20451",
        resourceName: "RECON-20451",
        ipAddress: "",
        metadata: {
          reason: "FILE_FORMAT_MISMATCH",
          expectedFormat: "CSV-v2",
          receivedFormat: "XLSX",
          channel: "Bank",
        },
      },
      {
        id: "ra-004",
        timestamp: new Date(now - 3.5 * hr),
        category: AuditCategory.RECONCILIATION,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "RECON_APPROVED",
        activity:
          "Reconciliation RECON-20448 reviewed and approved by supervisor",
        userEmail: "peter.mwangi@emtech.co.ke",
        actorRole: "SUPERVISOR",
        resource: "Reconciliation",
        resourceId: "recon_20448",
        resourceName: "RECON-20448",
        ipAddress: "10.10.1.12",
        changes: [
          { field: "status", before: "PENDING_APPROVAL", after: "APPROVED" },
        ],
        metadata: {
          approvedItems: 5100,
          period: "2026-07-31",
          channel: "M-Pesa",
        },
      },
      {
        id: "ra-005",
        timestamp: new Date(now - 5 * hr),
        category: AuditCategory.RECONCILIATION,
        severity: AuditSeverity.CRITICAL,
        status: AuditStatus.FAILURE,
        eventType: "RECON_DISCREPANCY",
        activity:
          "Critical discrepancy detected on RECON-20444 — KES 240,000 variance",
        userEmail: "SYSTEM",
        resource: "Reconciliation",
        resourceId: "recon_20444",
        resourceName: "RECON-20444",
        ipAddress: "",
        metadata: {
          variance: 240000,
          currency: "KES",
          period: "2026-07-30",
          escalatedTo: "peter.mwangi@emtech.co.ke",
        },
      },
      {
        id: "ra-006",
        timestamp: new Date(now - 1.1 * day),
        category: AuditCategory.RECONCILIATION,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "RECON_REOPENED",
        activity:
          "Reconciliation RECON-20430 reopened for amendment after new file upload",
        userEmail: "sarah.omondi@emtech.co.ke",
        actorRole: "RECONCILER",
        resource: "Reconciliation",
        resourceId: "recon_20430",
        resourceName: "RECON-20430",
        ipAddress: "10.10.1.45",
        changes: [
          { field: "status", before: "APPROVED", after: "IN_PROGRESS" },
        ],
        metadata: {
          reason: "Updated source file from bank",
          period: "2026-07-29",
        },
      },
      // SETTLEMENT
      {
        id: "sa-001",
        timestamp: new Date(now - 8 * min),
        category: AuditCategory.SETTLEMENT,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "SETTLEMENT_INITIATED",
        activity:
          "Settlement STL-8821 initiated — KES 14,200,000 to 3 counterparties",
        userEmail: "finance@emtech.co.ke",
        actorRole: "FINANCE",
        resource: "Settlement",
        resourceId: "stl_8821",
        resourceName: "STL-8821",
        ipAddress: "10.10.2.11",
        metadata: {
          amount: 14200000,
          currency: "KES",
          counterparties: 3,
          channel: "RTGS",
          settlementDate: "2026-08-03",
        },
      },
      {
        id: "sa-002",
        timestamp: new Date(now - 45 * min),
        category: AuditCategory.SETTLEMENT,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "SETTLEMENT_CONFIRMED",
        activity:
          "Settlement STL-8818 confirmed by Central Bank — funds cleared",
        userEmail: "SYSTEM",
        resource: "Settlement",
        resourceId: "stl_8818",
        resourceName: "STL-8818",
        ipAddress: "",
        metadata: {
          amount: 8900000,
          currency: "KES",
          confirmedBy: "CBK-Gateway",
          reference: "CBK-2026-08-03-88821",
        },
      },
      {
        id: "sa-003",
        timestamp: new Date(now - 2.2 * hr),
        category: AuditCategory.SETTLEMENT,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.PENDING,
        eventType: "SETTLEMENT_DELAYED",
        activity:
          "Settlement STL-8815 delayed — counterparty bank timeout (retry 1/3)",
        userEmail: "SYSTEM",
        resource: "Settlement",
        resourceId: "stl_8815",
        resourceName: "STL-8815",
        ipAddress: "",
        metadata: {
          amount: 3100000,
          currency: "KES",
          retryCount: 1,
          maxRetries: 3,
          reason: "BANK_TIMEOUT",
        },
      },
      {
        id: "sa-004",
        timestamp: new Date(now - 6 * hr),
        category: AuditCategory.SETTLEMENT,
        severity: AuditSeverity.CRITICAL,
        status: AuditStatus.FAILURE,
        eventType: "SETTLEMENT_REJECTED",
        activity:
          "Settlement STL-8810 rejected — insufficient liquidity in nostro account",
        userEmail: "SYSTEM",
        resource: "Settlement",
        resourceId: "stl_8810",
        resourceName: "STL-8810",
        ipAddress: "",
        metadata: {
          amount: 22000000,
          currency: "KES",
          reason: "INSUFFICIENT_LIQUIDITY",
          escalatedTo: "treasury@emtech.co.ke",
        },
      },
      {
        id: "sa-005",
        timestamp: new Date(now - 1.3 * day),
        category: AuditCategory.SETTLEMENT,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "SETTLEMENT_REVERSED",
        activity:
          "Settlement STL-8800 reversed on instruction — KES 1,500,000 returned",
        userEmail: "peter.mwangi@emtech.co.ke",
        actorRole: "SUPERVISOR",
        resource: "Settlement",
        resourceId: "stl_8800",
        resourceName: "STL-8800",
        ipAddress: "10.10.1.12",
        changes: [{ field: "status", before: "COMPLETED", after: "REVERSED" }],
        metadata: {
          reason: "Duplicate settlement instruction",
          amount: 1500000,
          currency: "KES",
        },
      },
      // SECURITY
      {
        id: "sec-001",
        timestamp: new Date(now - 6 * min),
        category: AuditCategory.SECURITY,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "USER_LOGIN",
        activity: "Successful login — MFA verified via OTP",
        userEmail: "peter.mwangi@emtech.co.ke",
        actorRole: "SUPERVISOR",
        resource: "AuthSession",
        resourceId: "sess_a1b2",
        ipAddress: "10.10.1.12",
        deviceId: "Mozilla/5.0 (Windows NT 10.0) Chrome/126",
        metadata: { mfaUsed: true, method: "OTP", geoLocation: "Nairobi, KE" },
      },
      {
        id: "sec-002",
        timestamp: new Date(now - 30 * min),
        category: AuditCategory.SECURITY,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.FAILURE,
        eventType: "LOGIN_FAILED",
        activity: "Failed login for user — invalid password (attempt 3/5)",
        userEmail: "unknown@external.com",
        resource: "AuthSession",
        resourceId: "sess_fail_441",
        ipAddress: "197.248.11.34",
        metadata: {
          attemptNumber: 3,
          reason: "INVALID_PASSWORD",
          geoLocation: "Mombasa, KE",
        },
      },
      {
        id: "sec-003",
        timestamp: new Date(now - 55 * min),
        category: AuditCategory.SECURITY,
        severity: AuditSeverity.CRITICAL,
        status: AuditStatus.BLOCKED,
        eventType: "SUSPICIOUS_ACCESS",
        activity:
          "Access blocked — impossible travel detected (Nairobi → Dubai, 8 min)",
        userEmail: "james.karanja@emtech.co.ke",
        actorRole: "RECONCILER",
        resource: "AuthSession",
        resourceId: "sess_blocked_77",
        ipAddress: "185.220.101.45",
        deviceId: "curl/7.68.0",
        metadata: {
          reason: "IMPOSSIBLE_TRAVEL",
          previousLocation: "Nairobi, KE",
          attemptLocation: "Dubai, UAE",
          minutesBetween: 8,
          actionTaken: "Blocked + account locked + owner alerted",
        },
      },
      {
        id: "sec-004",
        timestamp: new Date(now - 2 * hr),
        category: AuditCategory.SECURITY,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.SUCCESS,
        eventType: "ROLE_MODIFIED",
        activity:
          'Role "RECONCILER" updated — added permission: settlements.approve',
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "Role",
        resourceId: "role_reconciler",
        resourceName: "RECONCILER",
        ipAddress: "10.10.0.1",
        changes: [
          {
            field: "permissions",
            before: '["reconciliation.*"]',
            after: '["reconciliation.*","settlements.approve"]',
          },
        ],
      },
      {
        id: "sec-005",
        timestamp: new Date(now - 4 * hr),
        category: AuditCategory.SECURITY,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "USER_CREATED",
        activity: 'New user "Grace Njeri" onboarded as Reconciler',
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "User",
        resourceId: "usr_grace_n",
        resourceName: "Grace Njeri",
        ipAddress: "10.10.0.1",
        metadata: {
          assignedRole: "RECONCILER",
          branch: "Nairobi HQ",
          activatedMfa: true,
        },
      },
      {
        id: "sec-006",
        timestamp: new Date(now - 1.5 * day),
        category: AuditCategory.SECURITY,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.SUCCESS,
        eventType: "API_KEY_ISSUED",
        activity:
          'API key issued for integration "CoreBanking Sync" — 90 day expiry',
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "APIKey",
        resourceId: "key_cbs_sync",
        resourceName: "CoreBanking Sync",
        ipAddress: "10.10.0.1",
        metadata: {
          scopes: ["reconciliation:read", "settlements:read"],
          expiresIn: "90d",
        },
      },
      // REPORTING
      {
        id: "rep-001",
        timestamp: new Date(now - 22 * min),
        category: AuditCategory.REPORTING,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "REPORT_GENERATED",
        activity:
          "Daily reconciliation summary report generated for 2026-08-02",
        userEmail: "finance@emtech.co.ke",
        actorRole: "FINANCE",
        resource: "Report",
        resourceId: "rpt_daily_20260802",
        resourceName: "Daily Recon Summary",
        ipAddress: "10.10.2.11",
        metadata: {
          period: "2026-08-02",
          format: "PDF + CSV",
          totalPages: 12,
          generatedFor: "Management",
        },
      },
      {
        id: "rep-002",
        timestamp: new Date(now - 1.8 * hr),
        category: AuditCategory.REPORTING,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.SUCCESS,
        eventType: "REPORT_EXPORTED",
        activity:
          "Reconciliation exception report exported — 47 unresolved items",
        userEmail: "peter.mwangi@emtech.co.ke",
        actorRole: "SUPERVISOR",
        resource: "Report",
        resourceId: "rpt_exceptions_88",
        resourceName: "Exception Report",
        ipAddress: "10.10.1.12",
        metadata: { exceptionCount: 47, format: "XLSX", period: "2026-07-W4" },
      },
      {
        id: "rep-003",
        timestamp: new Date(now - 3.5 * hr),
        category: AuditCategory.REPORTING,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "REPORT_SCHEDULED",
        activity:
          "Monthly settlement report scheduled — auto-delivery to CFO at 06:00",
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "ReportSchedule",
        resourceId: "sched_monthly_stl",
        resourceName: "Monthly Settlement",
        ipAddress: "10.10.0.1",
        metadata: {
          schedule: "MONTHLY",
          deliveryTime: "06:00",
          recipients: ["cfo@emtech.co.ke"],
          format: "PDF",
        },
      },
      {
        id: "rep-004",
        timestamp: new Date(now - 2 * day),
        category: AuditCategory.REPORTING,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "REPORT_DELETED",
        activity:
          "Archived report RPT-2026-06-FINAL deleted after retention period",
        userEmail: "SYSTEM",
        resource: "Report",
        resourceId: "rpt_2026_06_final",
        resourceName: "June 2026 Final",
        ipAddress: "",
        metadata: { retentionPolicy: "60 days", deletedAt: "2026-08-01" },
      },
      // CONFIGURATION
      {
        id: "cfg-001",
        timestamp: new Date(now - 14 * min),
        category: AuditCategory.CONFIGURATION,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.SUCCESS,
        eventType: "MATCHING_RULE_UPDATED",
        activity:
          'Matching rule "M-Pesa Float Reconciliation" updated — tolerance threshold changed from 0.5% to 1%',
        userEmail: "peter.mwangi@emtech.co.ke",
        actorRole: "SUPERVISOR",
        resource: "MatchingConfig",
        resourceId: "mc_mpesa_float",
        resourceName: "M-Pesa Float Reconciliation",
        ipAddress: "10.10.1.12",
        changes: [
          { field: "toleranceThreshold", before: "0.5%", after: "1.0%" },
        ],
        metadata: {
          channel: "M-Pesa",
          effectiveFrom: "2026-08-03",
          approvedBy: "admin@emtech.co.ke",
        },
      },
      {
        id: "cfg-002",
        timestamp: new Date(now - 52 * min),
        category: AuditCategory.CONFIGURATION,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "GFR_CONFIG_CREATED",
        activity:
          'New Global File Reader config created for "CBK Daily Settlement File" — CSV format, SFTP source',
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "GlobalFileReader",
        resourceId: "gfr_cbk_daily",
        resourceName: "CBK Daily Settlement File",
        ipAddress: "10.10.0.1",
        metadata: {
          format: "CSV",
          source: "SFTP",
          delimiter: ",",
          frequency: "DAILY",
          createdBy: "admin@emtech.co.ke",
        },
      },
      {
        id: "cfg-003",
        timestamp: new Date(now - 2.8 * hr),
        category: AuditCategory.CONFIGURATION,
        severity: AuditSeverity.INFO,
        status: AuditStatus.SUCCESS,
        eventType: "RECON_STATUS_ADDED",
        activity:
          'New reconciliation status "ESCALATED" added to system status classifications',
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "ReconStatus",
        resourceId: "rs_escalated",
        resourceName: "ESCALATED",
        ipAddress: "10.10.0.1",
        metadata: {
          color: "#FF6B00",
          description: "Items escalated to management for review",
          isTerminal: false,
        },
      },
      {
        id: "cfg-004",
        timestamp: new Date(now - 5.5 * hr),
        category: AuditCategory.CONFIGURATION,
        severity: AuditSeverity.CRITICAL,
        status: AuditStatus.FAILURE,
        eventType: "MODULE_TYPE_DELETE_BLOCKED",
        activity:
          'Attempt to delete module type "CARD_SETTLEMENT" blocked — 142 active reconciliations depend on it',
        userEmail: "sarah.omondi@emtech.co.ke",
        actorRole: "RECONCILER",
        resource: "ModuleType",
        resourceId: "mt_card_settlement",
        resourceName: "CARD_SETTLEMENT",
        ipAddress: "10.10.1.45",
        metadata: {
          reason: "HAS_ACTIVE_DEPENDENCIES",
          dependentRecons: 142,
          action: "DELETE_BLOCKED",
        },
      },
      {
        id: "cfg-005",
        timestamp: new Date(now - 1.2 * day),
        category: AuditCategory.CONFIGURATION,
        severity: AuditSeverity.WARNING,
        status: AuditStatus.SUCCESS,
        eventType: "BRANCH_CONFIG_UPDATED",
        activity:
          'Branch "Mombasa Branch" recon settings updated — auto-approve threshold raised to KES 500,000',
        userEmail: "admin@emtech.co.ke",
        actorRole: "ADMIN",
        resource: "BranchConfig",
        resourceId: "bc_mombasa",
        resourceName: "Mombasa Branch",
        ipAddress: "10.10.0.1",
        changes: [
          {
            field: "autoApproveThreshold",
            before: "KES 100,000",
            after: "KES 500,000",
          },
        ],
        metadata: {
          effectiveFrom: "2026-08-04",
          authorisedBy: "peter.mwangi@emtech.co.ke",
        },
      },
    ];
    return logs.sort((a, b) => {
      const ta =
        a.timestamp instanceof Date ? a.timestamp : new Date(a.timestamp);
      const tb =
        b.timestamp instanceof Date ? b.timestamp : new Date(b.timestamp);
      return tb.getTime() - ta.getTime();
    });
  }
}
