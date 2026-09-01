import { Component, OnInit, OnDestroy, HostListener } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  DataStub,
  StubType,
} from "../../databridge.service";
import { DbStubDialogComponent } from "../../dialogs/db-stub-dialog/db-stub-dialog.component";
import { SftpStubDialogComponent } from "../../dialogs/sftp-stub-dialog/sftp-stub-dialog.component";
import { EmailStubDialogComponent } from "../../dialogs/email-stub-dialog/email-stub-dialog.component";
import { ApiStubDialogComponent } from "../../dialogs/api-stub-dialog/api-stub-dialog.component";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

interface StubCard {
  type: StubType;
  label: string;
  icon: string;
  description: string;
  shortDesc: string;
  tags: string[];
  color: string;
  bgColor: string;
  borderColor: string;
}

@Component({
  standalone: false,
  selector: "app-data-sources",
  templateUrl: "./data-sources.component.html",
  styleUrls: ["./data-sources.component.scss"],
})
export class DataSourcesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  searchTerm = "";
  selectedTypeFilter: StubType | "ALL" = "ALL";

  stubs: DataStub[] = [];
  filteredStubs: DataStub[] = [];
  pagedStubs: DataStub[] = [];

  pageIndex = 0;
  readonly pageSize = 10;

  isDraggingOver = false;
  draggedStubType: StubType | null = null;

  /** Palette of connector types available for drag-and-drop */
  stubCards: StubCard[] = [
    {
      type: "DATABASE",
      label: "Database stub",
      icon: "dns",
      tags: ["MySQL", "Postgres", "Oracle", "+2"],
      shortDesc: "MySQL -- PG -- Oracle -- MSSQL",
      description:
        "Connect directly to a source database and run a parameterised query. MySQL, PostgreSQL, Oracle, MSSQL or MongoDB.",
      color: "#2A5CAA",
      bgColor: "#EEF3FB",
      borderColor: "#2A5CAA",
    },
    {
      type: "SFTP",
      label: "SFTP stub",
      icon: "folder",
      tags: ["SFTP", "FTP"],
      shortDesc: "SFTP -- FTP file pull",
      description:
        "Pull files from an SFTP or FTP server with optional checksum validation at source and destination.",
      color: "#00A5E4",
      bgColor: "#E6F6FD",
      borderColor: "#00A5E4",
    },
    {
      type: "EMAIL",
      label: "Email stub",
      icon: "mail",
      tags: ["IMAP", "POP3", "Exchange"],
      shortDesc: "IMAP -- POP3 -- Exchange",
      description:
        "Connect to a mailbox and pull attachment files matching a subject or sender filter.",
      color: "#6C48C0",
      bgColor: "#F2EEF9",
      borderColor: "#6C48C0",
    },
    {
      type: "API",
      label: "API stub",
      icon: "settings_ethernet",
      tags: ["REST", "SOAP"],
      shortDesc: "REST -- SOAP endpoints",
      description:
        "Call a REST or SOAP endpoint with configurable auth, pagination, and response mapping.",
      color: "#0F9B6E",
      bgColor: "#E8F7F3",
      borderColor: "#0F9B6E",
    },
  ];

  typeFilterOptions = [
    { value: "ALL", label: "All Types" },
    { value: "DATABASE", label: "Database" },
    { value: "SFTP", label: "SFTP" },
    { value: "EMAIL", label: "Email" },
    { value: "API", label: "API" },
  ];

  constructor(
    private svc: DatabridgeService,
    private dialog: MatDialog,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.loadStubs();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadStubs(): void {
    this.isLoading = true;
    this.svc
      .getStubs()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (stubs) => {
          this.stubs = stubs;
          this.applyFilters();
          this.isLoading = false;
        },
        error: () => {
          this.toast.alertError("Failed to load data sources");
          this.isLoading = false;
        },
      });
  }

  applyFilters(): void {
    let result = [...this.stubs];
    if (this.selectedTypeFilter !== "ALL") {
      result = result.filter((s) => s.stubType === this.selectedTypeFilter);
    }
    if (this.searchTerm.trim()) {
      const term = this.searchTerm.trim().toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(term) ||
          // glName removed from stub
          (s.description ?? "").toLowerCase().includes(term),
      );
    }
    this.filteredStubs = result;
    this.pageIndex = 0;
    this.updatePage();
  }

  updatePage(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedStubs = this.filteredStubs.slice(start, start + this.pageSize);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredStubs.length / this.pageSize));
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

  onSearch(term: string): void {
    this.searchTerm = term;
    this.applyFilters();
  }

  onTypeFilter(type: StubType | "ALL"): void {
    this.selectedTypeFilter = type;
    this.applyFilters();
  }

  // ── Drag & Drop ──────────────────────────────────────────────────────────

  onDragStart(event: DragEvent, stubType: StubType): void {
    this.draggedStubType = stubType;
    event.dataTransfer?.setData("stubType", stubType);
    event.dataTransfer!.effectAllowed = "copy";
  }

  onDragEnd(): void {
    this.draggedStubType = null;
  }

  onDropZoneDragOver(event: DragEvent): void {
    event.preventDefault();
    event.dataTransfer!.dropEffect = "copy";
    this.isDraggingOver = true;
  }

  onDropZoneDragLeave(): void {
    this.isDraggingOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDraggingOver = false;
    const stubType = (event.dataTransfer?.getData("stubType") ??
      this.draggedStubType) as StubType;
    if (stubType) {
      this.openStubDialog(stubType);
    }
    this.draggedStubType = null;
  }

  // ── Click to add (fallback to drag) ─────────────────────────────────────

  onStubCardClick(card: StubCard): void {
    this.openStubDialog(card.type);
  }

  openStubDialog(stubType: StubType, existingStub?: DataStub): void {
    const dialogMap: Record<StubType, any> = {
      DATABASE: DbStubDialogComponent,
      SFTP: SftpStubDialogComponent,
      EMAIL: EmailStubDialogComponent,
      API: ApiStubDialogComponent,
    };
    const component = dialogMap[stubType];
    if (!component) return;

    const dialogRef = this.dialog.open(component, {
      width: "760px",
      maxWidth: "95vw",
      maxHeight: "92vh",
      panelClass: "app-databridge-dialog",
      disableClose: true,
      data: { stub: existingStub ?? null, mode: existingStub ? "edit" : "add" },
    });

    dialogRef.afterClosed().subscribe((result: DataStub | null) => {
      if (!result) return;
      if (existingStub) {
        this.svc
          .updateStub(existingStub.id, result)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.toast.alertSuccess("Data source updated");
              this.loadStubs();
            },
            error: () => this.toast.alertError("Failed to update data source"),
          });
      } else {
        this.svc
          .createStub(result)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.toast.alertSuccess("Data source created");
              this.loadStubs();
            },
            error: () => this.toast.alertError("Failed to create data source"),
          });
      }
    });
  }

  onEdit(stub: DataStub): void {
    this.openStubDialog(stub.stubType, stub);
  }

  onDelete(stub: DataStub): void {
    if (!confirm(`Delete "${stub.name}"? This cannot be undone.`)) return;
    this.svc
      .deleteStub(stub.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.alertSuccess("Data source deleted");
          this.loadStubs();
        },
        error: () => this.toast.alertError("Failed to delete data source"),
      });
  }

  onToggleStatus(stub: DataStub): void {
    const newStatus: any = stub.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
    this.svc
      .updateStub(stub.id, { status: newStatus } as any)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.alertSuccess(
            `Connector ${newStatus === "ACTIVE" ? "activated" : "deactivated"}`,
          );
          this.loadStubs();
        },
        error: () => this.toast.alertError("Failed to update status"),
      });
  }

  @HostListener("document:click")
  closeAllMenus(): void {
    this.pagedStubs.forEach((s: any) => (s.showMoreActions = false));
  }

  onTestConnection(stub: DataStub): void {
    this.toast.alertInfo("Testing connection...");
    this.svc
      .testConnection(stub.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          if (res.success) {
            this.toast.alertSuccess(`Connected in ${res.durationMs}ms`);
          } else {
            this.toast.alertError(res.message);
          }
        },
        error: () => this.toast.alertError("Connection test failed"),
      });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  getStubCard(type: StubType): StubCard {
    return this.stubCards.find((c) => c.type === type) ?? this.stubCards[0];
  }

  getStatusBadgeClass(status: string): string {
    const s = String(status).toLowerCase();
    if (s === "active") return "text-[#2A5CAA] bg-[#2A5CAA]/10";
    if (s === "inactive") return "text-white bg-[#2A5CAA]";
    if (s === "draft") return "text-red-400 bg-[#2A5CAA]/10";
    return "text-gray-600 bg-gray-200";
  }

  getStubAuth(stub: DataStub): { icon: string; type: string; sub: string } | null {
    const s = stub as any;
    switch (stub.stubType) {
      case 'DATABASE':
        return { icon: 'vpn_key', type: 'Basic', sub: 'Username & password' };
      case 'SFTP':
        if (s.authMode === 'PRIVATE_KEY')
          return { icon: 'badge', type: 'Private key', sub: 'SSH key + passphrase' };
        return { icon: 'vpn_key', type: 'Basic', sub: 'Username & password' };
      case 'EMAIL':
        if (s.authMode === 'APP_PASSWORD')
          return { icon: 'lock_outline', type: 'App password', sub: 'IMAP + app password' };
        if (s.authMode === 'OAUTH2_MICROSOFT' || s.authMode === 'OAUTH2_GMAIL' || s.authMode === 'OAUTH2_GMAIL_SA')
          return { icon: 'refresh', type: 'OAuth2', sub: 'Client credentials' };
        return { icon: 'vpn_key', type: 'Basic', sub: 'Username & password' };
      case 'API':
        if (!s.authType || s.authType === 'NONE') return null;
        if (s.authType === 'API_KEY')
          return { icon: 'vpn_key', type: 'API key', sub: s.apiKeyLocation === 'QUERY_PARAM' ? 'Query param' : 'Request header' };
        if (s.authType === 'BEARER')
          return { icon: 'https', type: 'Bearer token', sub: 'Static token' };
        if (s.authType === 'OAUTH2')
          return { icon: 'refresh', type: 'OAuth2', sub: 'Client credentials' };
        if (s.authType === 'BASIC')
          return { icon: 'vpn_key', type: 'Basic', sub: 'Username & password' };
        if (s.authType === 'MUTUAL_TLS')
          return { icon: 'shield', type: 'Mutual TLS', sub: 'Client certificate' };
        return { icon: 'vpn_key', type: s.authType, sub: '' };
      default:
        return null;
    }
  }

  getCountByType(type: StubType): number {
    return this.stubs.filter((s) => s.stubType === type).length;
  }

  trackById(_: number, item: DataStub): string {
    return item.id;
  }
}
