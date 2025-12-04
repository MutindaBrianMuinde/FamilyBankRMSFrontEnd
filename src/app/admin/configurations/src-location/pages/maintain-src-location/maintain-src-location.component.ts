import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatMenuTrigger } from "@angular/material/menu";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
// import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { AddSrcLocationComponent } from "../add-src-location/add-src-location.component";
interface FileSource {
  id?: number;
  sourceType: 'EMAIL' | 'SFTP' | 'API' | 'DATABASE';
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
  databaseType?: string;
  databaseName?: string;
  collectionName?: string;
  authDatabase?: string;
  clientId?: string;
  clientSecret?: string;
  emailAccountType?: string;
}

@Component({
  standalone: false,
  selector: 'app-maintain-src-location',
  templateUrl: './maintain-src-location.component.html',
  styleUrls: ['./maintain-src-location.component.scss']
})
export class MaintainSrcLocationComponent implements OnInit, AfterViewInit {

  displayedColumns: string[] = [
    "sourceType",
    "hostname",
    "username",
    "port",
    "reconFileConfigId",
    "status",
    "actions"
  ];

  dataSource: MatTableDataSource<FileSource>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  selection = new SelectionModel<FileSource>(true, []);

  data: any;
  error: any;
  isLoading: boolean = true;
  fileSources: FileSource[] = [];

  // Pagination
  currentPage: number = 0;
  pageSize: number = 10;
  sortField: string = "sourceType";
  sortDirection: string = "asc";
  totalElements: number = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {
    // Initialize dataSource in constructor to prevent undefined errors
    this.dataSource = new MatTableDataSource<FileSource>([]);
  }

  ngOnInit(): void {
    this.loadFileSources();
  }

  ngAfterViewInit(): void {
    // Set paginator and sort after view initialization
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }

  /**
   * Load File Sources from API
   */
  loadFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSources().subscribe({
      next: (res) => {
        // Handle paginated response
        this.fileSources = res.result?.data || res;
        this.totalElements = res.totalElements || this.fileSources.length;

        // Update dataSource with new data instead of recreating it
        this.dataSource.data = this.fileSources;

        // Re-set paginator and sort after data update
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
        console.error('Error fetching file sources:', err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || 'Failed to load file sources';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  /**
   * Refresh the table data
   */
  refresh(): void {
    this.loadFileSources();
  }

  /**
   * Open Add File Source Dialog
   */
  addFileSource(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1000px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'file-source-dialog';

    const dialogRef = this.dialog.open(AddSrcLocationComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.refresh();
      }
    });
  }

  /**
   * View File Source Details
   */
  viewFileSource(data: FileSource): void {
    this.router.navigate([`/admin/configurations/file-source-maintenance/view`], {
      state: {
        function_type: "VIEW",
        data
      }
    });
  }

  /**
   * Edit File Source
   */
  editFileSource(data: FileSource): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1000px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'file-source-dialog';
    dialogConfig.data = {
      mode: 'edit',
      fileSource: data
    };

    const dialogRef = this.dialog.open(AddSrcLocationComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.notificationService.alertSuccess('File Source updated successfully');
        this.refresh();
      }
    });
  }

  /**
   * Delete/Deactivate File Source
   */
  deactivateFileSource(data: FileSource): void {
    if (confirm(`Are you sure you want to deactivate File Source "${data.sourceType}" for config ID ${data.reconFileConfigId}?`)) {
      this.configService.deleteFileSource(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess('File Source deactivated successfully');
          this.refresh();
        },
        error: (err) => {
          const errorMsg = err.error?.message || 'Failed to deactivate File Source';
          this.notificationService.alertError(errorMsg);
        }
      });
    }
  }

  /**
   * Activate File Source
   */
  activateFileSource(data: FileSource): void {
    if (confirm(`Are you sure you want to activate File Source "${data.sourceType}" for config ID ${data.reconFileConfigId}?`)) {
      this.configService.activateFileSource(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess('File Source activated successfully');
          this.refresh();
        },
        error: (err) => {
          const errorMsg = err.error?.message || 'Failed to activate File Source';
          this.notificationService.alertError(errorMsg);
        }
      });
    }
  }

  /**
   * Apply filter to table
   */
  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;

    // Safe check for dataSource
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
    this.loadFileSources();
  }

  /**
   * Handle sort change
   */
  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadFileSources();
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
   * Get source type badge class
   */
  getSourceTypeBadge(sourceType: string): string {
    const badgeMap: { [key: string]: string } = {
      'EMAIL': 'badge-info',
      'SFTP': 'badge-primary',
      'API': 'badge-warning',
      'DATABASE': 'badge-success'
    };
    return badgeMap[sourceType] || 'badge-secondary';
  }
}
