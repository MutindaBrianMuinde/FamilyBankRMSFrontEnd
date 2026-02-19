import { SelectionModel } from "@angular/cdk/collections";
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { Component, OnInit, ViewChild, AfterViewInit, Input } from "@angular/core";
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

export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;
  maxChars?: number;
}


@Component({
  standalone: false,
  selector: "app-gl-maintenance",
  templateUrl: "./gl-maintenance.component.html",
  styleUrls: ["./gl-maintenance.component.scss"],
})
export class GlMaintenanceComponent implements OnInit, AfterViewInit {
  @Input() columns: TableColumn[] = [];

  private searchSubject = new Subject<string>();
  private searchValue = '';
  activeActions: any[] = [];
  baseColumns = [
    { label: "ID", field: "index", width: "5ch" },
    { label: "GL Account", field: "glName", width: "15ch" },
    { label: "Currency", field: "currencyName", width: "8ch" },
    { label: "Module Type", field: "moduleTypeName", width: "10ch" },
  ];

  requestedByColumn = { label: "Requested By", field: "createdBy", width: "12ch" };
  approvedByColumn = { label: "Approved By", field: "verifiedBy", width: "12ch" };
  rejectionReasonColumn = { label: "Rejection Reason", field: "reason", width: "20ch" };
  statusColumn = { label: "Status", field: "status", type: "badge", width: "12ch" };
  direction: string;

  // rejectedColumns = [
  //   ...this.baseColumns,
  //   { label: "Rejection Reason", field: "reason" },
  // ];

  getActiveActions() {
    return [
      {
        label: "View",
        icon: "visibility",
        onClick: (row: any) => this.router.navigate(["/admin/configurations/gl-maintenance/view", row.id]),
      },
      { label: 'Edit', icon: 'edit', onClick: (row: GLAccount) => this.openGL('edit', row) },
    ];
  }

