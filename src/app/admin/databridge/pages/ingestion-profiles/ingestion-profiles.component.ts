import { Component, OnInit, OnDestroy, HostListener } from "@angular/core";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  IngestionProfile,
  ProfileType,
  StubType,
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

@Component({
  standalone: false,
  selector: "app-ingestion-profiles",
  templateUrl: "./ingestion-profiles.component.html",
  styleUrls: ["./ingestion-profiles.component.scss"],
})
export class IngestionProfilesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  profiles: any[] = [];
  filteredProfiles: any[] = [];
  pagedProfiles: any[] = [];

  searchTerm = "";
  activeFilter: ProfileType | "ALL" = "ALL";

  pageIndex = 0;
  readonly pageSize = 5;

  readonly typeFilterOptions: {
    value: ProfileType | "ALL";
    label: string;
    icon: string;
  }[] = [
    { value: "ALL", label: "All Types", icon: "apps" },
    { value: "SQL_QUERY", label: "SQL Query", icon: "terminal" },
    { value: "FILE_PULL", label: "File Pull", icon: "folder_open" },
    { value: "API_CALL", label: "API Call", icon: "api" },
    { value: "EMAIL_PULL", label: "Email Pull", icon: "mail_outline" },
  ];

  readonly addProfileOptions: { value: string; label: string; icon: string }[] =
    [
      { value: "sql-query", label: "SQL Query", icon: "code" },
      { value: "file-transfer", label: "File Transfer", icon: "folder_open" },
      { value: "api-call", label: "API Call", icon: "api" },
      { value: "email-pull", label: "Email Pull", icon: "mail_outline" },
    ];

  constructor(
    private svc: DatabridgeService,
    private router: Router,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.load();
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  @HostListener("document:click")
  closeAllMenus(): void {
    this.pagedProfiles.forEach((p) => (p.showMoreActions = false));
  }

  load(): void {
    this.isLoading = true;
    this.svc
      .getProfiles()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (p) => {
          this.profiles = p.map((x: any) => ({ ...x, showMoreActions: false }));
          this.applyFilter();
          this.isLoading = false;
        },
        error: () => {
          this.toast.alertError("Failed to load ingestion profiles");
          this.isLoading = false;
        },
      });
  }

  applyFilter(): void {
    let result = [...this.profiles];
    if (this.activeFilter !== "ALL") {
      result = result.filter((p) => p.profileType === this.activeFilter);
    }
    if (this.searchTerm.trim()) {
      const t = this.searchTerm.toLowerCase();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(t) ||
          p.stubName.toLowerCase().includes(t) ||
          (p.description ?? "").toLowerCase().includes(t),
      );
    }
    this.filteredProfiles = result;
    this.pageIndex = 0;
    this.updatePage();
  }

  updatePage(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedProfiles = this.filteredProfiles.slice(
      start,
      start + this.pageSize,
    );
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredProfiles.length / this.pageSize));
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

  setFilter(f: ProfileType | "ALL"): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  openNewWithType(profileType: string): void {
    this.router.navigate([
      "/admin/databridge/ingestion-profiles/new",
      profileType,
    ]);
  }

  openNew(): void {
    // Default to SQL query if called directly
    this.router.navigate([
      "/admin/databridge/ingestion-profiles/new/sql-query",
    ]);
  }

  openEdit(p: any): void {
    this.router.navigate([
      "/admin/databridge/ingestion-profiles",
      p.id,
      "edit",
    ]);
  }

  onDelete(p: any): void {
    if (!confirm(`Delete profile "${p.name}"?`)) return;
    this.svc
      .deleteProfile(p.id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.toast.alertSuccess("Profile deleted");
          this.load();
        },
        error: () => this.toast.alertError("Failed to delete profile"),
      });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  getProfileTypeLabel(t: string): string {
    return (
      (
        {
          SQL_QUERY: "SQL Query",
          FILE_PULL: "File Pull",
          API_CALL: "API Call",
          EMAIL_PULL: "Email Pull",
        } as any
      )[t] ?? t
    );
  }

  getProfileTypeIcon(t: string): string {
    return (
      (
        {
          SQL_QUERY: "terminal",
          FILE_PULL: "folder_open",
          API_CALL: "api",
          EMAIL_PULL: "mail_outline",
        } as any
      )[t] ?? "cloud_download"
    );
  }

  getProfileTypeColor(t: string): string {
    return (
      (
        {
          SQL_QUERY: "#4f46e5",
          FILE_PULL: "#0ea5e9",
          API_CALL: "#10b981",
          EMAIL_PULL: "#a855f7",
        } as any
      )[t] ?? "#6b7280"
    );
  }

  getStubIcon(t: string): string {
    return (
      (
        {
          DATABASE: "storage",
          SFTP: "folder_open",
          EMAIL: "mail_outline",
          API: "api",
        } as any
      )[t] ?? "device_hub"
    );
  }

  getStubColor(t: string): string {
    return (
      (
        {
          DATABASE: "#2A5CAA",
          SFTP: "#00A5E4",
          EMAIL: "#6C48C0",
          API: "#0F9B6E",
        } as any
      )[t] ?? "#888"
    );
  }

  getStatusClass(s: string): string {
    return (
      (
        {
          SUCCESS: "text-[#2A5CAA] bg-[#2A5CAA]/10",
          FAILED: "text-red-500 bg-red-50",
          RUNNING: "text-white bg-[#2A5CAA]",
        } as any
      )[s] ?? "text-gray-500 bg-gray-100"
    );
  }

  countByType(t: ProfileType): number {
    return this.profiles.filter((p) => p.profileType === t).length;
  }

  trackById(_: number, p: any): string {
    return p.id;
  }
}
