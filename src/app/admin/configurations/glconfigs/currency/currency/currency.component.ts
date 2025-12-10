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
  columns = [
    { label: "ID", field: "id" },
    { label: "Currency Name", field: "currencyName" },
    { label: "Status", field: "status" },
  ];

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
      label: "Activate",
      icon: "check_circle",
      onClick: (row: any) => this.activateCurrency(row),
    },
    {
      label: "Deactivate",
      icon: "block",
      onClick: (row: any) => this.deactivateCurrency(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "primary" },
    { id: "refresh", label: "Refresh", icon: "refresh", variant: "danger" },
  ];

  displayedColumns: string[] = ["id", "currencyName", "status", "actions"];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;

  page = 0;
  size = 10;
  sortBy = "";
  direction = "asc";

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
    this.configService
      .getAllCurrencies(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.currencies = res.result?.data || [];

          this.dataSource = new MatTableDataSource(this.currencies);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;
        },
        error: (err) => {
          console.error("Error loading currencies:", err);
          this.snackbar.alertError("Failed to load currencies: " + err.message);
          this.isLoading = false;
        },
      });
  }
  refresh(): void {
    this.loadCurrencies();
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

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
      if (result === "success") this.refresh();
    });
  }

  addCurrency() {
    this.openCurrencyDialog("ADD");
  }
  editCurrency(data: any) {
    this.openCurrencyDialog("UPDATE", data);
  }
  viewCurrency(data: any) {
    this.openCurrencyDialog("VIEW", data);
  }
  activateCurrency(data: any) {
    this.openCurrencyDialog("ACTIVATE", data);
  }
  deactivateCurrency(data: any) {
    this.openCurrencyDialog("DEACTIVATE", data);
  }

  onHeaderButton(id: string) {
    switch (id) {
      case "refresh":
        this.refresh();
        break;

      case "create":
        this.addCurrency();
        break;
      default:
        console.warn("Unhandled header action", id);
    }
  }
}
