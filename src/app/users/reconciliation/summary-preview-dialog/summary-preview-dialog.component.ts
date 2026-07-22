import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface SummaryPreviewRow {
  label: string;
  valuesByGl: { [glNumber: string]: number };
}

export interface SummaryPreviewDialogData {
  rows: SummaryPreviewRow[];
  moduleName?: string;
  reconDate?: string;
}

@Component({
  selector: 'app-summary-preview-dialog',
  standalone: false,
  templateUrl: './summary-preview-dialog.component.html',
  styleUrl: './summary-preview-dialog.component.sass',
})
export class SummaryPreviewDialogComponent {
  rows: SummaryPreviewRow[] = [];
  glNumbers: string[] = [];
  moduleName?: string;
  reconDate?: string;

  constructor(
    public dialogRef: MatDialogRef<SummaryPreviewDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SummaryPreviewDialogData
  ) {
    this.rows = data?.rows || [];
    this.glNumbers = this.rows.length ? Object.keys(this.rows[0].valuesByGl) : [];
    this.moduleName = data?.moduleName;
    this.reconDate = data?.reconDate;
  }

  close(): void {
    this.dialogRef.close();
  }

  download(): void {
    this.dialogRef.close('download');
  }
}
