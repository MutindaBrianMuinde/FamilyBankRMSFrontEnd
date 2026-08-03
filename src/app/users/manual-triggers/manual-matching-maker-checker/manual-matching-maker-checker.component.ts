import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ServiceService } from '../../services/service.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';

export interface MakerCheckerData {
  title: string;
  subtitle: string;
  requestId: number;
  batchId?: string;
  preSelectedAction: 'APPROVED' | 'REJECTED';
  onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => void;
}

interface BatchTransaction {
  id: number;
  rrn: string;
  source: string;
  glName?: string;
  tranType: string;
  tranAmount: string | number;
  tranParticular: string;
  status: string;
  moduleTypeId?: number;
}

@Component({
  selector: 'app-manual-matching-maker-checker',
  standalone: false,
  templateUrl: './manual-matching-maker-checker.component.html',
  styleUrl: './manual-matching-maker-checker.component.sass'
})
export class ManualMatchingMakerCheckerComponent implements OnInit {
  form: FormGroup;
  decision: 'APPROVED' | 'REJECTED';
  transactions: BatchTransaction[] = [];
  searchTerm = '';
  selectedTransactionIds = new Set<number>();
  isLoading = false;
  title: string;
  subtitle?: string;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: MakerCheckerData,
    private dialogRef: MatDialogRef<ManualMatchingMakerCheckerComponent>,
    private fb: FormBuilder,
    private reconService: ServiceService,
    private notificationService: NotificationService,
  ) {
    this.title = data.title;
    this.subtitle = data.subtitle;
    this.decision = data.preSelectedAction;
    this.form = this.fb.group({
      reason: ['', Validators.required]
    });
    if (this.decision === 'REJECTED') {
      this.form.controls.reason.setValidators([Validators.required]);
    }
  }

  ngOnInit(): void {
    this.loadTransactions();
  }

  loadTransactions() {
    this.isLoading = true;
    if (!this.data.batchId) {
      this.isLoading = false;
      return;
    }

    this.reconService.fetchManualMatchBatchTransactions(this.data.batchId).subscribe({
      next: (res) => {
        this.transactions = res?.entity || [];
        this.selectedTransactionIds = new Set(this.transactions.map(tx => Number(tx.id)));
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load transactions:', err);
        this.isLoading = false;
      }
    });
  }

  isSelected(id: number): boolean {
    return this.selectedTransactionIds.has(Number(id));
  }

  toggleSelection(transactionId: number): void {
    const id = Number(transactionId);
    if (this.selectedTransactionIds.has(id)) {
      this.selectedTransactionIds.delete(id);
    } else {
      this.selectedTransactionIds.add(id);
    }
  }

  toggleSelectAll(checked: boolean): void {
    const scope = this.filteredTransactions;
    if (checked) {
      scope.forEach((tx) => this.selectedTransactionIds.add(Number(tx.id)));
      return;
    }
    scope.forEach((tx) => this.selectedTransactionIds.delete(Number(tx.id)));
  }

  get allSelected(): boolean {
    const scope = this.filteredTransactions;
    return scope.length > 0 && scope.every((tx) => this.selectedTransactionIds.has(Number(tx.id)));
  }

  get filteredTransactions(): BatchTransaction[] {
    const term = (this.searchTerm || '').trim().toLowerCase();
    if (!term) {
      return this.transactions;
    }

    const normalizedTerm = this.normalizeAmountText(term);

    return this.transactions.filter((tx) => {
      const amountRaw = tx.tranAmount ?? '';
      const amountText = String(amountRaw).toLowerCase();
      const normalizedAmount = this.normalizeAmountText(amountText);

      return String(tx.id).includes(term) ||
        (tx.source || '').toLowerCase().includes(term) ||
        (tx.glName || '').toLowerCase().includes(term) ||
        (tx.rrn || '').toLowerCase().includes(term) ||
        (tx.tranType || '').toLowerCase().includes(term) ||
        (tx.tranParticular || '').toLowerCase().includes(term) ||
        (tx.status || '').toLowerCase().includes(term) ||
        amountText.includes(term) ||
        normalizedAmount.includes(normalizedTerm);
    });
  }

  onConfirm() {
    if (!this.transactions.length) return;
    const selectedIds = Array.from(this.selectedTransactionIds.values());
    if (selectedIds.length === 0) {
      this.notificationService.alertError('Select at least one transaction');
      return;
    }

    this.isLoading = true;
    const moduleTypeId = Number(this.transactions[0]?.moduleTypeId);

    if (this.decision === 'APPROVED') {
      this.reconService.approveManualRequests(selectedIds, moduleTypeId).subscribe({
        next: (res) => {
          this.isLoading = false;
          this.notificationService.alertSuccess('Request approved successfully');
          this.data.onConfirm('APPROVED');
        },
        error: (err) => {
          this.isLoading = false;
          const errorMsg = err.error?.message || 'Approval failed';
          this.notificationService.alertError(errorMsg);
        }
      });
    } else {
      if (this.form.invalid) {
        this.form.markAllAsTouched();
        this.isLoading = false;
        return;
      }

      const reason = this.form.value.reason;

      this.reconService.rejectManualRequests(selectedIds, reason, moduleTypeId).subscribe({
        next: (res) => {
          this.isLoading = false;
          this.notificationService.alertSuccess('Request rejected successfully');
          this.data.onConfirm('REJECTED', reason);
        },
        error: (err) => {
          this.isLoading = false;
          const errorMsg = err.error?.message || 'Rejection failed';
          this.notificationService.alertError(errorMsg);
        }
      });
    }
  }
  approve() {
    if (!this.transactions.length) return;
    this.data.onConfirm('APPROVED');
  }

  reject() {
    if (!this.transactions.length) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.data.onConfirm('REJECTED', this.form.value.reason);
  }

  cancel() {
    this.dialogRef.close();
  }

  formatAmount(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }

    const normalized = Number(String(value).replace(/,/g, '').trim());
    if (Number.isNaN(normalized)) {
      return String(value);
    }

    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(normalized);
  }

  private normalizeAmountText(value: string): string {
    return (value || '').replace(/,/g, '').trim();
  }
}
