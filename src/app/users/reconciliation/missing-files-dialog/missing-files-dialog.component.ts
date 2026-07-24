import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MoverService } from 'src/app/admin/configurations/src-location/pages/mover.service';

export interface MissingFilesDialogData {
  title?: string;
  message: string;
  defaultDate?: string;
  sourceType?: string;
  sourceLocationId?: number;
}

@Component({
  selector: 'app-missing-files-dialog',
  standalone: false,
  templateUrl: './missing-files-dialog.component.html',
  styleUrls: ['./missing-files-dialog.component.sass']
})
export class MissingFilesDialogComponent {
  selectedDate: string = '';
  isLoading = false;

  constructor(
    public dialogRef: MatDialogRef<MissingFilesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: MissingFilesDialogData,
    private moverService: MoverService
  ) {
    this.selectedDate = this.normalizeDate(data.defaultDate) || this.formatDateForInput(new Date());
  }

  onCancel(): void {
    if (this.isLoading) return;
    this.dialogRef.close({ confirmed: false });
  }

  async onConfirm(): Promise<void> {
    if (!this.selectedDate) return;
    this.isLoading = true;

    const sourceType = (this.data.sourceType || 'SFTP').toUpperCase();
    const sourceLocationId = this.data.sourceLocationId;

    try {
      // Trigger the download via the existing mover service. Use folder move by default.
      this.moverService.moveFiles(sourceType, this.selectedDate, undefined, 'folder', sourceLocationId, undefined, () => {
        this.isLoading = false;
        this.dialogRef.close({ confirmed: true });
      });
    } catch (err) {
      this.isLoading = false;
      this.dialogRef.close({ confirmed: false });
    }
  }

  formatDateForInput(date: Date | null): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private normalizeDate(value?: string): string {
    if (!value) return '';
    return value.split('T')[0];
  }

  onClose(): void {
    this.dialogRef.close();
  }
}