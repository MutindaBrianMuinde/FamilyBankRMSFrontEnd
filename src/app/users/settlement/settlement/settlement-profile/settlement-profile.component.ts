import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

export interface SettlementTransaction {
  id: number;
  transactionType: string;
  glAccount: string;
  glName: string;
  cardNumber: string;
  settlementDate: string;
  referenceNumber: string;
  settlementAmount: number;
  subsidiary: string;
  partTranType: string;
  transParticular: string;
  terminalNumber?: string | null;
  moduleTypeId: number;
  glMaintenanceId: number;
  moduleName: string | null;
}
@Component({
  selector: 'app-settlement-profile',
  standalone: false,
  templateUrl: './settlement-profile.component.html',
  styleUrl: './settlement-profile.component.sass',
})
export class SettlementProfileComponent implements OnInit {
 transactionData!: any;

  constructor(
    public dialogRef: MatDialogRef<SettlementProfileComponent>,
    private snackbar: NotificationToastService,
    @Inject(MAT_DIALOG_DATA) public data: SettlementTransaction
  ) {}

  ngOnInit(): void {
    this.transactionData = {
      rrn: this.data.referenceNumber,
      tranAmount: this.data.settlementAmount,
      status: this.data.partTranType === 'D' ? 'Debit' : 'Credit',
      tranType: this.data.transactionType,
      moduleType: this.data.moduleName,
      glName: this.data.glName,
      valueDate: this.data.settlementDate,
      tranDate: this.data.settlementDate,
      tranParticular: this.data.transParticular,
      tranRemarks: this.data.transParticular, 
      glAccount: this.data.glAccount,
      cardNumber: this.data.cardNumber,
      subsidiary: this.data.subsidiary,
      terminalNumber: this.data.terminalNumber,
    };
  }

  copyRRN(rrn: string) {
    navigator.clipboard.writeText(rrn);
    this.snackbar.alertSuccess('RRN copied to clipboard!');
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    const jsDate = new Date(dateStr);
    return `${jsDate.getDate().toString().padStart(2, '0')}/${
      (jsDate.getMonth() + 1).toString().padStart(2, '0')
    }/${jsDate.getFullYear()}`;
  }

  close(): void {
    this.dialogRef.close();
  }
}

