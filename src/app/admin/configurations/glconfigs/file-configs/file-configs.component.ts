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
// import { AddFileConfigurationComponent } from "./add-file-configuration/add-file-configuration.component";

// File Type Enum
export enum FileType {
  CORE = 'CORE',
  THIRD_PARTY = 'THIRD_PARTY'
}

// Date Format Enum
export enum DateFormat {
  YYYY_MM_DD = 'YYYY-MM-DD',
  DD_MM_YYYY = 'DD-MM-YYYY',
  MM_DD_YYYY = 'MM-DD-YYYY',
  YYYYMMDD = 'YYYYMMDD',
  DDMMYYYY = 'DDMMYYYY',
  MMDDYYYY = 'MMDDYYYY',
  YYYY_MM_DD_HH_MM_SS = 'YYYY-MM-DD HH:MM:SS',
  DD_MM_YYYY_HH_MM_SS = 'DD-MM-YYYY HH:MM:SS'
}

interface FileConfiguration {
  id?: number;
  glMaintenanceId: number;
  glMaintenanceName?: string;
  fileType: FileType;
  fileName: string;
  fileExtension: string;
  fileDateFormat: DateFormat;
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
    "id",
    "glMaintenanceName",
    "fileName",
    "fileType",
    "fileExtension",
    "fileDateFormat",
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
  
  // Enums for templates
  FileType = FileType;
  DateFormat = DateFormat;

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
    dialogConfig.maxWidth = '800px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'file-configuration-dialog';

    const dialogRef = this.dialog.open(AddFileConfigurationComponent, dialogConfig);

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
    this.router.navigate([`/admin/configurations/file-configurations/view-file-configuration`], {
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
    dialogConfig.maxWidth = '800px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'file-configuration-dialog';
    dialogConfig.data = {
      mode: 'edit',
      fileConfiguration: data
    };

    const dialogRef = this.dialog.open(AddFileConfigurationComponent, dialogConfig);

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
  activateFileConfiguration(data: FileConfiguration): void {
    if (confirm(`Are you sure you want to activate File Configuration "${data.fileName}"?`)) {
      this.notificationService.alertInfo('Activate functionality to be implemented');
    }
  }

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
  getFileTypeClass(fileType: FileType): string {
    return fileType === FileType.CORE ? 'badge-primary' : 'badge-info';
  }
}