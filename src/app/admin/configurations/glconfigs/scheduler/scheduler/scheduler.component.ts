import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, OnDestroy, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { Subject, Observable } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ConfigshandlerService, FileConfigSearchResult } from "../../services/configshandler.service";
import { ViewFileConfigsComponent } from "../../file-configs/view-file-configs/view-file-configs.component";
import { FileSource } from "../add-scheduler/add-scheduler.component";

export interface FileConfiguration {
  id?: number;
  glMaintenanceId: number;
  glName?: string;
  fileType: "CORE" | "THIRD_PARTY";
  fileName: string;
  fileExtension: string;
  fileDateFormat: string;
  status: boolean;
}

@Component({
  selector: 'app-scheduler',
  standalone: false,
  templateUrl: './scheduler.component.html',
  styleUrl: './scheduler.component.sass',
})
export class SchedulerComponent {
  protected readonly PermissionsReference = PermissionsReference;
  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Source Type", field: "scheduleType", width: "15ch" },
    { label: "File Name", field: "fileName", width: "20ch" },
    { label: "Gl Account", field: "glMaintenanceName", width: "25ch" },
    { label: "Input Time", field: "inputTime", width: "7ch" },
    {
      label: "Frequency",
      field: "frequency",
      width: "10ch"
    },
    {
      label: "Status",
      field: "enabled",
      type: "badge",
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_FILE_CONFIGURATION,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/file-scheduler/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_FILE_CONFIGURATION,
      show: (row: any) => row.enabled !== false,
      onClick: (row: FileConfiguration) => this.editFileConfiguration(row),
    },
    {
      label: "Deactivate",
      icon: "delete_outline",
      permission: this.PermissionsReference.DELETE_FILE_CONFIGURATION,
      show: (row: any) => row.enabled !== false,
      onClick: (row: FileConfiguration) => this.deleteFileConfiguration(row),
    },
    {
      label: "Activate",
      icon: "check_circle",
      permission: this.PermissionsReference.DELETE_FILE_CONFIGURATION,
      show: (row: any) => row.enabled === false,
      onClick: (row: FileConfiguration) => this.activateFileConfiguration(row),
    },
  ];

  dataSource: MatTableDataSource<FileConfiguration>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<FileConfiguration>(true, []);

  isLoading: boolean = true;
  fileSchedulers: FileConfiguration[] = [];
  totalDataCount = 0;
  private searchSubject = new Subject<string>();
  currentPage = 0;
  pageSize = 10;
  sortBy = "id";
  sortDirection = "desc";

  filteredFileSources: FileSource[] = [];
  fileSources: FileSource[] = [];

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
  ) {
    this.dataSource = new MatTableDataSource<FileConfiguration>([]);
  }

  ngOnInit(): void {
    this.loadFileSchedulers();
    this.loadFileSources();
    this.onSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }

  loadFileSchedulers(): void {
    this.isLoading = true;

    this.configService.getAllSchedulerConfigs(this.currentPage, this.pageSize, this.sortBy, this.sortDirection).subscribe({
      next: (res) => {
        const rawData = res.result?.data || res.result?.content || res;
        this.totalDataCount = res.result?.totalElements ?? res.result?.totalItems ?? rawData.length;

        this.fileSchedulers = rawData.map((row: any) => ({
          ...row,
          status: row.enabled
        }));

        this.dataSource.data = this.fileSchedulers;

        setTimeout(() => {
          if (this.paginator) this.dataSource.paginator = this.paginator;
          if (this.sort) this.dataSource.sort = this.sort;
        });

        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || "Failed to load file configurations";
        this.notificationService.alertError(errorMsg);
      },
    });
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
          this.loadFileSchedulers();

          return new Observable(observer => {
            observer.next(null);
            observer.complete();
          });
        }

        return this.configService.searchAllSchedulerConfigs({
          search: term.trim(),
          page: this.currentPage,
          size: this.pageSize,
          sortBy: this.sortBy,
          direction: this.sortDirection
        });
      })
    ).subscribe({
      next: (result: any) => {
        // Empty search is handled by loadFileSchedulers()
        if (!result) {
          return;
        }

        const data = result.data || [];

        this.fileSchedulers = data.map((row: any) => ({
          ...row,
          status: row.enabled
        }));

        this.dataSource.data = this.fileSchedulers;

        this.totalDataCount = result.totalItems ?? this.fileSchedulers.length;
        this.notificationService.alertSuccess(result.message || 'Search completed');
        this.isLoading = false;
      },

      error: (err) => {
        console.error('Scheduler search failed:', err);

        this.isLoading = false;

        this.notificationService.alertError(
          err.error?.message || 'Search failed'
        );
      }
    });
  }

  loadFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSources().subscribe({
      next: (res: any) => {
        const rawData = res.result?.data || [];

        this.fileSources = rawData.map((item: any) => ({
          ...item,
          reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
          reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
          scheduleType: item.scheduleType ?? "N/A",
          status:
            item.status === true || item.status === false ? item.status : false,
          // Map sourceLocationId to human-readable name
          sourceLocationName: item.reconFileConfig?.glMaintenance?.glName ?? "N/A"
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

  refresh(): void {
    this.loadFileSchedulers();
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadFileSchedulers();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }) {
    this.sortBy = event.field;
    this.sortDirection = event.direction || 'asc';
    this.currentPage = 0;
    this.loadFileSchedulers();
  }

  addFileScheduler(): void {
    this.router.navigate(['/admin/configurations/file-scheduler/create-scheduler']);
  }

  viewFileConfiguration(row: FileConfiguration): void {
    this.dialog.open(ViewFileConfigsComponent, {
      width: '1000px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      panelClass: "app-maker-checker-dialog",
      disableClose: false,
      data: { fileConfig: row }
    });
  }

  editFileConfiguration(row: FileConfiguration): void {
    this.router.navigate(
      ['/admin/configurations/file-scheduler/edit-scheduler', row.id],
      {
        queryParams: { mode: 'edit' }
      }
    );
  }

  deleteFileConfiguration(row: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Deactivate Scheduler',
        message: `Are you sure you want to deactivate "${row.fileName}"?`,
        confirmText: 'Deactivate',
        cancelText: 'Cancel',
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {

        // Build payload from existing row
        const payload = {
          ...row,
          enabled: false
        };

        this.configService.updateSchedulerConfig(row.id, payload).subscribe({
          next: () => {
            this.notificationService.alertSuccess(
              `"${row.fileName}" deactivated successfully!`
            );

            this.refresh();
          },

          error: (err) => {
            console.error('Deactivate failed:', err);

            this.notificationService.alertError(
              err.error?.message || 'Failed to deactivate scheduler'
            );
          }
        });
      }
    });
  }

  activateFileConfiguration(row: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Activate Scheduler',
        message: `Are you sure you want to activate "${row.fileName}"?`,
        confirmText: 'Activate',
        cancelText: 'Cancel',
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const payload = {
          ...row,
          enabled: true
        };

        this.configService.updateSchedulerConfig(row.id, payload).subscribe({
          next: () => {
            this.notificationService.alertSuccess(
              `"${row.fileName}" activated successfully!`
            );
            this.refresh();
          },
          error: (err) => {
            console.error('Activate failed:', err);
            this.notificationService.alertError(
              err.error?.message || 'Failed to activate scheduler'
            );
          }
        });
      }
    });
  }

  exportToExcel(): void {
    this.notificationService.alertInfo("Exporting to Excel...");

    this.configService.downloadFileConfigurationTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `File_Configurations_Export_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);

        this.notificationService.alertSuccess("Export completed successfully");
      },
      error: (err) => {
        const errorMsg = err.error?.message || "Failed to export data";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  getFileTypeClass(fileType: string): string {
    return fileType === "CORE" ? "badge-primary" : "badge-info";
  }
}
