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
  selectedDate: string = this.formatDateForInput(new Date());
  dateFrom: string = this.formatDateForInput(new Date());
  dateTo: string = this.formatDateForInput(new Date());
  maxDate: string = this.formatDateForInput(new Date());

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
    // Check if dates have been modified
    if (this.hasDatesChanged()) {
      const confirmDialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message: "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      confirmDialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          // Close the move files dialog
          this.dialogRef.close({ confirmed: false });
          // Navigate to the specified path
          this.router.navigate(["/admin/configurations/src-location/view"]);
        }
        // If not confirmed, do nothing - stay in the dialog
      });
    } else {
      // No changes, just close the dialog and navigate
      this.dialogRef.close({ confirmed: false });
      this.router.navigate(["/admin/configurations/src-location/view"]);
    }
  }


  onConfirmFolder(): void {
    if (!this.isDateValid()) {
      return;
    }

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