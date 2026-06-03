import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface RejectReasonDialogData {
  title?: string;
  subtitle?: string;
  label?: string;
  placeholder?: string;
}

@Component({
  selector: 'app-reject-reason-dialog',
  standalone: false,
  templateUrl: './reject-reason-dialog.component.html',
})
export class RejectReasonDialogComponent {
  reason = '';

  constructor(
    private dialogRef: MatDialogRef<RejectReasonDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: RejectReasonDialogData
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
