import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ServiceService } from '../../services/service.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { HeaderAction } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
import { MatDialog } from '@angular/material/dialog';
import { RejectReasonDialogComponent } from './reject-reason-dialog.component';

interface ManualBatchTransaction {
  id: number;
  source?: string;
  glName?: string;
  rrn?: string;
  tranType?: string;
  tranAmount?: number | string;
  tranParticular?: string;
  status?: string;
  reconDate?: string;
  moduleTypeId?: number;
}

@Component({
  selector: 'app-view-transaction',
  standalone: false,
  templateUrl: './view-transaction.component.html',
  styleUrl: './view-transaction.component.sass'
})
export class ViewTransactionComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  batchId = '';
  isLoading = false;
  isSubmitting = false;
  transactions: ManualBatchTransaction[] = [];
  selectedTransactions: ManualBatchTransaction[] = [];
  tableHeaderActions: HeaderAction[] = [];
  requestMeta: any = null;
  transactionColumns = [
    { label: 'Select', field: 'select', type: 'checkbox', width: '6ch' },
    { label: '#', field: 'index', width: '5ch' },
    {
      label: 'Source',
      field: 'source',
      formatter: (row: ManualBatchTransaction) => String(row.source || '-').toUpperCase(),
      width: '10ch',
    },
    { label: 'GL Name', field: 'glName', width: '16ch' },
    { label: 'RRN', field: 'rrn', width: '16ch' },
    { label: 'Type', field: 'tranType', width: '10ch' },
    { label: 'Amount', field: 'tranAmount', width: '10ch' },
    { label: 'Particulars', field: 'tranParticular', width: '20ch' },
    { label: 'Status', field: 'status', type: 'badge', width: '10ch' },
    { label: 'Recon Date', field: 'reconDate', type: 'date', width: '10ch' },
  ];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private reconService: ServiceService,
    private notificationService: NotificationService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    this.batchId = this.route.snapshot.paramMap.get('batchId') || '';
    this.requestMeta = history.state?.request || null;
    if (!this.batchId) {
      this.notificationService.alertError('Batch id is missing');
      this.router.navigate(['users/manual-triggers']);
      return;
    }
    this.loadBatchTransactions();
  }

  private loadBatchTransactions(): void {
    this.isLoading = true;
    this.reconService.fetchManualMatchBatchTransactions(this.batchId).subscribe({
      next: (res) => {
        this.transactions = res?.entity || [];
        this.selectedTransactions = [];
        this.updateHeaderActions();
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        const errorMsg = err?.error?.message || 'Failed to load batch transactions';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  onSelectionChange(selectedRows: ManualBatchTransaction[]): void {
    this.selectedTransactions = (selectedRows || []).filter((row) => !this.isCheckboxDisabled(row));
    this.updateHeaderActions();
  }

  isCheckboxDisabled = (row: ManualBatchTransaction): boolean => {
    const requestStatus = String(this.requestMeta?.status || '').toUpperCase();
    if (!requestStatus) {
      return false;
    }
    return requestStatus !== 'PENDING';
  };

  approveSelected(): void {
    if (!this.selectedTransactions.length) {
      this.notificationService.alertError('Select at least one transaction to approve');
      return;
    }

    const selectedIds = this.selectedTransactions.map((tx) => Number(tx.id));
    const moduleTypeId = Number(this.selectedTransactions[0]?.moduleTypeId);
    this.isSubmitting = true;

    this.reconService.approveManualRequests(selectedIds, moduleTypeId).subscribe({
      next: () => {
        this.isSubmitting = false;
        this.notificationService.alertSuccess('Selected transactions approved successfully');
        this.loadBatchTransactions();
      },
      error: (err) => {
        this.isSubmitting = false;
        this.notificationService.alertError(err?.error?.message || 'Failed to approve selected transactions');
      },
    });
  }

  rejectSelected(): void {
    if (!this.selectedTransactions.length) {
      this.notificationService.alertError('Select at least one transaction to reject');
      return;
    }

    const dialogRef = this.dialog.open(RejectReasonDialogComponent, {
      width: '520px',
      maxWidth: '95vw',
      disableClose: true,
      data: {
        title: 'Reject Selected Transactions',
        subtitle: 'Provide a reason to continue.',
      },
    });

    dialogRef.afterClosed().subscribe((reason: string | null) => {
      if (!reason) {
        return;
      }

      const selectedIds = this.selectedTransactions.map((tx) => Number(tx.id));
      const moduleTypeId = Number(this.selectedTransactions[0]?.moduleTypeId);
      this.isSubmitting = true;

      this.reconService.rejectManualRequests(selectedIds, reason, moduleTypeId).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.notificationService.alertSuccess('Selected transactions rejected successfully');
          this.loadBatchTransactions();
        },
        error: (err) => {
          this.isSubmitting = false;
          this.notificationService.alertError(err?.error?.message || 'Failed to reject selected transactions');
        },
      });
    });
  }

  private updateHeaderActions(): void {
    if (!this.selectedTransactions.length) {
      this.tableHeaderActions = [];
      return;
    }

    this.tableHeaderActions = [
      {
        icon: 'check',
        tooltip: 'Approve Selected',
        permission: this.PermissionsReference.APPROVE_MANUAL_MATCHING,
        onClick: () => this.approveSelected(),
        disabled: () => this.isSubmitting || this.isLoading,
        className: 'border-[#00a5e4] text-[#00a5e4] hover:bg-[#00a5e4]/10',
      },
      {
        icon: 'close',
        tooltip: 'Reject Selected',
        permission: this.PermissionsReference.APPROVE_MANUAL_MATCHING,
        onClick: () => this.rejectSelected(),
        disabled: () => this.isSubmitting || this.isLoading,
        className: 'border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/10',
      },
    ];
  }

  cancel(): void {
    this.router.navigate(['users/manual-triggers']);
  }

}
