import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface MakerCheckerData {
  title: string;
  subtitle?: string;
  rateCode: string;
  subsidiaryName: string;
  moduleTypeName?: string;
  rangeType: string;
  lowerLimit: string;
  upperLimit: string;
  status: boolean;
  preSelectedAction: 'APPROVE' | 'REJECT';
  configType?: string;
  onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => void;
}

@Component({
  selector: 'app-maker-checker',
  standalone: false,
  templateUrl: './maker-checker.component.html',
  styleUrl: './maker-checker.component.sass',
})
export class MakerCheckerComponent {
 title: string;
  subtitle?: string;
 rateCode!: string;
  moduleTypeName!: string;
  rangeType!: string;
  lowerLimit!: string;
  upperLimit!: string;
  status!: boolean;
  configType?: string;
  subsidiaryName?: string;

  decision: 'APPROVE' | 'REJECT';
  reason: string = '';
  loading: boolean = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: MakerCheckerData,
    private dialogRef: MatDialogRef<MakerCheckerComponent>
  ) {
    this.title = data.title;
    this.subtitle = data.subtitle;
    this.rateCode = data.rateCode;
    this.moduleTypeName = data.moduleTypeName;
    this.rangeType = data.rangeType;
    this.lowerLimit = data.lowerLimit;
    this.upperLimit = data.upperLimit;
    this.status = data.status;
    this.configType = data.configType;
    this.subsidiaryName = data.subsidiaryName;

    // Pre-select the action chosen from the table
    this.decision = data.preSelectedAction;
  }

  onConfirm() {
    if (this.decision === 'REJECT' && !this.reason.trim()) {
      alert('Rejection reason is required');
      return;
    }

    this.loading = true;
    this.data.onConfirm(this.decision, this.decision === 'REJECT' ? this.reason.trim() : undefined);
    // Dialog will be closed by parent after API response
  }

  onCancel() {
    this.dialogRef.close();
  }
}
