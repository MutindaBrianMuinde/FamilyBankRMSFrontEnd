import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface ConfirmDialogData {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isWarning?: boolean;
  /** Optional third action (e.g. an alternate format/option) — button only renders when set. */
  secondaryConfirmText?: string;
  /** Optional fourth action — button only renders when set. */
  tertiaryConfirmText?: string;
}

@Component({
    selector: 'app-confirm-dialog',
    templateUrl: './confirm-dialog.component.html',
    styleUrls: ['./confirm-dialog.component.sass'],
    standalone: false
})
export class ConfirmDialogComponent {

  @Output() confirmed = new EventEmitter<void>();
  @Output() secondaryConfirmed = new EventEmitter<void>();
  @Output() tertiaryConfirmed = new EventEmitter<void>();

  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  isWarning: boolean;
  secondaryConfirmText?: string;
  tertiaryConfirmText?: string;
  isLoading: boolean = false;

  constructor(
    public dialogRef: MatDialogRef<ConfirmDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: ConfirmDialogData
  ) {
    this.title = data.title || 'Confirm';
    this.message = data.message;
    this.confirmText = data.confirmText || 'Yes';
    this.cancelText = data.cancelText || 'Cancel';
    this.isWarning = data.isWarning || false;
    this.secondaryConfirmText = data.secondaryConfirmText;
    this.tertiaryConfirmText = data.tertiaryConfirmText;
  }

  onCancel(): void {
    if (this.isLoading) {
      return;
    }
    this.dialogRef.close(false);
  }

  onConfirm(): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    if (this.confirmed.observers.length) {
      this.confirmed.emit();
    } else {
      this.dialogRef.close(true);
    }
  }

  onSecondaryConfirm(): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    if (this.secondaryConfirmed.observers.length) {
      this.secondaryConfirmed.emit();
    } else {
      this.dialogRef.close('secondary');
    }
  }

  onTertiaryConfirm(): void {
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    if (this.tertiaryConfirmed.observers.length) {
      this.tertiaryConfirmed.emit();
    } else {
      this.dialogRef.close('tertiary');
    }
  }

}
