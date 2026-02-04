import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface MoveFilesDialogData {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  showFileOption?: boolean;
  fileButtonText?: string;
  sourceType: string;
}

export interface MoveFilesDialogResult {
  confirmed: boolean;
  dateFrom?: string;
  dateTo?: string;
  moveType?: 'folder' | 'file';
}

@Component({
  selector: 'app-move-files-dialog',
  standalone: false,
  templateUrl: './move-files-dialog.component.html',
  styleUrls: ['./move-files-dialog.component.scss']
})
export class MoveFilesDialogComponent {
  selectedDate: Date = new Date();
  dateFrom: Date = new Date();
  dateTo: Date = new Date();
  maxDate: Date = new Date();


  constructor(
    public dialogRef: MatDialogRef<MoveFilesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: MoveFilesDialogData
  ) {}

  isDateValid(): boolean {
    if (this.data.sourceType === 'EMAIL') {
      return !!(this.dateFrom && this.dateTo && this.dateFrom <= this.dateTo);
    } else {
      return !!this.selectedDate;
    }
  }

  onCancel(): void {
    this.dialogRef.close({ confirmed: false });
  }

  onConfirmFolder(): void {
    if (!this.isDateValid()) {
      return;
    }

    this.dialogRef.close({
      confirmed: true,
      dateFrom: this.data.sourceType === 'EMAIL' 
        ? this.formatDateForInput(this.dateFrom) 
        : this.formatDateForInput(this.selectedDate),
      dateTo: this.data.sourceType === 'EMAIL' 
        ? this.formatDateForInput(this.dateTo) 
        : null,
      moveType: 'folder'
    });
  }

  onConfirmFile(): void {
    if (!this.isDateValid()) {
      return;
    }

    this.dialogRef.close({
      confirmed: true,
      dateFrom: this.data.sourceType === 'EMAIL' 
        ? this.formatDateForInput(this.dateFrom) 
        : this.formatDateForInput(this.selectedDate),
      dateTo: this.data.sourceType === 'EMAIL' 
        ? this.formatDateForInput(this.dateTo) 
        : null,
      moveType: 'file'
    });
  }

  // private formatDate(date: Date): string {
  //   if (!date) return '';
  //   const year = date.getFullYear();
  //   const month = String(date.getMonth() + 1).padStart(2, '0');
  //   const day = String(date.getDate()).padStart(2, '0');
  //   return `${year}-${month}-${day}`;
  // }


  formatDateForInput(date: Date | null): string {
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
}