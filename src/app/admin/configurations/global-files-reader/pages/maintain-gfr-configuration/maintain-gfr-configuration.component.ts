import { Component, OnInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { PageEvent } from "@angular/material/paginator";
import { Router } from "@angular/router";
import { Subject, takeUntil } from "rxjs";
import { GfrService } from "../../gfr.service";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

@Component({
  selector: "app-maintain-gfr-configuration",
  templateUrl: "./maintain-gfr-configuration.component.html",
  styleUrls: ["./maintain-gfr-configuration.component.scss"],
  standalone: false,
})
export class MaintainGfrConfigurationComponent implements OnInit {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  reconConfigs: any[] = [];
  isLoading = false;

  // Pagination
  totalRows = 0;
  pageSize = 1000;
  currentPage = 0;
  pageSizeOptions = [10, 25, 50, 75];

  // 🔹 TABLE COLUMNS
  columns = [
    { label: "#", field: "index" },
    { label: "GL Maintenance", field: "glConfig", width: "20ch" },
    { label: "File Config", field: "fileConfigDisplay", width: "30ch" },
    { label: "Mgt Type", field: "mgtType" },
    { label: "Total Columns", field: "totalColumns" },
    {
      label: "Amount Format",
      field: "amountFormat",
      width: "15ch",
    },
  ];

  // 🔹 ROW ACTIONS
  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.permissionsReference.VIEW_GLOBAL_FILE_READER,
      onClick: (row: any) => this.viewFileConfig(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_GLOBAL_FILE_READER,
      onClick: (row: any) => this.editFileConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.permissionsReference.DELETE_GLOBAL_FILE_READER,
      onClick: (row: any) => this.confirmDelete(row),
    },
  ];

  // 🔹 HEADER BUTTONS
  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
    // { id: 'refresh', label: 'Refresh', icon: 'refresh', variant: 'danger' },
  ];

  constructor(
    private gfrService: GfrService,
    private router: Router,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
  ) { }

  ngOnInit(): void {
    this.loadConfigurations();
  }

  loadConfigurations(): void {
    this.isLoading = true;

    this.gfrService
      .fetchAllFileConfigurations(this.currentPage, this.pageSize, null)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.reconConfigs = (res?.data || []).map((item: any) => ({
            ...item,
            fileConfigDisplay: item.fileName
              ? `${item.fileName}${item.fileExtension || ''} (${item.fileType || ''} - ${item.sourceType || ''})`
              : '-',
          }));
          this.totalRows = res?.totalElements || 0;
          this.isLoading = false;
        },
        error: (err) => {
          this.isLoading = false;
          this.snackbar.alertError(
            err.message || "Failed to load configurations",
          );
        },
      });
  }

  refresh(): void {
    this.loadConfigurations();
  }

  pageChanged(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadConfigurations();
  }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    this.reconConfigs = this.reconConfigs.filter((item) =>
      JSON.stringify(item).toLowerCase().includes(value),
    );
  }

  // 🔹 HEADER BUTTON HANDLER
  onHeaderButton(id: string): void {
    switch (id) {
      case "create":
        this.addFileConfig();
        break;
      case "refresh":
        this.refresh();
        break;
      default:
        console.warn("Unhandled header action:", id);
    }
  }

  addFileConfig(): void {
    this.router.navigate(["/admin/configurations/global-files-reader"], {
      queryParams: { action: "add" },
    });
  }

  editFileConfig(row: any): void {
    this.router.navigate(["/admin/configurations/global-files-reader"], {
      queryParams: { action: "edit", id: row.gpcId },
    });
  }

  viewFileConfig(row: any): void {
    this.router.navigate(
      ["/admin/configurations/global-files-reader/view-details", row.gpcId],
      {
        state: { gfr: row },
      },
    );
  }

  confirmDelete(row: any): void {
    const label = row?.configName || row?.glConfig || `#${row?.gpcId}`;
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: {
        title: "Delete GFR Configuration",
        message: `Are you sure you want to delete the GFR configuration "<strong>${label}</strong>"? This will permanently remove the configuration and all its recon-type, file-type, column, line-filter, transaction-type, reference-pipeline and balance settings. Please ensure you
    no longer need this status configuration before proceeding.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result) {
        return;
      }
      this.gfrService.deleteConfiguration(row.gpcId).subscribe({
        next: () => {
          this.snackbar.alertSuccess(
            `GFR configuration "${label}" deleted successfully!`,
          );
          this.refresh();
        },
        error: (err) => {
          this.snackbar.alertError(
            err?.error?.message ||
            err?.message ||
            "Failed to delete GFR configuration",
          );
        },
      });
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
