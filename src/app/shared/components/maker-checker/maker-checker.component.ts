import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface MakerCheckerData {
  title: string;
  subtitle?: string;
  status: boolean;
  preSelectedAction: 'APPROVE' | 'REJECT';
  configType?: string;
  subsidiaryName?: string;
  extraFields?: Array<{ label: string; value: string }>;
  fields: { label: string; value: any }[];  // ← generic key-value pairs
  onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => void;
}

@Component({
  selector: 'app-maker-checker',
  standalone: false,
  templateUrl: './maker-checker.component.html',
  styleUrls: ['./maker-checker.component.sass'],
})
export class MakerCheckerComponent {
  title: string;
  subtitle?: string;
  status!: boolean;
  configType?: string;
  subsidiaryName?: string;
  extraFields: Array<{ label: string; value: string }> = [];
  fields: { label: string; value: any }[] = [];

  decision: 'APPROVE' | 'REJECT';
  reason: string = '';
  loading: boolean = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: MakerCheckerData,
    private dialogRef: MatDialogRef<MakerCheckerComponent>
  ) {
    this.title = data.title;
    this.subtitle = data.subtitle;
    this.status = data.status;
    this.configType = data.configType;
    this.subsidiaryName = data.subsidiaryName;
    this.extraFields = data.extraFields || [];

    // Pre-select the action chosen from the table
    this.fields = data.fields;
    this.decision = data.preSelectedAction;
  }

  onConfirm() {
    if (this.decision === 'REJECT' && !this.reason.trim()) {
      alert('Rejection reason is required');
      return;
    }
    this.loading = true;
    this.data.onConfirm(this.decision, this.decision === 'REJECT' ? this.reason.trim() : undefined);
  }

  onCancel() {
    this.dialogRef.close();
  }
}
