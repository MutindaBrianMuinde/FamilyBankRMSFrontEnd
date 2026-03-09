import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ServiceService } from '../../services/service.service';
import { NotificationService } from 'src/app/data/services/notification.service';

export interface MakerCheckerData {
  title: string;
  subtitle: string;
  requestId: number;
  preSelectedAction: 'APPROVED' | 'REJECTED';
  onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => void;
}

interface TransactionPair {
  leftRrn: string;
  leftTranParticular: string;
  leftTranType: string;
  leftTranAmount: string;
  rightRrn: string;
  rightTranParticular: string;
  rightTranType: string;
  rightTranAmount: string;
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
  pair: TransactionPair | null = null;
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
    this.reconService.fetchPendingManualExecutions(0, 200).subscribe({
      next: (res) => {
        const allRequests = res.entity?.content || [];
        const request = allRequests.find(r => r.id === this.data.requestId);

        if (request) {
          this.pair = {
            leftRrn: request.leftRrn,
            leftTranParticular: request.leftTranParticular,
            leftTranType: request.leftTranType,
            leftTranAmount: request.leftTranAmount,
            rightRrn: request.rightRrn,
            rightTranParticular: request.rightTranParticular,
            rightTranType: request.rightTranType,
            rightTranAmount: request.rightTranAmount
          };
        }

        this.isLoading = false;
      },
      error: (err) => {
        console.error('Failed to load transactions:', err);
        this.isLoading = false;
      }
    });
  }

  onConfirm() {
    if (!this.pair) return;

    this.isLoading = true;

    if (this.decision === 'APPROVED') {
      this.reconService.approveManualRequest(this.data.requestId).subscribe({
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

      this.reconService.rejectManualRequest(this.data.requestId, reason).subscribe({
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
    if (!this.pair) return;
    this.data.onConfirm('APPROVED');
  }

  reject() {
    if (!this.pair) return;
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
