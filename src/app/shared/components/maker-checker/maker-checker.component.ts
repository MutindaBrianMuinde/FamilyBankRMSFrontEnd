import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface MakerCheckerData {
  title: string;
  subtitle?: string;
  status: boolean;
  preSelectedAction: 'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED';
  configType?: string;
  subsidiaryName?: string;
  extraFields?: Array<{ label: string; value: string }>;
  fields: { label: string; value: any }[];
  onConfirm: (decision: 'VERIFIED' | 'REJECTED', reason?: string) => void;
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

  decision: 'VERIFIED' | 'REJECTED';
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
    this.fields = data.fields;
    this.decision = this.normalizeDecision(data.preSelectedAction);
  }

  private normalizeDecision(action: string): 'VERIFIED' | 'REJECTED' {
    if (action === 'APPROVE' || action === 'VERIFIED') return 'VERIFIED';
    return 'REJECTED';
  }

  onConfirm(): void {
    if (this.decision === 'REJECTED' && !this.reason.trim()) {
      alert('Rejection reason is required');
      return;
    }
    this.loading = true;
    this.data.onConfirm(
      this.decision,
      this.decision === 'REJECTED' ? this.reason.trim() : undefined
    );
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}