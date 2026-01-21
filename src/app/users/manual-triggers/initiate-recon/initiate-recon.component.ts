import { Component, ViewChild } from "@angular/core";
import { MatDialog, MatDialogRef } from "@angular/material/dialog";
import { ManualReconInitPayload } from "../manual-triggers/manual-triggers.component";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { MatTableDataSource } from "@angular/material/table";
import { NotificationService } from "src/app/data/services/notification.service";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { Router } from "@angular/router";
import { TransactionsLookupComponent } from "../transactions-lookup/transactions-lookup.component";
interface GLAccount {
  id?: number;
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  subsidiaryId: number;
  subsidiaryName: string;
  currencyId: number;
  currencyName: string;
  currencyCode: string;
  moduleTypeId: number;
  moduleTypeName: string;
  processType: "SETTLEMENT" | "RECONCILIATION";
  varianceCheck: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  tolerance: number;
  accessFee: number;
  reconType: string;
  status: boolean;
}

@Component({
  selector: "app-initiate-recon",
  standalone: false,
  templateUrl: "./initiate-recon.component.html",
  styleUrl: "./initiate-recon.component.sass",
})
export class InitiateReconComponent {
  glAccounts: any[] = [];
  filteredGLAccounts: any[] = [];
  model: ManualReconInitPayload = {
    glId: 0,
    transactionIds: [],
    transactions: "",
    reason: "",
    action: "MATCH",
  };

  transactions: any[] = [];
  glSearch: string = "";

  loading = false;
  totalElements: number = 0;
  dataSource: MatTableDataSource<GLAccount>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private router: Router,
    private dialog: MatDialog,
  ) {
    this.dataSource = new MatTableDataSource<GLAccount>([]);
  }

  ngOnInit(): void {
    this.loadGLAccounts();
  }

  ngAfterViewInit(): void {
    if (this.dataSource) {
      setTimeout(() => {
        this.dataSource.paginator = this.paginator;
        this.dataSource.sort = this.sort;
      });
    }
  }

  loadGLAccounts(): void {
    this.loading = true;

    this.configService.getAllGLAccounts().subscribe({
      next: (res) => {
        this.glAccounts = res.result?.data || res;
        this.totalElements = res.totalElements || this.glAccounts.length;

        this.dataSource.data = this.glAccounts;

        // Populate filteredGLAccounts initially
        this.filteredGLAccounts = [...this.glAccounts];

        setTimeout(() => {
          if (this.paginator) this.dataSource.paginator = this.paginator;
          if (this.sort) this.dataSource.sort = this.sort;
        });

        this.loading = false;
      },
      error: (err) => {
        console.error("Error fetching GL accounts:", err);
        this.loading = false;
        const errorMsg =
          err.error?.message || err.message || "Failed to load GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  loadTransactions(glId: number): void {
    this.transactions = [
      { id: 11, tranId: "TXN001", tranAmount: 2500 },
      { id: 12, tranId: "TXN002", tranAmount: 1800 },
    ];
  }

  onGlChange(): void {
    if (!this.model.glId) {
      this.transactions = [];
      this.model.transactionIds = [];
      return;
    }

    this.loadTransactions(this.model.glId);
  }

  isValid(): boolean {
    return (
      !!this.model.glId &&
      this.model.transactionIds.length > 0 &&
      !!this.model.action
    );
  }

  continue(): void {
    if (!this.isValid()) return;
    // this.dialogRef.close(this.model);
  }

  close(): void {
    this.router.navigate(["users/manual-triggers"]);
  }

  transactionLookup() {
  // Navigate to the lookup page
  this.router.navigate(['users/transactions-lookup'], {
    queryParams: {
      selectedIds: this.model.transactionIds.join(',') // pass existing selections
    }
  });
}

  // transactionLookup() {
  //   const dialogRef = this.dialog.open(TransactionsLookupComponent, {
  //     width: "800px",
  //     data: {
  //       // You can pass existing selected transactions if needed
  //       selectedTransactionIds: this.model.transactionIds,
  //     },
  //   });

  //   dialogRef.afterClosed().subscribe((result) => {
  //     if (result && result.data) {
  //       // Update model with selected transaction IDs
  //       this.model.transactionIds = result.data.selectedTransactionIds || [];

  //       // Optional: for displaying in the input field as comma-separated
  //       this.model.transactions = this.model.transactionIds.join(", ");
  //     }
  //   });
  // }

  filterGLAccounts() {
    if (!this.glSearch) {
      this.filteredGLAccounts = [...this.glAccounts];
      return;
    }

    const search = this.glSearch.toLowerCase();
    this.filteredGLAccounts = this.glAccounts.filter((gl) =>
      (gl.glName + " - " + gl.glNumber).toLowerCase().includes(search),
    );
  }

  onGLSelected(gl: GLAccount) {
    this.model.glId = gl.id!;
    this.glSearch = `${gl.glName} - ${gl.glNumber}`;
    this.onGlChange();
  }
}
