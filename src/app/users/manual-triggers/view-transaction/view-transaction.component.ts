import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

export interface Transaction {
  leftRrn: string;
  leftTranParticular: string;
  leftTranType: string;
  leftTranAmount: string;
  rightRrn: string | null;
  rightTranParticular: string;
  rightTranType: string;
  rightTranAmount: string;
  status: string;
  reason: string;
  requestedBy: string;
  reviewedBy: string;
  requestedAt: string;
  reviewedAt: string;
  reconDate: string;
}

@Component({
  selector: 'app-view-transaction',
  standalone: false,
  templateUrl: './view-transaction.component.html',
  styleUrl: './view-transaction.component.sass'
})
export class ViewTransactionComponent implements OnInit {
  transaction!: Transaction;

  constructor(
    public dialogRef: MatDialogRef<ViewTransactionComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { transaction: Transaction }
  ) {}

  ngOnInit(): void {
    this.transaction = this.data.transaction;
  }

  cancel(): void {
    this.dialogRef.close();
  }

}
