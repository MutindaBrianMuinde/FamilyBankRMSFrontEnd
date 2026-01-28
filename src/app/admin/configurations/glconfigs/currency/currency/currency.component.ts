import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { AddCurrencyComponent } from "../add-currency/add-currency.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";

@Component({
  selector: "app-currency",
  templateUrl: "./currency.component.html",
  styleUrl: "./currency.component.scss",
  standalone: false,
})
export class CurrencyComponent implements OnInit {
  currencies: any[] = [];
  isLoading = true;
  page: number = 0;
  size: number = 200;
  sortBy: string = "";
  direction: string = "asc";


  /* TABLE COLUMNS */
  columns = [
    { label: "ID", field: "index" },
    { label: "Currency Name", field: "currencyName" },
    {
      label: "Status",
      field: "status",
      type: "badge",
    },
  ];

  /* ACTIONS (UNCHANGED LOGIC) */
  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewCurrency(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editCurrency(row),
    },
    {
      label: "Delete",
      icon: "delete",
      onClick: (row: any) => this.deleteCurrency(row),
    },
  ];

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.loadCurrencies();
  }


   refresh() {
    // this.loadCurrencies(this.page, this.size, this.sortBy, this.direction);
    this.loadCurrencies();
  }

  loadCurrencies(): void {
    this.isLoading = true;

    this.configService.getAllCurrencies(this.page, this.size, this.sortBy, this.direction).subscribe({
      next: (res: any) => {
        this.currencies = res.result?.data || [];
        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error loading currencies:", err);
        this.snackbar.alertError(
          "Failed to load currencies: " + err.message
        );
        this.isLoading = false;
      },
    });
  }



  /* DIALOG HANDLERS */
  openCurrencyDialog(
    mode: "add" | "view" | "update" | "delete",
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddCurrencyComponent, {
      width: "600px",
      autoFocus: true,
      data: { mode, row: data },
    });

     dialogRef.afterClosed().subscribe(() => this.refresh());
  }

  addCurrency(): void {
    this.openCurrencyDialog("add");
  }

  editCurrency(data: any){
    this.openCurrencyDialog("update", data);
  }

  viewCurrency(data: any): void {
    this.openCurrencyDialog("view", data);
  }


    deleteCurrency(data: any): void {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: "520px",
        data: {
          title: "Delete Currency",
          message: `Are you sure you want to delete "${data.currencyName}"? This action cannot be undone.`,
          confirmText: "Delete",
          cancelText: "Cancel",
        },
      });
  
      dialogRef.afterClosed().subscribe((confirmed: boolean) => {
        if (confirmed && data.id) {
          this.configService.deleteCurrency(data.id).subscribe({
            next: (response) => {
              this.snackbar.alertSuccess(response.message);
              this.refresh();
            },
            error: (err) => {
              this.snackbar.alertError(
                err.error?.message || "Failed to delete Subsidiary"
              );
            },
          });
        }
      });
    }
  
}
