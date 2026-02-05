import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";
import { Observable } from "rxjs";
import { ViewGlMaintenanceComponent } from "./view-gl-maintenance/view-gl-maintenance.component";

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
  processType: "SETTLEMENT" | "RECONCILIATION";
  varianceCheck: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  tolerance: number;
  accessFee: number;
  reconType: string;
  status: boolean;
  approvalStatus: string;
  reason?: string;
  createdBy: string;
  verifiedBy?: string;
}

@Component({
  standalone: false,
  selector: "app-gl-maintenance",
  templateUrl: "./gl-maintenance.component.html",
  styleUrls: ["./gl-maintenance.component.scss"],
})
export class GlMaintenanceComponent implements OnInit, AfterViewInit {
  // Table columns
  baseColumns = [
    { label: "ID", field: "index" },
    { label: "GL Account", field: "glName" },
    { label: "Currency", field: "currencyName", extraField: "currencyCode" },
    { label: "Module Type", field: "moduleTypeName" },
    { label: "Status", field: "status", type: "badge" },
    { label: "Created By", field: "createdBy" },
  ];

  rejectedColumns = [
    ...this.baseColumns,
    { label: "Rejection Reason", field: "reason" },
  ];

  // Actions
  activeActions = [
    { label: 'View', icon: 'visibility', onClick: (row: GLAccount) => this.viewGl(row) },
    { label: 'Edit', icon: 'edit', onClick: (row: GLAccount) => this.openGL('edit', row) },
  ];

  pendingActions = [
    ...this.activeActions,
    { label: "Approve", icon: "check_circle", onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "APPROVE") },
    { label: "Reject", icon: "cancel", onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "REJECT") },
  ];

  rejectedActions = this.activeActions;

  // Table data
  filteredGLs: GLAccount[] = [];
  activeGLs: GLAccount[] = [];
  pendingGLs: GLAccount[] = [];
  rejectedGLs: GLAccount[] = [];

  selectedApprovalStatus: '' | 'APPROVED' | 'PENDING' | 'REJECTED' = '';
  approvalStatusOptions = [
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING', name: 'PENDING' },
    { id: 'REJECTED', name: 'REJECTED' },
  ];

  dataSource: MatTableDataSource<GLAccount> = new MatTableDataSource<GLAccount>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<GLAccount>(true, []);
  isLoading = true;

  // Pagination & Sorting
  currentPage = 0;
  pageSize = 10;
  sortField = "glName";
  sortDirection = "asc";
  totalElements = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadAllGLAccounts();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  /** Load all GL accounts by status */
  loadAllGLAccounts(): void {
    this.isLoading = true;
    const requests: Observable<any>[] = [
      this.configService.getGLAccountsByApprovalStatus('APPROVED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getGLAccountsByApprovalStatus('PENDING', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getGLAccountsByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
    ];

    // Sequential loading to simplify; can be merged with forkJoin if needed
    requests[0].subscribe(res => { this.activeGLs = res.result?.data || res; this.updateFilteredGLs(); });
    requests[1].subscribe(res => { this.pendingGLs = res.result?.data || res; this.updateFilteredGLs(); });
    requests[2].subscribe(res => { this.rejectedGLs = res.result?.data || res; this.updateFilteredGLs(); this.isLoading = false; });
  }

  /** Update filteredGLs according to selected filter */
  onApprovalStatusFilterChange(statusId: string): void {
    this.selectedApprovalStatus = statusId as any;

    switch (statusId) {
      case 'APPROVED':
        this.filteredGLs = [...this.activeGLs];
        this.activeActions = this.activeActions;
        break;
      case 'PENDING':
        this.filteredGLs = [...this.pendingGLs];
        this.activeActions = this.pendingActions;
        break;
      case 'REJECTED':
        this.filteredGLs = [...this.rejectedGLs];
        this.activeActions = this.rejectedActions;
        break;
      default:
        this.filteredGLs = [...this.activeGLs, ...this.pendingGLs, ...this.rejectedGLs];
        this.activeActions = this.activeActions;
        break;
    }
  }

  updateFilteredGLs(): void {
    this.onApprovalStatusFilterChange(this.selectedApprovalStatus || '');
  }

  /** Table Actions */
  openGL(action: 'view' | 'edit', row: GLAccount) {
    if (action === 'view') {
      this.dialog.open(ViewGlMaintenanceComponent, {
        width: '1000px',
        maxWidth: '90vw',
        panelClass: "app-maker-checker-dialog",
        data: { glAccount: row }
      });
    } else {
      this.router.navigate(['/admin/configurations/gl-maintenance/edit', row.id]);
    }
  }

  viewGl(data: GLAccount): void {
    this.dialog.open(ViewGlMaintenanceComponent, {
      width: '30%',
      height: '100vh',
      position: { top: '0', right: '0' },
      data: { id: data.id },
      panelClass: 'right-side-dialog'
    });
  }

  addGLAccount(): void {
    this.router.navigate(['/admin/configurations/gl-maintenance/add']);
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value.toLowerCase();
    this.filteredGLs = this.filteredGLs.filter(gl =>
      gl.glName.toLowerCase().includes(filterValue) ||
      gl.moduleTypeName.toLowerCase().includes(filterValue) ||
      gl.currencyName.toLowerCase().includes(filterValue)
    );
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  onPageChange(event: any): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadAllGLAccounts();
  }

  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadAllGLAccounts();
  }

  exportToExcel(): void {
    this.notificationService.alertInfo("Exporting to Excel...");
    this.configService.downloadGLAccountTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `GL_Accounts_Export_${new Date().getTime()}.xlsx`;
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

  /** Helpers for badges */
  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  getProcessTypeClass(processType: string): string {
    return processType === "SETTLEMENT" ? "badge-primary" : "badge-info";
  }

  /** Maker-Checker Dialog */
  openMakerCheckerDialog(row: GLAccount, actionType: "APPROVE" | "REJECT") {
    const actionLabel = actionType === "APPROVE" ? "Approve GL Account" : "Reject GL Account";

    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: "1000px",
      maxWidth: "90vw",
      panelClass: "app-maker-checker-dialog",
      data: {
        title: actionLabel,
        subtitle: "Review details before confirming action",
        glName: row.glName,
        glNumber: row.glNumber,
        statementAccountNumber: row.statementAccountNumber,
        moduleTypeName: row.moduleTypeName,
        currencyName: row.currencyName,
        status: row.status,
        preSelectedAction: actionType,
        onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => {
          let apiCall: Observable<any>;

          if (decision === 'APPROVE') {
            apiCall = this.configService.approveGLAccount(row.id!);
          } else {
            if (!reason?.trim()) {
              this.notificationService.alertError('Rejection reason is required');
              return;
            }
            apiCall = this.configService.rejectGLAccount(row.id!, reason.trim());
          }

          apiCall.subscribe({
            next: () => {
              this.notificationService.alertSuccess(
                `GL Account "${row.glName}" ${decision.toLowerCase()}d successfully`
              );
              this.loadAllGLAccounts();
              dialogRef.close();
            },
            error: (err) => {
              const errorMsg = err.error?.message || `Failed to ${decision.toLowerCase()} GL account`;
              this.notificationService.alertError(errorMsg);
            }
          });
        }
      }
    });
  }
}
