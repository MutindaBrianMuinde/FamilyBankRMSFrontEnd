import { Component, OnInit, OnDestroy } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService, SourceLocationSearchResult } from "../../../glconfigs/services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { MoverService } from "../mover.service";
import { Subject, Observable } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { ViewsourcesComponent } from "../viewsources/viewsources.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import {
  SchedulerConfigDialogComponent,
  SchedulerConfigDialogData,
} from "../scheduler-config-dialog/scheduler-config-dialog.component";

interface FileSource {
  id?: number;
  sourceType: "EMAIL" | "SFTP" | "API" | "DATABASE";
  localPath?: string;
  remotePath?: string;
  hostname?: string;
  port?: number;
  username: string;
  password?: string;
  apiKey?: string;
  query?: string;
  status: boolean;
  reconFileConfigId: number;
  reconFileConfig?: {
    id: number;
    fileName: string;
    hasDateFormat: boolean;
  };
  databaseType?: string;
  dateOffsetDays?: number;
  databaseName?: string;
  collectionName?: string;
  authDatabase?: string;
  clientId?: string;
  clientSecret?: string;
  jobId?: string;
  emailAccountType?: string;
}

@Component({
  selector: "app-maintain-src-location",
  templateUrl: "./maintain-src-location.component.html",
  styleUrls: ["./maintain-src-location.component.scss"],
  standalone: false,
})
export class MaintainSrcLocationComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  columns = [
    {
      label: "#",
      field: "index",
      width: "5ch"
    },
    {
      label: "Source Type",
      field: "sourceType",
      width: "20ch"
    },
    {
      label: "Hostname",
      field: "hostname",
      fallback: "N/A",
      width: "30ch"
    },
    {
      label: "Port",
      field: "port",
      fallback: "N/A",
      width: "5ch"
    },
    {
      label: "File Name",
      field: "reconFileConfigName",
      width: "30ch",
      soratble: false
    },
    {
      label: "GL Name",
      field: "glName",
      width: "20ch",
      sortable: false
    },
    {
      label: "Date Intervals",
      field: "dateOffsetDays",
      width: "20ch",
    },
    {
      label: "Status",
      field: "status",
      type: "badge",
      width: "3ch"
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_FILE_SOURCE,
      // onClick: (row: FileSource) => this.viewFileSource(row),
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/src-location/file-sources/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_FILE_SOURCE,
      onClick: (row: FileSource) => this.editFileSource(row),
    },
    {
      label: "Download",
      icon: "drive_file_move",
      permission: this.PermissionsReference.DOWNLOAD_FILE_SOURCE,
      onClick: (row: FileSource) => this.downloadFiles(row),
    },
    {
      label: "Schedule",
      icon: "schedule",
      permission: this.PermissionsReference.VIEW_FILE_SCHEDULER,
      onClick: (row: FileSource) => this.openSchedulerDialog(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_FILE_SOURCE,
      show: (row: FileSource) => row.status === true,
      onClick: (row: FileSource) => this.deactivateFileSource(row),
    },
  ];

  fileSources: FileSource[] = [];
  filteredFileSources: FileSource[] = [];
  isLoading = true;
  isDownloading = false;
  totalDataCount = 0;

  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  currentPage = 0;
  pageSize = 10;
  sortBy = "id";
  sortDirection = "desc";


  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private snackbar: NotificationToastService,
    private moverService: MoverService
  ) { }

  ngOnInit(): void {
    this.loadFileSources();
    this.onSearch();
  }


  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.searchSubject.complete();
  }


  loadFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSources(this.currentPage, this.pageSize, this.sortBy, this.sortDirection).subscribe({
      next: (res: any) => {
        const rawData = res.result?.data || res.result?.content || [];
        this.totalDataCount = res.result?.totalElements ?? res.result?.totalItems ?? rawData.length;

        this.fileSources = rawData.map((item: any) => ({
          ...item,
          reconFileConfig: item.reconFileConfig,
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
          reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
          sourceType: item.sourceType ?? "N/A",
          glName: item?.reconFileConfig?.glMaintenance?.glName,
          status:
            item.status === true || item.status === false ? item.status : false,
        }));

        this.filteredFileSources = [...this.fileSources];
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to load file sources"
        );
      },
    });
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadFileSources();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }): void {
    this.sortBy = event.field || 'id';
    this.sortDirection = event.direction || 'desc';
    this.currentPage = 0;
    this.loadFileSources();
  }

  refresh(): void {
    this.loadFileSources();
  }

  onHeaderButton(id: string): void {
    switch (id) {
      case "create":
        this.addFileSource();
        break;
      case "refresh":
        this.refresh();
        break;
      default:
        console.warn("Unhandled header button:", id);
    }
  }

  onSearch(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.currentPage = 0;

        if (!term?.trim()) {
          return new Observable(observer => {
            this.loadFileSources();
            observer.complete();
          });
        }

        return this.configService.searchAllFileSources({
          searchValue: term.trim(),
          page: this.currentPage,
          size: this.pageSize,
          sortBy: this.sortBy,
          direction: this.sortDirection
        });
      })
    ).subscribe({
      next: (result: SourceLocationSearchResult) => {
        if (!result) return;
        this.fileSources = result.data.map((item: any) => ({
          ...item,
          reconFileConfigId: item.reconFileConfig?.id ?? 'N/A',
          reconFileConfigName: item.reconFileConfig?.fileName ?? 'N/A',
          sourceType: item.sourceType ?? 'N/A',
          glName: item?.reconFileConfig?.glMaintenance?.glName,
          status: item.status === true || item.status === false ? item.status : false,
        }));
        this.filteredFileSources = [...this.fileSources];
        this.totalDataCount = result.totalItems ?? this.fileSources.length;
        this.isLoading = false;
        this.notificationService.alertSuccess(result.message || 'Search completed');
      },
      error: (err) => {
        this.notificationService.alertError(err.error?.message || 'Search failed');
        this.isLoading = false;
      }
    });
  }

  addFileSource(): void {
    this.router
      .navigate(["/admin/configurations/src-location/file-sources/add"])
      .then(() => { });
  }

  viewFileSource(row: any) {
    this.dialog.open(ViewsourcesComponent, {
      width: '30%',
      height: '100vh',
      position: { top: '0', right: '0' },
      data: { id: row.id },
      panelClass: 'right-side-dialog'
    });
  }

  editFileSource(data: FileSource): void {
    console.log("Editing file source:", data);
    this.router.navigate(["/admin/configurations/src-location/file-sources/add", data.id,], {
      state: {
        function_type: "EDIT",
        data: data,
      },
    });
  }

  downloadFiles(row: FileSource): void {
    this.isDownloading = true;

    this.moverService.openMoveFilesDialog(
      row.sourceType,
      () => {
        this.isDownloading = false;
        this.refresh();
      },
      row.id,
      row.jobId,
      row.username,
      row.reconFileConfig?.hasDateFormat
    );
  }

  deactivateFileSource(row: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete File Configuration",
        message: `
    Are you sure you want to delete
    "<strong>${row.sourceType}</strong> - <strong>${row.reconFileConfigName}</strong>"?
    This will delete this source location configuration from the system. Please ensure you
    no longer need this configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.configService.deleteFileSource(row.id).subscribe({
          next: () => {
            this.snackbar.alertSuccess(`Recon file "${row.reconFileConfigName}" deleted successfully!`);
            this.refresh();
          },
          error: (err) => {
            console.error('Delete failed:', err);
            this.snackbar.alertError(`Failed to delete module type: ${err.message}`);
          }
        });
      }
    });
  }

  openSchedulerDialog(row: FileSource): void {
    const dialogData: SchedulerConfigDialogData = {
      sourceLocationId: row.id!,
      sourceType: row.sourceType,
      reconFileConfigName: (row as any).reconFileConfigName,
    };

    this.dialog.open(SchedulerConfigDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: false,
      panelClass: 'scheduler-config-dialog-panel',
      data: dialogData,
    });
    // No afterClosed navigation needed — user stays on the list page.
  }

  activateFileSource(data: FileSource): void {
    if (
      !confirm(
        `Activate File Source "${data.sourceType}" for Config ID ${data.reconFileConfigId}?`
      )
    ) {
      return;
    }

    this.configService.activateFileSource(data.id).subscribe({
      next: () => {
        this.notificationService.alertSuccess(
          "File Source activated successfully"
        );
        this.refresh();
      },
      error: (err) => {
        const msg = err.error?.message || "Failed to activate File Source";
        this.notificationService.alertError(msg);
      },
    });
  }

  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  getSourceTypeBadge(sourceType: string): string {
    const badgeMap: Record<string, string> = {
      EMAIL: "badge-info",
      SFTP: "badge-primary",
      API: "badge-warning",
      DATABASE: "badge-success",
    };

    return badgeMap[sourceType] || "badge-secondary";
  }
}