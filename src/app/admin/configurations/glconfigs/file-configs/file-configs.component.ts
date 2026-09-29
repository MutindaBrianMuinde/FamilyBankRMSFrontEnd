import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, OnDestroy, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService, FileConfigSearchResult } from "../services/configshandler.service";
import { ViewFileConfigsComponent } from "./view-file-configs/view-file-configs.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { Subject, Observable } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

export interface FileConfiguration {
  id?: number;
  glMaintenanceId: number;
  glName?: string;
  fileType: "CORE" | "THIRD_PARTY";
  fileName: string;
  fileExtension: string;
  fileDateFormat: string;
  multipleBalances: boolean;
  status: boolean;
}

@Component({
  standalone: false,
  selector: "app-file-configs",
  templateUrl: "./file-configs.component.html",
  styleUrl: "./file-configs.component.scss",
})
export class FileConfigsComponent implements OnInit, OnDestroy, AfterViewInit {
  protected readonly PermissionsReference = PermissionsReference;
  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "File Name", field: "fileName", width: "15ch" },
    { label: "GL Account", field: "glMaintenanceName", width: "15ch", sortable: false },
    { label: "Source Type", field: "sourceType", width: "15ch" },
    { label: "File Extension", field: "fileExtension", width: "7ch" },
    {
      label: "File Type",
      field: "fileType",
      width: "10ch"
    },
    {
      label: "Multiple Balances", field: "multipleBalances", type: "badge",
      formatter: (row: FileConfiguration) => ({
        text: row.multipleBalances ? "Yes" : "No",
        badgeClass: row.multipleBalances ? "badge-info" : "badge-secondary",
      })
    },
    {
      label: "Status",
      field: "status",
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
          "/admin/configurations/file-configs/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_FILE_CONFIGURATION,
      onClick: (row: FileConfiguration) => this.editFileConfiguration(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_FILE_CONFIGURATION,
      onClick: (row: FileConfiguration) => this.deleteFileConfiguration(row),
    },
  ];

  dataSource: MatTableDataSource<FileConfiguration>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<FileConfiguration>(true, []);

  isLoading: boolean = true;
  fileConfigurations: FileConfiguration[] = [];
  totalDataCount = 0;
  private searchSubject = new Subject<string>();
  currentPage = 0;
  pageSize = 10;
  sortBy = "id";
  sortDirection = "desc";

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
  ) {
    this.dataSource = new MatTableDataSource<FileConfiguration>([]);
  }

  ngOnInit(): void {
    this.loadFileConfigurations();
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

  loadFileConfigurations(): void {
    this.isLoading = true;

    this.configService.getAllFileConfigurations(this.currentPage, this.pageSize, this.sortBy, this.sortDirection).subscribe({
      next: (res) => {
        const rawData = res.result?.data || res.result?.content || res;
        this.totalDataCount = res.result?.totalElements ?? res.result?.totalItems ?? rawData.length;
        this.fileConfigurations = rawData;
        this.dataSource.data = this.fileConfigurations;

        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
          if (this.sort) {
            this.dataSource.sort = this.sort;
          }
        });

        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching file configurations:", err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message ||
          err.message ||
          "Failed to load file configurations";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadFileConfigurations();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }) {
    this.sortBy = event.field;
    this.sortDirection = event.direction || 'asc';
    this.currentPage = 0;
    this.loadFileConfigurations();
  }

  refresh(): void {
    this.loadFileConfigurations();
  }

  addFileConfiguration(): void {
    this.router.navigate(['/admin/configurations/file-configs/create-config']);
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
      ['/admin/configurations/file-configs/create-config'],
      {
        queryParams: { id: row.id, mode: 'edit' }
      }
    );
  }

  deleteFileConfiguration(row: any): void {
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
    "<strong>${row.fileName}</strong>"?
    This will delete the file configuration from the system. Please ensure you
    no longer need this file configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.configService.deleteFileConfiguration(row.id).subscribe({
          next: () => {
            this.notificationService.alertSuccess(`File configuration "${row.fileName}" deleted successfully!`);
            this.refresh();
          },
          error: (err) => {
            console.error('Delete failed:', err);
            this.notificationService.alertError(`Failed to delete file configuration: ${err.message}`);
          }
        });
      }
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
          return new Observable(observer => {
            this.loadFileConfigurations();
            observer.complete();
          });
        }

        return this.configService.searchFileConfigurations({
          searchValue: term.trim(),
          page: this.currentPage,
          size: this.pageSize,
          sortBy: this.sortBy,
          direction: this.sortDirection,
        });
      })
    ).subscribe({
      next: (result: FileConfigSearchResult) => {
        if (!result) return;
        this.fileConfigurations = result.data;
        this.totalDataCount = result.totalItems ?? this.fileConfigurations.length;
        this.dataSource.data = this.fileConfigurations;
        this.isLoading = false;
        this.notificationService.alertSuccess(result.message || 'Search completed');
      },
      error: (err) => {
        this.notificationService.alertError(err.error?.message || 'Search failed');
        this.isLoading = false;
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