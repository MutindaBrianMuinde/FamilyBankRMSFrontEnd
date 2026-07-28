import { SelectionModel } from "@angular/cdk/collections";
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { Component, OnInit, ViewChild, AfterViewInit, Input, OnDestroy } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";
import { Observable } from "rxjs";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

interface GLConfig {
  id?: number;
  glAccount: string;
  configType: string;
  moduleTypeId: number;
  moduleTypeName: string;
  currencyId: number;
  currencyName: string;
  subsidiaryId?: number;
  subsidiaryName?: string;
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
  selector: "app-gl-configurations",
  templateUrl: "./gl-configurations.component.html",
  styleUrls: ["./gl-configurations.component.scss"],
})
export class GlConfigurationsComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input() columns: TableColumn[] = [];
  protected readonly permissionsReference = PermissionsReference;
  private searchSubject = new Subject<string>();
  activeActions: any[] = [];

  baseColumns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "GL Account", field: "glAccount", width: "10ch" },
    { label: "Config Type", field: "configType", width: "8ch" },
    { label: "Module Type", field: "moduleTypeName", width: "10ch" },
    { label: "Currency", field: "currencyName", width: "10ch" },
    { label: "Subsidiary", field: "subsidiaryName", width: "12ch" }
  ];

  requestedByColumn = { label: "Requested By", field: "createdBy", width: "12ch" };
  approvedByColumn = { label: "Approved By", field: "verifiedBy", width: "8ch" };
  rejectionReasonColumn = { label: "Rejection Reason", field: "reason", width: "8ch" };
  statusColumn = { label: "Status", field: "status", type: "badge", width: "12ch" };

  getActiveActions() {
    return [
      {
        label: "View",
        icon: "visibility",
        permission: this.permissionsReference.VIEW_SETTLEMENT_GL,
        onClick: (row: any) => this.onView(row),
      },
      { label: 'Edit', icon: 'edit', 
        permission: this.permissionsReference.EDIT_SETTLEMENT_GL,
        onClick: (row: GLConfig) => this.openConfig('edit', row) },
    ];
  }

  getPendingActions() {
    return [
      ...this.getActiveActions(),
      { label: "Approve", icon: "check_circle", permission: this.permissionsReference.APPROVE_SETTLEMENT_GL, onClick: (row: GLConfig) => this.openMakerCheckerDialog(row, "APPROVE") },
      { label: "Reject", icon: "cancel", permission: this.permissionsReference.REJECT_SETTLEMENT_GL, onClick: (row: GLConfig) => this.openMakerCheckerDialog(row, "REJECT") },
    ];
  }

  filteredConfigs: GLConfig[] = [];
  activeConfigs: GLConfig[] = [];
  pendingConfigs: GLConfig[] = [];
  rejectedConfigs: GLConfig[] = [];

  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED';
  approvalStatusOptions = [
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING', name: 'PENDING' },
    { id: 'REJECTED', name: 'REJECTED' },
  ];

  dataSource: MatTableDataSource<GLConfig> = new MatTableDataSource<GLConfig>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<GLConfig>(true, []);
  isLoading = true;

  currentPage = 0;
  pageSize = 10;
  sortField = "id";
  totalElements = 0;
  totalApprovedCount = 0;
  totalPendingCount = 0;
  totalRejectedCount = 0;
  sortBy = "id";
  sortDirection = "desc";

  statusCards = [
    {
      key: 'APPROVED',
      title: 'Approved Configs',
      count: () => this.totalApprovedCount,
      icon: 'approved.svg'
    },
    {
      key: 'PENDING',
      title: 'Pending Approval',
      count: () => this.totalPendingCount,
      icon: 'pending.svg'
    },
    {
      key: 'REJECTED',
      title: 'Rejected Configs',
      count: () => this.totalRejectedCount,
      icon: 'rejected.svg'
    }
  ];

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) { }

  ngOnInit(): void {
    this.loadAllConfigs();
    this.onSearchConfigs();
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
    this.onApprovalStatusFilterChange(status);
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  loadAllConfigs(): void {
    this.isLoading = true;

    // Use current API from ConfigshandlerService
    const requests: Observable<any>[] = [
      this.configService.getSettlementGlConfigsByApprovalStatus('APPROVED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getSettlementGlConfigsByApprovalStatus('PENDING', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getSettlementGlConfigsByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
    ];

    requests[0].subscribe(res => { 
      this.activeConfigs = res.result?.data || res.content || []; 
      this.totalApprovedCount =res?.result?.totalElements ?? res?.result?.totalItems ?? this.activeConfigs.length;
      this.updateFilteredConfigs(); 
    });
    requests[1].subscribe(res => { 
      this.pendingConfigs = res.result?.data || res.content || []; 
      this.totalPendingCount =res?.result?.totalElements ?? res?.result?.totalItems ?? this.pendingConfigs.length;
      this.updateFilteredConfigs(); 
    });
    requests[2].subscribe(res => { 
      this.rejectedConfigs = res.result?.data || res.content || [];
      this.totalRejectedCount =res?.result?.totalElements ?? res?.result?.totalItems ?? this.rejectedConfigs.length; 
      this.updateFilteredConfigs(); this.isLoading = false; 
    });
  }

  onSearchConfigs(searchTerm?: string): void {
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
            this.loadAllConfigs();
            observer.complete();
          });
        }

        return this.configService.getSettlementGlConfigs(
          this.currentPage,
          this.pageSize,
          this.sortBy,
          this.sortDirection,
          term.trim()
        );
      })
    ).subscribe({
      next: (result: any) => {
        if (!result) return;
        
        const data = result.result?.data || result.content || [];
        this.activeConfigs = data.filter((g: any) => g.approvalStatus === 'APPROVED');
        this.pendingConfigs = data.filter((g: any) => g.approvalStatus === 'PENDING');
        this.rejectedConfigs = data.filter((g: any) => g.approvalStatus === 'REJECTED');

        this.totalApprovedCount = this.activeConfigs.length;
        this.totalPendingCount = this.pendingConfigs.length;
        this.totalRejectedCount = this.rejectedConfigs.length;
        
        this.updateFilteredConfigs();
        this.isLoading = false;
        this.notificationService.alertSuccess(result.message || 'Search completed');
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

  get totalItemsForSelectedStatus(): number {
    switch (this.selectedApprovalStatus) {
      case 'APPROVED':
        return this.totalApprovedCount;
      case 'PENDING':
        return this.totalPendingCount;
      case 'REJECTED':
        return this.totalRejectedCount;
      default:
        return 0;
    }
  }

  onApprovalStatusFilterChange(statusId: string): void {
    this.selectedApprovalStatus = statusId as any;

    this.updateColumnsForStatus(this.selectedApprovalStatus);

    switch (statusId) {
      case 'APPROVED':
        this.filteredConfigs = [...this.activeConfigs];
        this.activeActions = this.getActiveActions();
        break;
      case 'PENDING':
        this.filteredConfigs = [...this.pendingConfigs];
        this.activeActions = this.getPendingActions();
        break;
      case 'REJECTED':
        this.filteredConfigs = [...this.rejectedConfigs];
        this.activeActions = this.getActiveActions();
        break;
      default:
        this.filteredConfigs = [...this.activeConfigs, ...this.pendingConfigs, ...this.rejectedConfigs];
        this.activeActions = this.getActiveActions();
        break;
    }
  }

  updateColumnsForStatus(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
    switch (status) {
      case 'APPROVED':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;
      case 'PENDING':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.statusColumn];
        break;
      case 'REJECTED':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.rejectionReasonColumn, this.statusColumn];
        break;
      default:
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;
    }
  }

  updateFilteredConfigs(): void {
    this.onApprovalStatusFilterChange(this.selectedApprovalStatus || '');
  }

  openConfig(action: 'view' | 'edit', row: GLConfig) {
    if (action === 'view') {
        this.onView(row);
    } else {
      this.router.navigate(['/admin/configurations/settlement/gl-configs/edit', row.id]);
    }
  }

  addConfig(): void {
    this.router.navigate(['/admin/configurations/settlement/gl-configs/add']);
  }

  onPageChange(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadAllConfigs();
  }

  onSortChange(event: any): void {
    this.sortField = event.active;
    this.sortDirection = event.direction;
    this.loadAllConfigs();
  }

  onView(row: any) {
    this.router.navigate(["/admin/configurations/settlement/gl-configs/view", row.id]);
  }

  openMakerCheckerDialog(row: GLConfig, actionType: "APPROVE" | "REJECT") {
    const actionLabel = actionType === "APPROVE" ? "Approve Settlement GL Config" : "Reject Settlement GL Config";

    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: "1000px",
      maxWidth: "90vw",
      panelClass: "app-maker-checker-dialog",
      data: {
        title: actionLabel,
        subtitle: "Review details before confirming action",
        glAccount: row.glAccount, 
        moduleTypeName: row.moduleTypeName,
        currencyName: row.currencyName,
        status: row.status,
        configType: row.configType,
        subsidiaryName: row.subsidiaryName,
        preSelectedAction: actionType,

     onConfirm: (decision: 'VERIFIED' | 'REJECTED', reason?: string) => {
  let apiCall: Observable<any>;

  if (decision === 'VERIFIED' || decision === 'APPROVE' as any) {
    apiCall = this.configService.approveSettlementGlConfig(row.id!);
  } else {
    if (!reason?.trim()) {
      this.notificationService.alertError('Rejection reason is required');
      return;
    }
    apiCall = this.configService.rejectSettlementGlConfig(row.id!, reason.trim());
  }

  apiCall.subscribe({
    next: () => {
      const actionWord = (decision === 'VERIFIED' || decision === 'APPROVE' as any) ? 'approved' : 'rejected';
      this.notificationService.alertSuccess(
        `Settlement GL Config "${row.glAccount}" ${actionWord} successfully`
      );
      this.loadAllConfigs();
      dialogRef.close();
    },
    error: (err) => {
      const errorMsg = err.error?.message || 'Failed to process GL config';
      this.notificationService.alertError(errorMsg);
    }
  });
}
      }
    });
  }
}