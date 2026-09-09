import { Component, OnInit, OnDestroy, HostListener } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import { DatabridgeService, GlSourceMapping } from "../../databridge.service";
import { AddGlMappingDialogComponent } from "../../dialogs/add-gl-mapping-dialog/add-gl-mapping-dialog.component";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

@Component({
  standalone: false,
  selector: "app-gl-source-mapping",
  templateUrl: "./gl-source-mapping.component.html",
  styleUrls: ["./gl-source-mapping.component.scss"],
})
export class GlSourceMappingComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  mappings: any[] = [];
  filteredMappings: any[] = [];
  pagedMappings: any[] = [];
  searchTerm = "";

  pageIndex = 0;
  readonly pageSize = 5;

  constructor(
    private svc: DatabridgeService,
    private dialog: MatDialog,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.loadMappings();
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener("document:click")
  closeAllMenus(): void {
    this.pagedMappings.forEach((m) => (m.showMoreActions = false));
  }

  loadMappings(): void {
    this.isLoading = true;
    this.svc
      .getMappings()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (m) => {
          this.mappings = m.map((x: any) => ({ ...x, showMoreActions: false }));
          this.applyFilter();
          this.isLoading = false;
        },
        error: () => {
          this.toast.alertError("Failed to load mappings");
          this.isLoading = false;
        },
      });
  }

  applyFilter(): void {
    if (!this.searchTerm.trim()) {
      this.filteredMappings = [...this.mappings];
    } else {
      const t = this.searchTerm.toLowerCase();
      this.filteredMappings = this.mappings.filter(
        (m) =>
          m.glName.toLowerCase().includes(t) ||
          m.stubName.toLowerCase().includes(t) ||
          (m.profileName ?? "").toLowerCase().includes(t) ||
          (m.fileConfigName ?? "").toLowerCase().includes(t),
      );
    }
    this.pageIndex = 0;
    this.updatePage();
  }

  updatePage(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedMappings = this.filteredMappings.slice(
      start,
      start + this.pageSize,
    );
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredMappings.length / this.pageSize));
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

  openDialog(mapping?: GlSourceMapping): void {
    const ref = this.dialog.open(AddGlMappingDialogComponent, {
      width: "680px",
      maxWidth: "95vw",
      maxHeight: "90vh",
      panelClass: "app-databridge-dialog",
      disableClose: true,
      data: { mapping: mapping ?? null, mode: mapping ? "edit" : "add" },
    });

    ref.afterClosed().subscribe((result: Partial<GlSourceMapping> | null) => {
      if (!result) return;
      this.svc
        .createMapping(result)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: () => {
            this.toast.alertSuccess("Mapping created");
            this.loadMappings();
          },
          error: () => this.toast.alertError("Failed to create mapping"),
        });
    });
  }

  onDelete(mapping: any): void {
    if (!confirm(`Remove mapping for "${mapping.glName}"?`)) return;
    this.svc
      .deleteMapping(mapping.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.alertSuccess("Mapping removed");
          this.loadMappings();
        },
        error: () => this.toast.alertError("Failed to delete mapping"),
      });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  getStubIcon(type: string): string {
    return (
      (
        {
          DATABASE: "storage",
          SFTP: "folder_open",
          EMAIL: "mail_outline",
          API: "api",
        } as any
      )[type] ?? "device_hub"
    );
  }

  getStubColor(type: string): string {
    return (
      (
        {
          DATABASE: "#2A5CAA",
          SFTP: "#00A5E4",
          EMAIL: "#6C48C0",
          API: "#0F9B6E",
        } as any
      )[type] ?? "#888"
    );
  }

  getProfileIcon(type?: string): string {
    return (
      (
        {
          SQL_QUERY: "terminal",
          FILE_PULL: "folder_open",
          API_CALL: "api",
          EMAIL_PULL: "mail_outline",
        } as any
      )[type ?? ""] ?? "cloud_download"
    );
  }

  getProfileLabel(type?: string): string {
    return (
      (
        {
          SQL_QUERY: "SQL Query",
          FILE_PULL: "File Pull",
          API_CALL: "API Call",
          EMAIL_PULL: "Email Pull",
        } as any
      )[type ?? ""] ?? "—"
    );
  }

  getProfileColor(type?: string): string {
    return (
      (
        {
          SQL_QUERY: "text-indigo-600",
          FILE_PULL: "text-blue-600",
          API_CALL: "text-emerald-600",
          EMAIL_PULL: "text-purple-600",
        } as any
      )[type ?? ""] ?? "text-gray-500"
    );
  }

  trackById(_: number, m: any): string {
    return m.id;
  }

  countByStatus(status: string): number {
    return this.mappings.filter((m) => m.status === status).length;
  }
}
