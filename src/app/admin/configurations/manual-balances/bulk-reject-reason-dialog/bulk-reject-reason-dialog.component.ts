import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface BulkRejectReasonDialogData {
  title?: string;
  subtitle?: string;
  label?: string;
  placeholder?: string;
  count?: number;
}

@Component({
  selector: 'app-bulk-reject-reason-dialog',
  standalone: false,
  templateUrl: './bulk-reject-reason-dialog.component.html',
})
export class BulkRejectReasonDialogComponent {
  reason = '';

  constructor(
    private dialogRef: MatDialogRef<BulkRejectReasonDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: BulkRejectReasonDialogData,
  ) {}

  onCancel(): void {
    this.dialogRef.close(null);
  }

  onConfirm(): void {
    const trimmedReason = this.reason.trim();
    if (!trimmedReason) {
      return;
    }
    this.dialogRef.close(trimmedReason);
  }
}
