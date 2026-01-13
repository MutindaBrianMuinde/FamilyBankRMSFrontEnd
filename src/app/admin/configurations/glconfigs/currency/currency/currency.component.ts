import { Component, OnInit, ViewChild } from "@angular/core";
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { AddCurrencyComponent } from "../add-currency/add-currency.component";

@Component({
  selector: "app-currency",
  templateUrl: "./currency.component.html",
  styleUrl: "./currency.component.scss",
  standalone: false,
})
export class CurrencyComponent implements OnInit {
   currencies: any[] = [];
  isLoading = true;

  /* TABLE COLUMNS */
  columns = [
    { label: "ID", field: "index" },
    { label: "Currency Name", field: "currencyName" },
    {
      label: "Status",
      field: "status",
      // type: "badge",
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
      onClick: (row: any) => this.deactivateCurrency(row),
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

  loadCurrencies(): void {
    this.isLoading = true;

    this.configService.getAllCurrencies(0, 100, "", "asc").subscribe({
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
    actionType: "ADD" | "UPDATE" | "VIEW" | "ACTIVATE" | "DEACTIVATE",
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddCurrencyComponent, {
      width: "600px",
      autoFocus: true,
      data: { actionType, data },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === "success") {
        this.loadCurrencies();
      }
    });
  }

  addCurrency(): void {
    this.openCurrencyDialog("ADD");
  }

  editCurrency(data: any): void {
    this.openCurrencyDialog("UPDATE", data);
  }

  viewCurrency(data: any): void {
    this.openCurrencyDialog("VIEW", data);
  }

  activateCurrency(data: any): void {
    this.openCurrencyDialog("ACTIVATE", data);
  }

  deactivateCurrency(data: any): void {
    this.openCurrencyDialog("DEACTIVATE", data);
  }
}
