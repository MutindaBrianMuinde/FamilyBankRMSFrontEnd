import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface ConfirmDialogData {
  title?: string;           // Dialog header
  message: string;          // Dialog message
  confirmText?: string;     // Text for confirm button
  cancelText?: string;      // Text for cancel button
  isWarning?: boolean;      // Optional styling for warning (e.g., red confirm button)
}

@Component({
    selector: 'app-confirm-dialog',
    templateUrl: './confirm-dialog.component.html',
    styleUrls: ['./confirm-dialog.component.sass'],
    standalone: false
})
export class ConfirmDialogComponent {

  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  isWarning: boolean;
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
  }

  onCancel(): void {
    this.dialogRef.close(false);
  }

  onConfirm(): void {
    this.isLoading = true;
    this.dialogRef.close(true);
  }

}
