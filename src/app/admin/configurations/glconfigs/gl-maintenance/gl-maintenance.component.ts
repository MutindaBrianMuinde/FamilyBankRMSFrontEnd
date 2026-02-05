import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild, AfterViewInit } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddGlMaintenanceComponent } from "./add-gl-maintenance/add-gl-maintenance.component";
import { ViewGlMaintenanceComponent } from "./view-gl-maintenance/view-gl-maintenance.component"; // Added import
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
  approvalStatus: string; // Added
  reason?: string; // Added for rejection
  createdBy: string; // Added
  verifiedBy?: string; // Added (approved by)
}

@Component({
  standalone: false,
  selector: "app-gl-maintenance",
  templateUrl: "./gl-maintenance.component.html",
  styleUrls: ["./gl-maintenance.component.scss"],
})
export class GlMaintenanceComponent implements OnInit, AfterViewInit {
  baseColumns = [
    { label: "ID", field: "index" },
    { label: "GL Account", field: "glName" },
    // { label: "GL Number", field: "glNumber" },
    //{ label: "Statement Account Number", field: "statementAccountNumber" },
    { label: "Currency", field: "currencyName", extraField: "currencyCode" },
    { label: "Module Type", field: "moduleTypeName" },
    { label: "Status", field: "status", type: "badge" },
    // { label: "Approval Status", field: "approvalStatus", type: 'badge' },
    { label: "Created By", field: "createdBy" }, 
    // { label: "Approved By", field: "verifiedBy" }, 
  ];

  rejectedColumns = [
    ...this.baseColumns,
    { label: "Rejection Reason", field: "reason" }, // Added for rejected tab
  ];

  activeActions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.viewGl(row),
    },
    {
      label: 'Edit',
      icon: 'edit',
      onClick: (row: GLAccount) => this.openGL('edit', row),
    },
  ];

  pendingActions = [
    ...this.activeActions,
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "APPROVE"),
    },
    {
      label: "Reject",
      icon: "cancel",
      onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "REJECT"),
    },
  ];

  rejectedActions = this.activeActions; // No approve/reject on rejected

  dataSource: MatTableDataSource<GLAccount> = new MatTableDataSource<GLAccount>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<GLAccount>(true, []);

  isLoading: boolean = true;
  activeGLs: GLAccount[] = [];
  pendingGLs: GLAccount[] = [];
  rejectedGLs: GLAccount[] = [];

  currentPage: number = 0;
  pageSize: number = 10;
  sortField: string = "glName";
  sortDirection: string = "asc";
  totalElements: number = 0;

  selectedTabIndex: number = 0; // For tab change

  constructor(
    public dialog: MatDialog, // Already there
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.loadActiveGLs();
    this.loadPendingGLs();
    this.loadRejectedGLs();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
    // Reload if needed, but since loaded on init, optional
  }

  loadActiveGLs(): void {
    this.isLoading = true;
    this.configService.getGLAccountsByApprovalStatus('APPROVED', this.currentPage, this.pageSize, this.sortField, this.sortDirection).subscribe({
      next: (res) => {
        this.activeGLs = res.result?.data || res;
        this.totalElements = res.totalElements || this.activeGLs.length;
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching active GL accounts:", err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || "Failed to load active GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  loadPendingGLs(): void {
    this.isLoading = true;
    this.configService.getGLAccountsByApprovalStatus('PENDING', this.currentPage, this.pageSize, this.sortField, this.sortDirection).subscribe({
      next: (res) => {
        this.pendingGLs = res.result?.data || res;
        this.totalElements = res.totalElements || this.pendingGLs.length;
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching pending GL accounts:", err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || "Failed to load pending GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  loadRejectedGLs(): void {
    this.isLoading = true;
    this.configService.getGLAccountsByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection).subscribe({
      next: (res) => {
        this.rejectedGLs = res.result?.data || res;
        this.totalElements = res.totalElements || this.rejectedGLs.length;
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching rejected GL accounts:", err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || "Failed to load rejected GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  refresh(): void {
    this.loadActiveGLs();
    this.loadPendingGLs();
    this.loadRejectedGLs();
  }

  openGL(action: 'view' | 'edit', row: GLAccount) {
    if (action === 'view') {
      // Open dialog for view
      this.dialog.open(ViewGlMaintenanceComponent, {
        width: '1000px',
        maxWidth: '90vw',
        panelClass: "app-maker-checker-dialog", // Reuse style if needed
        data: { glAccount: row } // Pass the row data
      });
    } else {
      this.router.navigate(['/admin/configurations/gl-maintenance/edit', row.id]);
    }
  }

   viewGl(data: any): void {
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
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  onPageChange(event: any): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.refresh();
  }

  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.refresh();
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

  getStatusClass(status: boolean): string {
    return status ? "badge-success" : "badge-danger";
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  getProcessTypeClass(processType: string): string {
    return processType === "SETTLEMENT" ? "badge-primary" : "badge-info";
  }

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
              this.refresh();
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

  processGLApproval(row: GLAccount, actionType: "APPROVE" | "REJECT") {
    let apiCall: Observable<any>;
    let reason: string | null = null;

    if (actionType === "REJECT") {
      reason = prompt('Please enter rejection reason:');
      if (!reason) {
        this.notificationService.alertError('Rejection reason is required');
        return;
      }
    }

    if (actionType === "APPROVE") {
      apiCall = this.configService.approveGLAccount(row.id!);
    } else {
      apiCall = this.configService.rejectGLAccount(row.id!, reason!);
    }

    apiCall.subscribe({
      next: () => {
        this.notificationService.alertSuccess(
          `GL Account "${row.glName}" ${actionType.toLowerCase()}d successfully`
        );
        this.refresh();
      },
      error: (err) => {
        const errorMsg = err.error?.message || "Failed to process GL approval";
        this.notificationService.alertError(errorMsg);
      },
    });
  }
}