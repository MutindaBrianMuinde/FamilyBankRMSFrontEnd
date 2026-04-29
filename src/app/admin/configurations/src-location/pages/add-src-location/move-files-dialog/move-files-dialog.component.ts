import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Router } from '@angular/router';

export interface MoveFilesDialogData {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  showFileOption?: boolean;
  fileButtonText?: string;
  sourceType: string;
  hasDateFormat?: boolean;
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
  selectedDate: string = this.formatDateForInput(new Date());
  dateFrom: string = this.formatDateForInput(new Date());
  dateTo: string = this.formatDateForInput(new Date());
  maxDate: string = this.formatDateForInput(new Date());

  isLoading = false;

  constructor(
    public dialogRef: MatDialogRef<MoveFilesDialogComponent>,
    private router: Router,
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
     this.router.navigate(["/admin/configurations/src-location/file-sources"]);

  }

  onConfirmFolder(): void {
    if (!this.isDateValid()) {
      return;
    }

    this.isLoading = true;

    this.dialogRef.close({
      confirmed: true,
      dateFrom: this.data.sourceType === 'EMAIL' 
        ? this.dateFrom 
        : this.selectedDate,
      dateTo: this.data.sourceType === 'EMAIL' 
        ? this.dateTo 
        : null,
      moveType: 'folder'
    });
  }

  onConfirmFile(): void {
    if (!this.isDateValid()) {
      return;
    }

    this.isLoading = true;

    this.dialogRef.close({
      confirmed: true,
      dateFrom: this.data.sourceType === 'EMAIL' 
        ? this.dateFrom 
        : this.selectedDate,
      dateTo: this.data.sourceType === 'EMAIL' 
        ? this.dateTo 
        : null,
      moveType: 'file'
    });
  }

  formatDateForInput(date: Date | null): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}