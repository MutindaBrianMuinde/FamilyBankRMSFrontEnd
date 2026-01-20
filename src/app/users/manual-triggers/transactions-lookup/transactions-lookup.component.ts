import { Component, EventEmitter, Inject, Input, OnInit, Output } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-transactions-lookup',
  standalone: false,
  templateUrl: './transactions-lookup.component.html',
  styleUrl: './transactions-lookup.component.sass'
})
export class TransactionsLookupComponent implements OnInit {
   transactions: any[] = [];
  filteredTransactions: any[] = [];
  isLoading = false;

  constructor(
    public dialogRef: MatDialogRef<TransactionsLookupComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    this.loadTransactions();
  }

  loadTransactions(): void {
    this.isLoading = true;

    // 🔴 Replace with API later
    setTimeout(() => {
      this.transactions = [
        { id: 11, tranId: 'TXN001', tranAmount: 2500 },
        { id: 12, tranId: 'TXN002', tranAmount: 1800 },
        { id: 13, tranId: 'TXN003', tranAmount: 4200 },
      ];

      this.filteredTransactions = [...this.transactions];
      this.isLoading = false;
    }, 500);
  }

  applyFilter(value: string): void {
    const search = value.toLowerCase();

    this.filteredTransactions = this.transactions.filter(tx =>
      tx.tranId.toLowerCase().includes(search) ||
      tx.tranAmount.toString().includes(search)
    );
  }

  onSelectRow(tx: any): void {
    this.dialogRef.close({
      data: {
        selectedTransactionIds: [tx.id],
        selectedTransactions: [tx],
      },
    });
  }
}
