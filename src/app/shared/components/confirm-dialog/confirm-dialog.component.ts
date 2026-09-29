import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface ConfirmDialogData {
  title?: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isWarning?: boolean;

  secondaryConfirmText?: string;
  tertiaryConfirmText?: string;

  confirmResult?: any;
  secondaryResult?: any;
  tertiaryResult?: any;
}

@Component({
  selector: 'app-confirm-dialog',
  templateUrl: './confirm-dialog.component.html',
  styleUrls: ['./confirm-dialog.component.scss'],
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

  isLoading = false;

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
      this.dialogRef.close(
        this.data.confirmResult ?? true
      );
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
      this.dialogRef.close(
        this.data.secondaryResult ?? 'secondary'
      );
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
      this.dialogRef.close(
        this.data.tertiaryResult ?? 'tertiary'
      );
    }
  }
}