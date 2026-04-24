import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface MakerCheckerData {
  title: string;
  subtitle?: string;
  status: boolean;
  preSelectedAction: 'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED' | 'APPROVED';
  configType?: string;
  subsidiaryName?: string;
  extraFields?: Array<{ label: string; value: string }>;
  fields?: { label: string; value: any }[];
  onConfirm: (
    decision: 'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED' | 'APPROVED',
    reason?: string
  ) => void;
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
  private outputDecisionStyle: 'APPROVE_REJECT' | 'VERIFIED_REJECTED' | 'APPROVED_REJECTED';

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
    this.fields = data.fields || [];
    this.outputDecisionStyle = this.resolveOutputDecisionStyle(data.preSelectedAction);
    this.decision = this.normalizeDecision(data.preSelectedAction);
  }

  private normalizeDecision(action: string): 'APPROVE' | 'REJECT' {
    if (action === 'APPROVE' || action === 'VERIFIED' || action === 'APPROVED') {
      return 'APPROVE';
    }
    return 'REJECT';
  }

  private resolveOutputDecisionStyle(
    action: MakerCheckerData['preSelectedAction']
  ): 'APPROVE_REJECT' | 'VERIFIED_REJECTED' | 'APPROVED_REJECTED' {
    if (action === 'VERIFIED' || action === 'REJECTED') {
      return 'VERIFIED_REJECTED';
    }
    if (action === 'APPROVED') {
      return 'APPROVED_REJECTED';
    }
    return 'APPROVE_REJECT';
  }

  private mapDecisionForCaller(): 'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED' | 'APPROVED' {
    if (this.outputDecisionStyle === 'VERIFIED_REJECTED') {
      return this.decision === 'APPROVE' ? 'VERIFIED' : 'REJECTED';
    }
    if (this.outputDecisionStyle === 'APPROVED_REJECTED') {
      return this.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    }
    return this.decision;
  }

  onConfirm(): void {
    if (this.decision === 'REJECT' && !this.reason.trim()) {
      alert('Rejection reason is required');
      return;
    }
    this.loading = true;
    this.data.onConfirm(
      this.mapDecisionForCaller(),
      this.decision === 'REJECT' ? this.reason.trim() : undefined
    );
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}
