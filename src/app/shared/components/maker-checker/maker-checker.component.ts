import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export type DecisionVocabulary = 'APPROVE_REJECT' | 'VERIFIED_REJECTED' | 'APPROVED_REJECTED';

export interface MakerCheckerData {
  title: string;
  subtitle?: string;
  status: string;
  isActive?: boolean;
  configType?: string;
  subsidiaryName?: string;
  extraFields?: Array<{ label: string; value: string }>;
  fields?: { label: string; value: any }[];

  preSelectedAction?: 'APPROVE' | 'REJECT';

  decisionVocabulary?: DecisionVocabulary;

  canApprove?: boolean;
  canReject?: boolean;

  onConfirm: (
    decision: 'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED' | 'APPROVED',
    reason?: string
  ) => void;
}

@Component({
  selector: 'app-maker-checker',
  standalone: false,
  templateUrl: './maker-checker.component.html',
  styleUrls: ['./maker-checker.component.scss'],
})
export class MakerCheckerComponent {
  title: string;
  subtitle?: string;
  status!: string;
  isActive!: boolean;
  configType?: string;
  subsidiaryName?: string;
  extraFields: Array<{ label: string; value: string }> = [];
  fields: { label: string; value: any }[] = [];

  decision: 'APPROVE' | 'REJECT';
  reason: string = '';
  loading: boolean = false;

  canApprove: boolean;
  canReject: boolean;

  private decisionVocabulary: DecisionVocabulary;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: MakerCheckerData,
    private dialogRef: MatDialogRef<MakerCheckerComponent>
  ) {
    this.title = data.title;
    this.subtitle = data.subtitle;
    this.status = data.status;
    this.isActive = data.isActive ?? false;
    this.configType = data.configType;
    this.subsidiaryName = data.subsidiaryName;
    this.extraFields = data.extraFields || [];
    this.fields = data.fields || [];

    this.decisionVocabulary = data.decisionVocabulary || 'APPROVE_REJECT';
    this.canApprove = data.canApprove ?? true;
    this.canReject = data.canReject ?? true;

    // Fall back to whichever side the user is actually allowed to use
    const requested = data.preSelectedAction === 'REJECT' ? 'REJECT' : 'APPROVE';
    this.decision = this.isAllowed(requested)
      ? requested
      : (this.canApprove ? 'APPROVE' : 'REJECT');
  }

  private isAllowed(decision: 'APPROVE' | 'REJECT'): boolean {
    return decision === 'APPROVE' ? this.canApprove : this.canReject;
  }

  setDecision(decision: 'APPROVE' | 'REJECT'): void {
    if (!this.isAllowed(decision)) {
      return;
    }

    this.decision = decision;

    if (decision === 'APPROVE') {
      this.reason = '';
    }
  }

  private mapDecisionForCaller():
    'APPROVE' | 'REJECT' | 'VERIFIED' | 'REJECTED' | 'APPROVED' {

    if (this.decisionVocabulary === 'VERIFIED_REJECTED') {
      return this.decision === 'APPROVE' ? 'VERIFIED' : 'REJECTED';
    }

    if (this.decisionVocabulary === 'APPROVED_REJECTED') {
      return this.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    }

    return this.decision;
  }

  onConfirm(): void {
    if (this.loading) {
      return;
    }

    if (!this.isAllowed(this.decision)) {
      return;
    }

    if (this.decision === 'REJECT' && !this.reason.trim()) {
      return;
    }

    this.loading = true;

    this.data.onConfirm(
      this.mapDecisionForCaller(),
      this.decision === 'REJECT' ? this.reason.trim() : undefined
    );
  }

  setLoading(state: boolean): void {
    this.loading = state;
  }

  onCancel(): void {
    this.dialogRef.close();
  }
}