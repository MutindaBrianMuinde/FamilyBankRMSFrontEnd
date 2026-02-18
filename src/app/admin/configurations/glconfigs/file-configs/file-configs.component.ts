import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog"; // Added
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddFileConfigsComponent } from "./add-file-configs/add-file-configs.component";
import { ViewFileConfigsComponent } from "./view-file-configs/view-file-configs.component"; // Added import
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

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
  standalone: false,
  selector: "app-file-configs",
  templateUrl: "./file-configs.component.html",
  styleUrl: "./file-configs.component.scss",
})
export class FileConfigsComponent implements OnInit, AfterViewInit {
  columns = [
    { label: "ID", field: "index", width: "5ch" },
    { label: "File Name", field: "fileName", width: "15ch" },
     { label: "GL Account", field: "glMaintenanceName", width: "15ch" },
    { label: "File Extension", field: "fileExtension", width: "7ch" },
    {
      label: "File Type",
      field: "fileType",
      width: "10ch"
    },
    // { label: "Date Format", field: "fileDateFormat" },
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
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/file-configs/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: FileConfiguration) => this.editFileConfiguration(row),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: FileConfiguration) => this.deleteFileConfiguration(row),
    },
  ];

  dataSource: MatTableDataSource<FileConfiguration>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<FileConfiguration>(true, []);

  isLoading: boolean = true;
  fileConfigurations: FileConfiguration[] = [];

  constructor(
    public dialog: MatDialog, // Added
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
  ) {
    this.dataSource = new MatTableDataSource<FileConfiguration>([]);
  }

  ngOnInit(): void {
    this.loadFileConfigurations();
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

    this.configService.getAllFileConfigurations().subscribe({
      next: (res) => {
        this.fileConfigurations = res.result?.data || res;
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
      panelClass: "app-maker-checker-dialog", // Reuse consistent styling
      disableClose: false,
      data: { fileConfig: row } // Pass the selected row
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

   deleteFileConfiguration(row: any) {
        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
          width: '600px',
          data: {
            title: 'Delete File Configuration',
            message: `Are you sure you want to delete the file configuration "${row.fileName}"? This action cannot be undone.`,
            confirmText: 'Delete',
            cancelText: 'Cancel',
          }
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

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;

    if (!this.dataSource) {
      return;
    }

    this.dataSource.filter = filterValue.trim().toLowerCase();

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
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