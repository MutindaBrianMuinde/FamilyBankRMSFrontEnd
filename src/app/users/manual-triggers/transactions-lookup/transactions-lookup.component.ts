import {
  Component,
  EventEmitter,
  Inject,
  Input,
  OnInit,
  Output,
} from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Router } from "@angular/router";

@Component({
  selector: "app-transactions-lookup",
  standalone: false,
  templateUrl: "./transactions-lookup.component.html",
  styleUrl: "./transactions-lookup.component.sass",
})
export class TransactionsLookupComponent implements OnInit {
  filteredTransactions: any[] = [];
  pagedTransactions: any[] = [];
  isLoading = false;

  pageSize = 5;
  pageIndex = 0;
  totalPages: number = 0;

  constructor(private router: Router) {}

  ngOnInit(): void {
    this.filteredTransactions = [...this.transactions];
    this.calculatePagination();
    this.updatePagedTransactions();
  }

  applyFilter(value: string): void {
    const search = value.toLowerCase();

    this.filteredTransactions = this.transactions.filter(
      (tx) =>
        tx.core.rrn.toLowerCase().includes(search) ||
        tx.core.type.toLowerCase().includes(search) ||
        tx.core.amount.toString().includes(search) ||
        tx.thirdparty.rrn.toLowerCase().includes(search) ||
        tx.thirdparty.type.toLowerCase().includes(search) ||
        tx.thirdparty.amount.toString().includes(search),
    );
    this.pageIndex = 0; // reset to first page after filtering
    this.calculatePagination();
    this.updatePagedTransactions();
  }

  calculatePagination() {
    this.totalPages = Math.ceil(
      this.filteredTransactions.length / this.pageSize,
    );
  }

  updatePagedTransactions() {
    const start = this.pageIndex * this.pageSize;
    const end = start + this.pageSize;
    this.pagedTransactions = this.filteredTransactions.slice(start, end);
  }

  prevPage() {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePagedTransactions();
    }
  }

  nextPage() {
    if (this.pageIndex < this.totalPages - 1) {
      this.pageIndex++;
      this.updatePagedTransactions();
    }
  }

  get pageStart() {
    return this.filteredTransactions.length === 0
      ? 0
      : this.pageIndex * this.pageSize + 1;
  }

  get pageEnd() {
    const end = (this.pageIndex + 1) * this.pageSize;
    return end > this.filteredTransactions.length
      ? this.filteredTransactions.length
      : end;
  }

  selectTransactions() {
    const selected = this.transactions.filter((tx) => tx.selected);
    console.log("Selected transactions:", selected);
    this.goBack();
  }

  onSelectRow(tx: any): void {
    // this.dialogRef.close({
    //   data: {
    //     selectedTransactionIds: [tx.id],
    //     selectedTransactions: [tx],
    //   },
    // });
  }

  transactions = [
    {
      selected: false,

      core: {
        rrn: "43674554745",
        type: "MT103",
        amount: 150000,
      },
      thirdparty: {
        rrn: "43674554745",
        type: "MT103",
        amount: 150000,
      },
    },
    {
      selected: false,
      core: {
        rrn: "43674554745",
        type: "MT202",
        amount: 89000,
      },
      thirdparty: {
        rrn: "43674554745",
        type: "MT202",
        amount: 89000,
      },
    },
  ];

  goBack() {
    this.router.navigate(["users/initiate-recon"]);
  }
}
