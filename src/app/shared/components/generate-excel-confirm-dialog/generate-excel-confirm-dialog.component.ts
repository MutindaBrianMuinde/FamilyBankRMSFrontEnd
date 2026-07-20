import { Component, EventEmitter, Inject, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface ConfirmDialogData {
  title?: string;           
  message: string;          
  confirmText?: string;     
  cancelText?: string;     
  isWarning?: boolean;      
}

@Component({
  selector: 'app-generate-excel-confirm-dialog',
  standalone: false,
  templateUrl: './generate-excel-confirm-dialog.component.html',
  styleUrl: './generate-excel-confirm-dialog.component.sass',
})
export class GenerateExcelConfirmDialogComponent {

  @Output() confirmed = new EventEmitter<void>();

  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  isWarning: boolean;
  isLoading: boolean = false;

  constructor(
    public dialogRef: MatDialogRef<GenerateExcelConfirmDialogComponent>,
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
    if (this.isLoading) {
      return;
    }
    this.isLoading = true;
    this.dialogRef.disableClose = false;
    if (this.confirmed.observers.length) {
      this.confirmed.emit();
    } else {
      this.dialogRef.close(true);
    }
  }

}
