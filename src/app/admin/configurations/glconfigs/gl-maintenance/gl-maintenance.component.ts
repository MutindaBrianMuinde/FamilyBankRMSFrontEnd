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
import { AddGlMaintenanceComponent } from "./add-gl-maintenance/add-gl-maintenance.component";

interface GLAccount {
  id?: number;
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  subsidiaryId: number;
  subsidiaryName: string;
  currencyId: number;
  currencyName: string;
  currencyCode: string;
  moduleTypeId: number;
  moduleTypeName: string;
  processType: 'SETTLEMENT' | 'RECONCILIATION';
  varianceCheck: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  tolerance: number;
  accessFee: number;
  reconType : string;
  status: boolean;
}

@Component({
  standalone: false,
  selector: 'app-gl-maintenance',
  templateUrl: './gl-maintenance.component.html',
  styleUrls: ['./gl-maintenance.component.scss']
})
export class GlMaintenanceComponent implements OnInit, AfterViewInit {
  
  displayedColumns: string[] = [
    // "id",
    "glName",
    "glNumber",
    "statementAccountNumber",
    "subsidiaryName",
    "currencyName",
    "moduleTypeName",
    "processType",
    "reconType",
    "status",
    "actions"
  ];

  dataSource: MatTableDataSource<GLAccount>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };
  selection = new SelectionModel<GLAccount>(true, []);
  
  data: any;
  error: any;
  isLoading: boolean = true;
  glAccounts: GLAccount[] = [];
  
  // Pagination
  currentPage: number = 0;
  pageSize: number = 10;
  sortField: string = "glName";
  sortDirection: string = "asc";
  totalElements: number = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {
    // Initialize dataSource in constructor to prevent undefined errors
    this.dataSource = new MatTableDataSource<GLAccount>([]);
  }

  ngOnInit(): void {
    this.loadGLAccounts();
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
   * Load GL Accounts from API
   */
  loadGLAccounts(): void {
    this.isLoading = true;
    
    this.configService.getAllGLAccounts().subscribe({
      next: (res) => {
        // Handle paginated response
        this.glAccounts = res.result?.data || res;
        this.totalElements = res.totalElements || this.glAccounts.length;
        
        // Update dataSource with new data instead of recreating it
        this.dataSource.data = this.glAccounts;
        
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
        console.error('Error fetching GL accounts:', err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || 'Failed to load GL accounts';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  /**
   * Refresh the table data
   */
  refresh(): void {
    this.loadGLAccounts();
  }

  /**
   * Open Add GL Account Dialog
   */
  addGLAccount(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1000px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'gl-maintenance-dialog';

    const dialogRef = this.dialog.open(AddGlMaintenanceComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // this.notificationService.alertSuccess('GL Account created successfully');
        this.refresh();
      }
    });
  }

  /**
   * View GL Account Details
   */
  viewGL(data: GLAccount): void {
    this.router.navigate([`/admin/configurations/gl-maintenance/view-gl-maintenance`], {
      state: {
        function_type: "VIEW",
        data
      }
    });
  }

  /**
   * Edit GL Account
   */
  editGL(data: GLAccount): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '95vw';
    dialogConfig.maxWidth = '1000px';
    dialogConfig.maxHeight = '90vh';
    dialogConfig.panelClass = 'gl-maintenance-dialog';
    dialogConfig.data = {
      mode: 'edit',
      glAccount: data
    };

    const dialogRef = this.dialog.open(AddGlMaintenanceComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.notificationService.alertSuccess('GL Account updated successfully');
        this.refresh();
      }
    });
  }

  /**
   * Delete/Deactivate GL Account
   */
  deactivateGL(data: GLAccount): void {
    if (confirm(`Are you sure you want to deactivate GL Account "${data.glName}"?`)) {
      this.configService.deleteGLAccount(data.id).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess('GL Account deactivated successfully');
          // this.refresh();
        },
        error: (err) => {
          const errorMsg = err.error?.message || 'Failed to deactivate GL Account';
          this.notificationService.alertError(errorMsg);
        }
      });
    }
  }

  /**
   * Activate GL Account
   */
  activateGL(data: GLAccount): void {
    if (confirm(`Are you sure you want to activate GL Account "${data.glName}"?`)) {
      this.notificationService.alertInfo('Activate functionality to be implemented');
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
    this.loadGLAccounts();
  }

  /**
   * Handle sort change
   */
  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadGLAccounts();
  }

  /**
   * Export to Excel
   */
  exportToExcel(): void {
    this.notificationService.alertInfo('Exporting to Excel...');
    
    this.configService.downloadGLAccountTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GL_Accounts_Export_${new Date().getTime()}.xlsx`;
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
   * Get process type badge class
   */ 
  getProcessTypeClass(processType: string): string {
    return processType === 'SETTLEMENT' ? 'badge-primary' : 'badge-info';
  }
}