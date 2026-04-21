import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ServiceService } from '../../services/service.service';
import { NotificationService } from 'src/app/data/services/notification.service';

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
  tranType: string;
  tranAmount: string | number;
  tranParticular: string;
  status: string;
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
    if (checked) {
      this.selectedTransactionIds = new Set(this.transactions.map(tx => Number(tx.id)));
      return;
    }
    this.selectedTransactionIds.clear();
  }

  get allSelected(): boolean {
    return this.transactions.length > 0 && this.selectedTransactionIds.size === this.transactions.length;
  }

  onConfirm() {
    if (!this.transactions.length) return;
    const selectedIds = Array.from(this.selectedTransactionIds.values());
    if (selectedIds.length === 0) {
      this.notificationService.alertError('Select at least one transaction');
      return;
    }

    this.isLoading = true;

    if (this.decision === 'APPROVED') {
      this.reconService.approveManualRequests(selectedIds).subscribe({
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

      this.reconService.rejectManualRequests(selectedIds, reason).subscribe({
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
}
