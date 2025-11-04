import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";

@Component({
  selector: 'app-post-transaction-response',
  templateUrl: './post-transaction-response.component.html',
  styleUrls: ['./post-transaction-response.component.sass'],
  standalone: false
})
export class PostTransactionResponseComponent implements OnInit {
  httumRecords: any;
  transactionDetails: any[] = [];

  isLoading: boolean = false;

  constructor(
    public dialogRef: MatDialogRef<any>,
    @Inject(MAT_DIALOG_DATA) public data,
  ) {
    this.transactionDetails = this.data.data;
  }

  ngOnInit(): void {
  }
}
