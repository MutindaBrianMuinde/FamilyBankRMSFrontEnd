import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddFileConfigsComponent } from "./add-file-configs/add-file-configs.component";

interface FileConfiguration {
  id?: number;
  glMaintenanceId: number;
  glName?: string;
  fileType: 'CORE' | 'THIRD_PARTY';
  fileName: string;
  fileExtension: string;
  fileDateFormat: string;
  status: boolean;
}
@Component({
  standalone: false,
  selector: 'app-file-configs',
  templateUrl: './file-configs.component.html',
  styleUrl: './file-configs.component.scss'
})
export class FileConfigsComponent implements OnInit, AfterViewInit {
  
  displayedColumns: string[] = [
    "fileName",
    "fileExtension",
    "fileType",
    "fileDateFormat",
    "glName",
    "status",
    "actions"
  ];

  dataSource: MatTableDataSource<FileConfiguration>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  selection = new SelectionModel<FileConfiguration>(true, []);
  
  data: any;
  error: any;
  isLoading: boolean = true;
  fileConfigurations: FileConfiguration[] = [];
  
  // Pagination
  currentPage: number = 0;
  pageSize: number = 10;
  sortField: string = "fileName";
  sortDirection: string = "asc";
  totalElements: number = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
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

  /**
   * Load File Configurations from API
   */
  loadFileConfigurations(): void {
    this.isLoading = true;
    
    this.configService.getAllFileConfigurations().subscribe({
      next: (res) => {
        this.fileConfigurations = res.result?.data || res;
        this.totalElements = res.totalElements || this.fileConfigurations.length;
        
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
        console.error('Error fetching file configurations:', err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || 'Failed to load file configurations';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  /**
   * Refresh the table data
   */
  refresh(): void {
    this.loadFileConfigurations();
  }

  /**
   * Open Add File Configuration Dialog
   */
  addFileConfiguration(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1000px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'file-configuration-dialog';

    const dialogRef = this.dialog.open(AddFileConfigsComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.refresh();
      }
    });
  }

  /**
   * View File Configuration Details
   */
  viewFileConfiguration(data: FileConfiguration): void {
    this.router.navigate([`/admin/configurations/file-configuration/view-file-configuration`], {
      state: {
        function_type: "VIEW",
        data
      }
    });
  }

  /**
   * Edit File Configuration
   */
  editFileConfiguration(data: FileConfiguration): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1000px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'file-configuration-dialog';
    dialogConfig.data = {
      mode: 'edit',
      fileConfiguration: data
    };

    const dialogRef = this.dialog.open(AddFileConfigsComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.notificationService.alertSuccess('File Configuration updated successfully');
        this.refresh();
      }
    });
  }

  /**
   * Delete/Deactivate File Configuration
   */
  deactivateFileConfiguration(data: FileConfiguration): void {
    if (confirm(`Are you sure you want to deactivate File Configuration "${data.fileName}"?`)) {
      this.configService.deleteFileConfiguration(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess('File Configuration deactivated successfully');
          this.refresh();
        },
        error: (err) => {
          const errorMsg = err.error?.message || 'Failed to deactivate File Configuration';
          this.notificationService.alertError(errorMsg);
        }
      });
    }
  }

  /**
   * Activate File Configuration
   */
  // activateFileConfiguration(data: FileConfiguration): void {
  //   if (confirm(`Are you sure you want to activate File Configuration "${data.fileName}"?`)) {
  //     this.configService.activateFileConfiguration(data.id).subscribe({
  //       next: (response) => {
  //         this.notificationService.alertSuccess('File Configuration activated successfully');
  //         this.refresh();
  //       },
  //       error: (err) => {
  //         const errorMsg = err.error?.message || 'Failed to activate File Configuration';
  //         this.notificationService.alertError(errorMsg);
  //       }
  //     });
  //   }
  // }

  /**
   * Apply filter to table
   */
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

  /**
   * Handle page change
   */
  onPageChange(event: any): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadFileConfigurations();
  }

  /**
   * Handle sort change
   */
  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadFileConfigurations();
  }

  /**
   * Export to Excel
   */
  exportToExcel(): void {
    this.notificationService.alertInfo('Exporting to Excel...');
    
    this.configService.downloadFileConfigurationTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `File_Configurations_Export_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        
        this.notificationService.alertSuccess('Export completed successfully');
      },
      error: (err) => {
        const errorMsg = err.error?.message || 'Failed to export data';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  /**
   * Get status badge class
   */
  getStatusClass(status: boolean): string {
    return status ? 'badge-success' : 'badge-danger';
  }

  /**
   * Get status text
   */
  getStatusText(status: boolean): string {
    return status ? 'Active' : 'Inactive';
  }

  /**
   * Get file type badge class
   */ 
  getFileTypeClass(fileType: string): string {
    return fileType === 'CORE' ? 'badge-primary' : 'badge-info';
  }
}