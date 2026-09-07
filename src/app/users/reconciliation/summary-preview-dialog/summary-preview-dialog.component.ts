import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

export interface SummaryPreviewRow {
  label: string;
  valuesByGl: { [glId: string]: number };
}

export interface SummaryPreviewGlOption {
  id: number | string;
  glNumber?: string;
  glName?: string;
}

export interface SummaryPreviewDialogData {
  rows: SummaryPreviewRow[];
  moduleName?: string;
  reconDate?: string;
  glMaintenances?: SummaryPreviewGlOption[];
  creditAmortizationEnabled?: boolean;
}

@Component({
  selector: 'app-summary-preview-dialog',
  standalone: false,
  templateUrl: './summary-preview-dialog.component.html',
  styleUrl: './summary-preview-dialog.component.sass',
})
export class SummaryPreviewDialogComponent {
  rows: SummaryPreviewRow[] = [];
  glOptions: SummaryPreviewGlOption[] = [];
  selectedGlId: string | null = null;
  moduleName?: string;
  reconDate?: string;
  creditAmortizationEnabled = false;

  constructor(
    public dialogRef: MatDialogRef<SummaryPreviewDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: SummaryPreviewDialogData
  ) {
    this.rows = data?.rows || [];
    this.moduleName = data?.moduleName;
    this.reconDate = data?.reconDate;
    this.creditAmortizationEnabled = !!data?.creditAmortizationEnabled;

    const glIds = this.rows.length ? Object.keys(this.rows[0].valuesByGl) : [];
    const knownGls = data?.glMaintenances || [];
    this.glOptions = glIds.map(glId => {
      const match = knownGls.find(gl => String(gl.id) === glId);
      return { id: glId, glNumber: match?.glNumber, glName: match?.glName };
    });

    this.selectedGlId = this.glOptions.length ? String(this.glOptions[0].id) : null;
  }

  glLabel(option: SummaryPreviewGlOption): string {
    if (option.glName && option.glNumber) {
      return `${option.glName} (${option.glNumber})`;
    }
    return option.glName || option.glNumber || String(option.id);
  }

  onGlChange(glId: string): void {
    this.selectedGlId = glId;
  }

  valueFor(row: SummaryPreviewRow): number {
    if (!this.selectedGlId) {
      return 0;
    }
    return row.valuesByGl[this.selectedGlId] ?? 0;
  }

  close(): void {
    this.dialogRef.close();
  }

  download(): void {
    this.dialogRef.close('download');
  }

  monthlyReport(): void {
    this.dialogRef.close('monthly-report');
  }
}
