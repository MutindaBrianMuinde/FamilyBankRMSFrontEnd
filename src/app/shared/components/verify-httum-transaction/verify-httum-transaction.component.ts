import {Component, Inject, OnInit} from '@angular/core';
import {MAT_LEGACY_DIALOG_DATA as MAT_DIALOG_DATA, MatLegacyDialogRef as MatDialogRef} from "@angular/material/legacy-dialog";
 import {UntypedFormBuilder} from "@angular/forms";

@Component({
    selector: 'app-verify-httum-transaction',
    templateUrl: './verify-httum-transaction.component.html',
    styleUrls: ['./verify-httum-transaction.component.sass'],
    standalone: false
})
export class VerifyHttumTransactionComponent implements OnInit {
  httumRecords: any;
  transactionDetails: any[] = [];

  isLoading: boolean = false;

  constructor(
      public dialogRef: MatDialogRef<any>,
      @Inject(MAT_DIALOG_DATA) public data,
      private fb: UntypedFormBuilder,
  ) {
    this.transactionDetails = this.data.data.data;
  }

  ngOnInit(): void {
    console.log("Transaction Details ", this.data)
  }

}
