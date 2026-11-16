import { Component, OnDestroy, OnInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { Subject, of, takeUntil } from "rxjs";
import { catchError, debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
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
export class MaintainGfrConfigurationComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();
  // Single trigger for refetching with whatever page/size/search is set.
  private reload$ = new Subject<void>();

  reconConfigs: any[] = [];
  isLoading = false;

  // Server-side pagination & search state
  totalDataCount = 0;
  page = 0;
  size = 10;
  currentSearchTerm = '';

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
  ) {}

  ngOnInit(): void {
    // One pipeline does every fetch: it reads the current page/size/search
    // state, and switchMap cancels any in-flight request so a slower earlier
    // response can't overwrite a newer one.
    this.reload$
      .pipe(
        switchMap(() => {
          this.isLoading = true;
          return this.gfrService
            .fetchAllFileConfigurations(this.page, this.size, this.currentSearchTerm)
            .pipe(
              catchError((err) => {
                this.handleConfigurationsError(err);
                return of(null);
              }),
            );
        }),
        takeUntil(this.destroy$),
      )
      .subscribe((res: any) => {
        if (res) this.handleConfigurationsResponse(res);
      });

    // Debounced live search just updates state, resets to page 1, then reloads.
    this.searchSubject
      .pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe((term) => {
        this.currentSearchTerm = term?.trim() ?? '';
        this.page = 0;
        this.reload$.next();
      });

    this.reload$.next();
  }

  // The single entry point for (re)fetching with the current parameters.
  loadConfigurations(): void {
    this.reload$.next();
  }

  // Invoked by the dynamic table's (search) output.
  onSearch(searchTerm: string): void {
    this.searchSubject.next(searchTerm ?? '');
  }

  private handleConfigurationsResponse(res: any): void {
    this.page = res?.currentPage ?? this.page;
    this.reconConfigs = (res?.data || []).map((item: any, index: number) => ({
      ...item,
      index: this.page * this.size + index + 1,
      fileConfigDisplay: item.fileName
        ? `${item.fileName}${item.fileExtension || ''} (${item.fileType || ''} - ${item.sourceType || ''})`
        : '-',
    }));
    this.totalDataCount = res?.totalElements ?? this.reconConfigs.length;
    this.isLoading = false;
  }

  private handleConfigurationsError(err: any): void {
    this.isLoading = false;
    this.snackbar.alertError(err?.message || "Failed to load configurations");
  }

  refresh(): void {
    this.loadConfigurations();
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    this.loadConfigurations();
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
      width: "600px",
      data: {
        title: "Delete GFR Configuration",
        message: `Are you sure you want to delete the GFR configuration "${label}"? This will permanently remove the configuration and all its recon-type, file-type, column, line-filter, transaction-type, reference-pipeline and balance settings. This action cannot be undone.`,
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
    this.searchSubject.complete();
    this.reload$.complete();
  }
}