  getPendingActions() {
    return [
      ...this.getActiveActions(),
      { label: "Approve", icon: "check_circle", onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "APPROVE") },
      { label: "Reject", icon: "cancel", onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "REJECT") },
    ];
  }

  rejectedActions = this.getActiveActions;

  filteredGLs: GLAccount[] = [];
  activeGLs: GLAccount[] = [];
  pendingGLs: GLAccount[] = [];
  rejectedGLs: GLAccount[] = [];

  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED';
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

  currentPage = 0;
  pageSize = 100;
  sortField = "glName";
  sortBy = "id";
  sortDirection = "desc";
  totalElements = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) { }

  statusCards = [
    {
      key: 'APPROVED',
      title: 'Approved GLs',
      count: () => this.activeGLs.length,
      icon: 'approved.svg'
    },
    {
      key: 'PENDING',
      title: 'Pending Approval',
      count: () => this.pendingGLs.length,
      icon: 'pending.svg'
    },
    {
      key: 'REJECTED',
      title: 'Rejected GLs',
      count: () => this.rejectedGLs.length,
      icon: 'rejected.svg'
    }
  ];

  ngOnInit(): void {
    this.loadAllGLAccounts();
    this.initSearch();

  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
    this.onApprovalStatusFilterChange(status);
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  loadAllGLAccounts(): void {
    this.isLoading = true;
    const requests: Observable<any>[] = [
      this.configService.getGLAccountsByApprovalStatus('APPROVED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getGLAccountsByApprovalStatus('PENDING', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getGLAccountsByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
    ];
    requests[0].subscribe(res => { this.activeGLs = res.result?.data || res; this.updateFilteredGLs(); });
    requests[1].subscribe(res => { this.pendingGLs = res.result?.data || res; this.updateFilteredGLs(); });
    requests[2].subscribe(res => { this.rejectedGLs = res.result?.data || res; this.updateFilteredGLs(); this.isLoading = false; });
  }

// initSearch(): void {
//   this.searchSubject.pipe(
//     debounceTime(400),
//     distinctUntilChanged(),
//     switchMap(searchValue => {
//       this.isLoading = true;
//       this.searchValue = searchValue;
//       return this.configService.searchAllGlmaintenance({
//         page: 0,
//         size: 100,
//         sortBy: this.sortField,
//         direction: this.sortDirection,
//         searchValue: searchValue || undefined,
//       });
//     })
//   ).subscribe({
//     next: (res) => {
//       const results = res.result?.data || res || [];
//       console.log('Search results:', results);
//       console.log('current value:', this.searchValue);
//       console.log(res);
//       // Filter results by current approval status
//       this.activeGLs = results.filter((g: any) => g.approvalStatus === 'APPROVED');
//       this.pendingGLs = results.filter((g: any) => g.approvalStatus === 'PENDING');
//       this.rejectedGLs = results.filter((g: any) => g.approvalStatus === 'REJECTED');
//       this.updateFilteredGLs();
//       this.isLoading = false;
//     },
//     error: (err) => {
//       this.notificationService.alertError(err.error?.message || 'Search failed');
//       this.isLoading = false;
//     }
//   });
// }

onSearchGLs(searchTerm?: string): void {
  if (searchTerm !== undefined) {
    this.searchSubject.next(searchTerm);
  }

  this.searchSubject.pipe(
    debounceTime(400),
    distinctUntilChanged(),
    switchMap(term => {
      this.isLoading = true;

      if (!term?.trim()) {
        this.currentPage = 0;
        return this.configService.searchAllGlmaintenance({
          page: this.currentPage,
          size: this.pageSize,
          sortBy: this.sortBy,
          direction: this.sortDirection,
        });
      }

      this.currentPage = 0;
      return this.configService.searchAllGlmaintenance({
        page: this.currentPage,
        size: this.pageSize,
        searchValue: term.trim(),
        sortBy: this.sortBy,
        direction: this.sortDirection,
      });
    })
  ).subscribe({
    next: (result: GlSearchResult) => {
      // No deserialization needed — service already handled it
      this.activeGLs = result.data.filter(g => g.approvalStatus === 'APPROVED');
      this.pendingGLs = result.data.filter(g => g.approvalStatus === 'PENDING');
      this.rejectedGLs = result.data.filter(g => g.approvalStatus === 'REJECTED');
      this.updateFilteredGLs();
      this.isLoading = false;
      this.notificationService.showSnackbar(result.message, 3000);
    },
    error: (err) => {
      this.notificationService.alertError(err.error?.message || 'Search failed');
      this.isLoading = false;
    }
  });
}

ngOnDestroy(): void {
  this.searchSubject.complete();
}


  onApprovalStatusFilterChange(statusId: string): void {
    this.selectedApprovalStatus = statusId as any;

    this.updateColumnsForStatus(this.selectedApprovalStatus);

    switch (statusId) {
      case 'APPROVED':
        this.filteredGLs = [...this.activeGLs];
        this.activeActions = this.getActiveActions();
        break;
      case 'PENDING':
        this.filteredGLs = [...this.pendingGLs];
        this.activeActions = this.getPendingActions();
        break;
      case 'REJECTED':
        this.filteredGLs = [...this.rejectedGLs];
        this.activeActions = this.getActiveActions();
        break;
      default:
        this.filteredGLs = [...this.activeGLs, ...this.pendingGLs, ...this.rejectedGLs];
        this.activeActions = this.getActiveActions();
        break;
    }
  }

  updateColumnsForStatus(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
    switch (status) {
      case 'APPROVED':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn,];
        break;
      case 'PENDING':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.statusColumn,];
        break;
      case 'REJECTED':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.rejectionReasonColumn, this.statusColumn,];
        break;
      default:
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn,];
        break;
    }
  }

  updateFilteredGLs(): void {
    this.onApprovalStatusFilterChange(this.selectedApprovalStatus || '');
  }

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
