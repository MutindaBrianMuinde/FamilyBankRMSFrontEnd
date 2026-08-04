import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { HttpParams } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { MakerCheckerComponent } from 'src/app/shared/components/maker-checker/maker-checker.component';
import { HeaderAction, ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
import { BulkRejectReasonDialogComponent } from './bulk-reject-reason-dialog/bulk-reject-reason-dialog.component';
import { ServiceService } from '../../../users/services/service.service';
import {
  ManualBalancePagedResult,
  ManualBalanceRecord,
  ManualBalancesService,
} from '../manual-balances.service';

@Component({
  selector: 'app-manual-balances',
  standalone: false,
  templateUrl: './manual-balances.component.html',
  styleUrls: ['./manual-balances.component.sass'],
})
export class ManualBalancesComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;

  balances: ManualBalanceRecord[] = [];
  approvedBalances: ManualBalanceRecord[] = [];
  pendingBalances: ManualBalanceRecord[] = [];
  rejectedBalances: ManualBalanceRecord[] = [];
  approvedCount = 0;
  pendingCount = 0;
  rejectedCount = 0;
  isLoading = true;

  pageIndex = 0;
  pageSize = 10;
  sortBy = 'id';
  direction = 'desc';
  totalItems = 0;
  activeActions: any[] = [];
  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED';
  selectedModuleTypeId: number | null = null;
  searchTerm = '';
  private searchSubject = new Subject<string>();

  selectedBalances: ManualBalanceRecord[] = [];
  tableHeaderActions: HeaderAction[] = [];
  isBulkSubmitting = false;

  checkboxColumn = { label: 'Select', field: 'select', type: 'checkbox', width: '6ch' };

  baseColumns = [
    { label: '#', field: 'index', width: '5ch' },
    { label: 'GL Account', field: 'glAccount', width: '10ch' },
    { label: 'GL Name', field: 'glName', width: '14ch' },
    { label: 'Module', field: 'moduleName', width: '12ch' },
    {
      label: 'Source Type',
      field: 'sourceType',
      formatter: (row: ManualBalanceRecord) =>
        String(row.sourceType === 'OTHER' ? row.customSource || 'OTHER' : row.sourceType).toUpperCase(),
      width: '12ch',
    },
    { label: 'Recon Date', field: 'reconDate', type: 'date', width: '10ch' },
    { label: 'Opening Balance', field: 'openingBalance', width: '10ch' },
    { label: 'Closing Balance', field: 'closingBalance', width: '10ch' },
    // {
    //   label: 'Session',
    //   field: 'sessionName',
    //   formatter: (row: ManualBalanceRecord) => row.sessionName || 'N/A',
    //   width: '8ch',
    // },
    {
      label: 'Branch',
      field: 'branchName',
      formatter: (row: ManualBalanceRecord) => row.branchName || 'N/A',
      width: '10ch',
    },
    {
      label: 'Currency',
      field: 'currencyName',
      formatter: (row: ManualBalanceRecord) => row.currencyName || 'N/A',
      width: '8ch',
    },
  ];
  requestedByColumn = { label: 'Requested By', field: 'createdBy', width: '12ch' };
  approvedByColumn = { label: 'Approved By', field: 'verifiedBy', width: '12ch' };
  rejectionReasonColumn = { label: 'Rejection Reason', field: 'reason', width: '16ch' };
  statusColumn = { label: 'Status', field: 'status', type: 'badge', width: '8ch' };
  columns: any[] = [];

  statusCards = [
    {
      key: 'PENDING' as const,
      title: 'Pending Approval',
      count: () => this.pendingCount,
      icon: 'pending.svg',
    },
    {
      key: 'APPROVED' as const,
      title: 'Approved Balances',
      count: () => this.approvedCount,
      icon: 'approved.svg',
    },
    {
      key: 'REJECTED' as const,
      title: 'Rejected Balances',
      count: () => this.rejectedCount,
      icon: 'rejected.svg',
    },
  ];
  moduleTypeOptions: ModuleTypeOption[] = [];

  constructor(
    private manualBalancesService: ManualBalancesService,
    private notificationService: NotificationService,
    private dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
    private reconService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.loadModuleTypes();
    this.loadBalances();

    this.searchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe((term) => {
      this.searchTerm = term;
      this.pageIndex = 0;
      this.clearSelection();
      this.loadBalances();
    });
  }

  // Same policy-filtered mechanism used by initiate-recon/reconciliation-dashboard
  // (reconService.fetchModules with returnAccessibleModulesOnly=true), so the module dropdown
  // here only ever offers modules the current user has policy access to, instead of every module.
  private loadModuleTypes(): void {
    const params = new HttpParams()
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', 'moduleName')
      .set('direction', 'asc');

    this.reconService.fetchModules(params, true).subscribe({
      next: (response: any) => {
        const data = response?.result?.data || response?.data || response || [];
        this.moduleTypeOptions = (Array.isArray(data) ? data : [])
          .filter((item: any) => item.status === true)
          .map((item: any) => ({
            id: item.id,
            name: item.moduleName || item.name,
          }));
      },
      error: () => {
        this.notificationService.alertError('Failed to load module types');
      },
    });
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  onSearch(searchTerm: string): void {
    this.searchSubject.next(searchTerm);
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.selectedModuleTypeId = moduleTypeId;
    this.pageIndex = 0;
    this.clearSelection();
    this.loadBalances();
  }

  loadBalances(): void {
    this.isLoading = true;
    this.manualBalancesService
      .getManualBalancesByApprovalStatus(
        this.selectedApprovalStatus,
        this.pageIndex,
        this.pageSize,
        this.sortBy,
        this.direction,
        this.selectedModuleTypeId,
        this.searchTerm,
      )
      .subscribe({
        next: (response: ManualBalancePagedResult) => {
          this.balances = response.data;
          this.totalItems = response.totalItems;
          this.updateColumnsForStatus(
            this.selectedApprovalStatus,
            this.shouldShowSessionColumn(this.balances),
          );
          this.loadStatusSnapshots();
        },
        error: (error) => {
          this.notificationService.alertError(error?.error?.message || 'Failed to load manual balances');
          this.isLoading = false;
        },
      });
  }

  onPaginationChange(event: { pageNumber: number; pageSize: number }): void {
    this.pageIndex = event.pageNumber;
    this.pageSize = event.pageSize;
    this.clearSelection();
    this.loadBalances();
  }

  onApprovalStatusFilterChange(status: 'APPROVED' | 'PENDING' | 'REJECTED'): void {
    this.selectedApprovalStatus = status;
    this.pageIndex = 0;
    this.clearSelection();
    this.updateColumnsForStatus(status);
    this.activeActions = status === 'PENDING' ? this.getPendingActions() : this.getStandardActions();
    this.loadBalances();
  }

  onSelectionChange(selectedRows: ManualBalanceRecord[]): void {
    this.selectedBalances = selectedRows || [];
    this.updateHeaderActions();
  }

  bulkApproveSelected(): void {
    if (!this.selectedBalances.length) {
      this.notificationService.alertError('Select at least one balance to approve');
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Approve Selected Manual Balances',
        message: `Are you sure you want to approve ${this.selectedBalances.length} selected manual balance(s)?`,
        confirmText: 'Approve',
        cancelText: 'Cancel',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      const selectedIds = this.selectedBalances.map((balance) => Number(balance.id));
      this.isBulkSubmitting = true;

      this.manualBalancesService.bulkApproveManualBalances(selectedIds).subscribe({
        next: (response) => {
          this.isBulkSubmitting = false;
          this.notificationService.alertSuccess(response?.message || 'Selected balances approved successfully');
          this.clearSelection();
          this.loadBalances();
        },
        error: (error) => {
          this.isBulkSubmitting = false;
          this.notificationService.alertError(error?.error?.message || 'Failed to approve selected balances');
        },
      });
    });
  }

  bulkRejectSelected(): void {
    if (!this.selectedBalances.length) {
      this.notificationService.alertError('Select at least one balance to reject');
      return;
    }

    const dialogRef = this.dialog.open(BulkRejectReasonDialogComponent, {
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
      data: {
        title: 'Reject Selected Manual Balances',
        count: this.selectedBalances.length,
      },
    });

    dialogRef.afterClosed().subscribe((reason: string | null) => {
      if (!reason) {
        return;
      }

      const selectedIds = this.selectedBalances.map((balance) => Number(balance.id));
      this.isBulkSubmitting = true;

      this.manualBalancesService.bulkRejectManualBalances(selectedIds, reason).subscribe({
        next: (response) => {
          this.isBulkSubmitting = false;
          this.notificationService.alertSuccess(response?.message || 'Selected balances rejected successfully');
          this.clearSelection();
          this.loadBalances();
        },
        error: (error) => {
          this.isBulkSubmitting = false;
          this.notificationService.alertError(error?.error?.message || 'Failed to reject selected balances');
        },
      });
    });
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED'): void {
    this.onApprovalStatusFilterChange(status);
  }

  addManualBalance(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  bulkUpload(): void {
    this.router.navigate(['bulk-upload'], { relativeTo: this.route });
  }

  viewBalance(row: ManualBalanceRecord): void {
    this.router.navigate(['view', row.id], { relativeTo: this.route });
  }

  editBalance(row: ManualBalanceRecord): void {
    this.router.navigate(['edit', row.id], { relativeTo: this.route });
  }

  deleteBalance(row: ManualBalanceRecord): void {
    const sourceLabel =
      row.sourceType === 'OTHER' ? row.customSource || 'OTHER' : row.sourceType;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Delete Manual Balance',
        message: `Are you sure you want to delete the manual balance for "${row.glName}" with source "${String(sourceLabel).toUpperCase()}"?`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.manualBalancesService.deleteManualBalance(row.id).subscribe({
        next: () => {
          this.notificationService.alertSuccess('Manual balance deleted successfully');
          this.loadBalances();
        },
        error: (error) => {
          this.notificationService.alertError(error?.error?.message || 'Failed to delete manual balance');
        },
      });
    });
  }

  openMakerCheckerDialog(row: ManualBalanceRecord, actionType: 'APPROVE' | 'REJECT'): void {
    const sourceLabel =
      row.sourceType === 'OTHER' ? row.customSource || 'OTHER' : row.sourceType;
    const actionLabel = actionType === 'APPROVE' ? 'Approve Manual Balance' : 'Reject Manual Balance';

    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: '1000px',
      maxWidth: '90vw',
      panelClass: 'app-maker-checker-dialog',
      data: {
        title: actionLabel,
        subtitle: 'Review manual balance details before confirming action',
        glName: row.glName,
        glNumber: row.glAccount,
        glAccount: row.glAccount,
        statementAccountNumber: '',
        moduleTypeName: row.moduleName,
        currencyName: '',
        status: row.status,
        preSelectedAction: actionType,
        configType: 'Manual Balance',
        extraFields: [
          { label: 'Recon Date', value: row.reconDate || '' },
          { label: 'Source', value: String(sourceLabel).toUpperCase() },
          { label: 'Session', value: row.sessionName || 'N/A' },
          { label: 'Branch', value: row.branchName || 'N/A' },
          { label: 'Currency', value: row.currencyName || 'N/A' },
          { label: 'Opening Balance', value: String(row.openingBalance ?? 'N/A') },
          { label: 'Closing Balance', value: String(row.closingBalance ?? 'N/A') },
        ],
        onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => {
          let apiCall: Observable<any>;

          if (decision === 'APPROVE') {
            apiCall = this.manualBalancesService.approveManualBalance(row.id);
          } else {
            if (!reason?.trim()) {
              this.notificationService.alertError('Rejection reason is required');
              return;
            }
            apiCall = this.manualBalancesService.rejectManualBalance(row.id, reason.trim());
          }

          apiCall.subscribe({
            next: () => {
              this.notificationService.alertSuccess(
                `Manual balance "${row.glName}" ${decision.toLowerCase()}d successfully`,
              );
              this.loadBalances();
              dialogRef.close();
            },
            error: (err) => {
              const errorMsg = err.error?.message || `Failed to ${decision.toLowerCase()} manual balance`;
              this.notificationService.alertError(errorMsg);
            },
          });
        },
      },
    });
  }

  private shouldShowSessionColumn(rows: ManualBalanceRecord[]): boolean {
    return rows.some((row) => this.hasSessionName(row));
  }

  private hasSessionName(row: ManualBalanceRecord): boolean {
    return typeof row.sessionName === 'string'
      ? row.sessionName.trim().length > 0
      : !!row.sessionName;
  }

  private loadStatusSnapshots(): void {
    this.manualBalancesService
      .getManualBalancesByApprovalStatus('APPROVED', 0, this.pageSize, this.sortBy, this.direction)
      .subscribe({
        next: (response) => {
          this.approvedBalances = response.data;
          this.approvedCount = response.totalItems;
        },
      });

    this.manualBalancesService
      .getManualBalancesByApprovalStatus('PENDING', 0, this.pageSize, this.sortBy, this.direction)
      .subscribe({
        next: (response) => {
          this.pendingBalances = response.data;
          this.pendingCount = response.totalItems;
        },
      });

    this.manualBalancesService
      .getManualBalancesByApprovalStatus('REJECTED', 0, this.pageSize, this.sortBy, this.direction)
      .subscribe({
        next: (response) => {
          this.rejectedBalances = response.data;
          this.rejectedCount = response.totalItems;
          this.activeActions =
            this.selectedApprovalStatus === 'PENDING' ? this.getPendingActions() : this.getStandardActions();
          this.isLoading = false;
        },
        error: () => {
          this.isLoading = false;
        },
      });
  }

  private getStandardActions() {
    return [
      {
        label: 'View',
        icon: 'visibility',
        permission: this.PermissionsReference.VIEW_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.viewBalance(row),
      },
      {
        label: 'Edit',
        icon: 'edit',
        permission: this.PermissionsReference.EDIT_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.editBalance(row),
      },
      {
        label: 'Delete',
        icon: 'delete',
        color: 'warn',
        permission: this.PermissionsReference.DELETE_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.deleteBalance(row),
      },
    ];
  }

  private getPendingActions() {
    return [
      {
        label: 'View',
        icon: 'visibility',
        permission: this.PermissionsReference.VIEW_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.viewBalance(row),
      },
      {
        label: 'Edit',
        icon: 'edit',
        permission: this.PermissionsReference.EDIT_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.editBalance(row),
      },
      {
        label: 'Approve',
        icon: 'check_circle',
        permission: this.PermissionsReference.APPROVE_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.openMakerCheckerDialog(row, 'APPROVE'),
      },
      {
        label: 'Reject',
        icon: 'cancel',
        permission: this.PermissionsReference.REJECT_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.openMakerCheckerDialog(row, 'REJECT'),
      },
      {
        label: 'Delete',
        icon: 'delete',
        color: 'warn',
        permission: this.PermissionsReference.DELETE_MANUAL_BALANCE,
        onClick: (row: ManualBalanceRecord) => this.deleteBalance(row),
      },
    ];
  }

  private updateColumnsForStatus(
    status: 'APPROVED' | 'PENDING' | 'REJECTED',
    showSession = false,
  ): void {
    let columns: any[] = [];

    switch (status) {
      case 'APPROVED':
        columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;
      case 'PENDING':
        columns = [this.checkboxColumn, ...this.baseColumns, this.requestedByColumn, this.statusColumn];
        break;
      case 'REJECTED':
        columns = [
          ...this.baseColumns,
          this.requestedByColumn,
          this.approvedByColumn,
          this.rejectionReasonColumn,
          this.statusColumn,
        ];
        break;
    }

    if (showSession) {
      const sessionColumn = {
        label: 'Session',
        field: 'sessionName',
        formatter: (row: ManualBalanceRecord) => row.sessionName || 'N/A',
        width: '8ch',
      };
      const branchIndex = columns.findIndex((column) => column.field === 'branchName');

      if (branchIndex >= 0) {
        columns.splice(branchIndex, 0, sessionColumn);
      } else {
        columns.push(sessionColumn);
      }
    }

    this.columns = columns;
  }

  private updateHeaderActions(): void {
    if (!this.selectedBalances.length || this.selectedApprovalStatus !== 'PENDING') {
      this.tableHeaderActions = [];
      return;
    }

    this.tableHeaderActions = [
      {
        icon: 'check_circle',
        tooltip: 'Approve Selected',
        permission: this.PermissionsReference.APPROVE_MANUAL_BALANCE,
        onClick: () => this.bulkApproveSelected(),
        disabled: () => this.isBulkSubmitting,
        className: 'border-[#00a5e4] text-[#00a5e4] hover:bg-[#00a5e4]/10',
      },
      {
        icon: 'cancel',
        tooltip: 'Reject Selected',
        permission: this.PermissionsReference.REJECT_MANUAL_BALANCE,
        onClick: () => this.bulkRejectSelected(),
        disabled: () => this.isBulkSubmitting,
        className: 'border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/10',
      },
    ];
  }

  private clearSelection(): void {
    this.selectedBalances = [];
    this.tableHeaderActions = [];
  }
}
