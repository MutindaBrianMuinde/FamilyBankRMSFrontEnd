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
import { ConfigshandlerService, GlSearchResult } from "../services/configshandler.service";
import { MakerCheckerComponent } from "src/app/shared/components/maker-checker/maker-checker.component";
import { Observable } from "rxjs";
import { ViewGlMaintenanceComponent } from "./view-gl-maintenance/view-gl-maintenance.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ModuleTypeImportDialogComponent } from "../module-types/module-type-import-dialog/module-type-import-dialog.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";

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
  protected readonly PermissionsReference = PermissionsReference;
  private searchSubject = new Subject<string>();
  private searchValue = '';
  activeActions: any[] = [];
  baseColumns = [
    { label: "#", field: "index", width: "5ch" },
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
        permission: this.PermissionsReference.VIEW_GL_MAINTENANCE,
        onClick: (row: any) => this.onView(row),
      },
      {
        label: "Export",
        icon: "file_download",
        permission: this.PermissionsReference.EXPORT_GL_MAINTENANCE,
        onClick: (row: GLAccount) => this.exportGlConfiguration(row),
      },
      {
        label: 'Edit',
        icon: 'edit',
        permission: this.PermissionsReference.EDIT_GL_MAINTENANCE,
        onClick: (row: GLAccount) => this.openGL('edit', row)
      },
    ];
  }

  getPendingActions() {
    return [
      ...this.getActiveActions(),
      {
        label: "Approve",
        icon: "check_circle",
        permission: this.PermissionsReference.APPROVE_GL_MAINTENANCE,
        onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "APPROVE")
      },
      {
        label: "Reject",
        icon: "cancel",
        permission: this.PermissionsReference.REJECT_GL_MAINTENANCE,
        onClick: (row: GLAccount) => this.openMakerCheckerDialog(row, "REJECT")
      },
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
  pageSize = 10;
  sortField = "glName";
  sortBy = "id";
  sortDirection = "desc";
  totalElements = 0;
  totalApprovedCount = 0;
  totalPendingCount = 0;
  totalRejectedCount = 0;

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private snackbar: SnackbarService
  ) { }

  statusCards = [
    {
      key: 'APPROVED',
      title: 'Approved GLs',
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
      title: 'Rejected GLs',
      count: () => this.totalRejectedCount,
      icon: 'rejected.svg'
    }
  ];

  ngOnInit(): void {
    this.loadAllGLAccounts();
    this.onSearchGLs();

  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
    this.onApprovalStatusFilterChange(status);
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  getCurrencyDisplay(gl: any): string {
    if (!gl.currencyNames?.length) {
      return '-';
    }

    const currencies = gl.currencyNames;

    return currencies.length === 1
      ? currencies[0]
      : `${currencies[0]} +${currencies.length - 1}`;
  }

  loadAllGLAccounts(): void {
    this.isLoading = true;
    const requests: Observable<any>[] = [
      this.configService.getGLAccountsByApprovalStatus('APPROVED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getGLAccountsByApprovalStatus('PENDING', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.configService.getGLAccountsByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
    ];
    requests[0].subscribe(res => {
      // this.activeGLs = res.result?.data || res.result?.content || res;
      this.activeGLs = (res.result?.data || res.result?.content || res).map(gl => ({
        ...gl,
        currencyName: this.getCurrencyDisplay(gl)
      }));
      this.totalApprovedCount = res.result?.totalElements ?? res.result?.totalItems ?? this.activeGLs.length;
      this.updateFilteredGLs();
      console.log(res);
    });
    requests[1].subscribe(res => {
      // this.pendingGLs = res.result?.data || res.result?.content || res;
      this.pendingGLs = (res.result?.data || res.result?.content || res).map(gl => ({
        ...gl,
        currencyName: this.getCurrencyDisplay(gl)
      }));
      this.totalPendingCount = res.result?.totalElements ?? res.result?.totalItems ?? this.pendingGLs.length;
      this.updateFilteredGLs();
    });
    requests[2].subscribe(res => {
      // this.rejectedGLs = res.result?.data || res.result?.content || res;
      this.rejectedGLs = (res.result?.data || res.result?.content || res).map(gl => ({
        ...gl,
        currencyName: this.getCurrencyDisplay(gl)
      }));
      this.totalRejectedCount = res.result?.totalElements ?? res.result?.totalItems ?? this.rejectedGLs.length;
      this.updateFilteredGLs();
      this.isLoading = false;
    });
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadAllGLAccounts();
  }


  onSearchGLs(searchTerm?: string): void {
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
            this.loadAllGLAccounts();
            observer.complete();
          });
        }



        return this.configService.searchAllGlmaintenance({
          page: this.currentPage,
          size: this.pageSize,
          sortBy: this.sortBy,
          direction: this.sortDirection,
          searchValue: term.trim()
        });
      })
    ).subscribe({
      next: (result: GlSearchResult) => {
        if (!result) return; //guard for above complete() path
        this.activeGLs = result.data.filter(g => g.approvalStatus === 'APPROVED');
        this.pendingGLs = result.data.filter(g => g.approvalStatus === 'PENDING');
        this.rejectedGLs = result.data.filter(g => g.approvalStatus === 'REJECTED');

        this.totalApprovedCount = this.activeGLs.length;
        this.totalPendingCount = this.pendingGLs.length;
        this.totalRejectedCount = this.rejectedGLs.length;

        this.updateFilteredGLs();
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

  onImportGlConfiguration(): void {
    this.configService.getAllModuleTypes(0, 1000, 'moduleName', 'asc').subscribe({
      next: (moduleTypes) => {
        const dialogRef = this.dialog.open(ModuleTypeImportDialogComponent, {
          width: '560px',
          panelClass: 'app-confirm-dialog',
          data: {
            mode: 'gl',
            title: 'Import GL Configuration',
            hint: 'Upload a GL-only export file, then choose the module it should be created under.',
            moduleTypes: moduleTypes.map((module: any) => ({
              id: module.id,
              name: module.moduleName || module.name
            }))
          }
        });

        dialogRef.afterClosed().subscribe((result: any) => {
          if (!result?.payload || !result?.moduleTypeId) {
            return;
          }

          this.configService.importGlConfiguration(result.moduleTypeId, result.payload).subscribe({
            next: (res: any) => {
              this.snackbar.alertSuccess(res?.message || 'GL import completed successfully');
              this.loadAllGLAccounts();
            },
            error: (err) => {
              this.snackbar.alertError(err?.error?.message || err?.message || 'GL import failed');
            }
          });
        });
      },
      error: () => {
        this.snackbar.alertError('Failed to load module types for import');
      }
    });
  }

  exportGlConfiguration(gl: GLAccount): void {
    if (!gl.id) {
      return;
    }

    this.configService.exportGlConfiguration(gl.id).subscribe({
      next: (response: any) => {
        const payload = response?.entity ?? response ?? {};
        const glName = (payload?.export_meta?.gl_name ?? gl.glName ?? 'gl')
          .toString()
          .trim()
          .replace(/\s+/g, '_');
        const fileName = `${glName}_export.json`;
        const content = JSON.stringify(payload, null, 2);
        const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.click();
        window.URL.revokeObjectURL(url);
        this.snackbar.alertSuccess('GL export generated successfully');
      },
      error: (err) => {
        this.snackbar.alertError(err?.error?.message || err?.message || 'Failed to export GL configuration');
      }
    });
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

  onView(row: any) {
    console.log('Navigating to view gl accounts...', row);
    const moduleTypeId = Number(row.moduleTypeId)
    this.router.navigate(["/admin/configurations/gl-maintenance/view", row.id], {
      queryParams: {
        moduleTypeId: moduleTypeId,
      }
    });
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
        status: row.status,
        preSelectedAction: actionType,
        fields: [
          { label: 'GL Name', value: row.glName },
          { label: 'GL Number', value: row.glNumber },
          { label: 'Statement Account No.', value: row.statementAccountNumber },
          { label: 'Module Type', value: row.moduleTypeName },
          { label: 'Currency', value: row.currencyName },
        ],
        onConfirm: (decision: 'VERIFIED' | 'REJECTED', reason?: string) => {
          let apiCall: Observable<any>;

          if (decision === 'VERIFIED' || decision === 'APPROVE' as any) {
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
              const actionWord = (decision === 'VERIFIED' || decision === 'APPROVE' as any) ? 'approved' : 'rejected';
              this.notificationService.alertSuccess(`GL Account "${row.glName}" ${actionWord} successfully`);
              this.loadAllGLAccounts();
              dialogRef.close();
            },
            error: (err) => {
              const errorMsg = err.error?.message || `Failed to process GL account`;
              this.notificationService.alertError(errorMsg);
            }
          });
        }
      }
    });
  }
}
