import { Component, OnDestroy, OnInit } from "@angular/core";
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from "../../services/configshandler.service";
import { AddCurrencyComponent } from "../add-currency/add-currency.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

@Component({
  selector: "app-currency",
  templateUrl: "./currency.component.html",
  styleUrl: "./currency.component.scss",
  standalone: false,
})
export class CurrencyComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  currencies: any[] = [];
  isLoading = true;
  totalDataCount = 0;
  page: number = 0;
  size: number = 10;
  sortBy: string = "id";
  direction: string = "desc";

  private searchSubject = new Subject<string>();

  columns = [
    { label: "#", field: "index" },
    { label: "Currency Name", field: "currencyName" },
    { label: "Currency Code", field: "currencyCode" },
    {
      label: "Status",
      field: "status",
      type: "badge",
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.permissionsReference.VIEW_CURRENCY,
      onClick: (row: any) => this.viewCurrency(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_CURRENCY,
      onClick: (row: any) => this.editCurrency(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.permissionsReference.DELETE_CURRENCY,
      onClick: (row: any) => this.deleteCurrency(row),
    },
  ];

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService
  ) { }

  ngOnInit(): void {
    this.loadCurrencies();
    this.onSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  refresh() {
    this.loadCurrencies();
  }

  loadCurrencies(): void {
    this.isLoading = true;

    this.configService
      .getAllCurrencies(
        this.page,
        this.size,
        this.sortBy,
        this.direction
      )
      .subscribe({
        next: (res: any) => {
          const allCurr = res.result?.data || res.result?.content || [];

          this.totalDataCount =
            res.result?.totalElements ??
            res.result?.totalItems ??
            allCurr.length;

          // Fetch/display ALL currencies, regardless of status
          this.currencies = allCurr;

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

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    this.loadCurrencies();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }) {
    this.sortBy = event.field;
    this.direction = event.direction || 'asc';
    this.page = 0;
    this.loadCurrencies();
  }

  onSearch(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.page = 0;

        if (!term?.trim()) {
          return of(null).pipe(
            tap(() => this.loadCurrencies())
          );
        }

        return this.configService.searchAllCurrencies({
          page: this.page,
          size: this.size,
          sortBy: this.sortBy,
          direction: this.direction,
          searchValue: term.trim()
        });
      })
    ).subscribe({
      next: (res: any) => {
        if (!res) return;
        this.currencies = res.data || [];
        this.totalDataCount = res.totalItems ?? this.currencies.length;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Search failed:', err);
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      }
    });
  }

  openCurrencyDialog(
    mode: "add" | "view" | "update" | "delete",
    data?: any
  ): void {
    const dialogRef = this.dialog.open(AddCurrencyComponent, {
      width: "920px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "90vh",
      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      panelClass: "currency-dialog-panel",
      data: { mode, row: data },
    });

    dialogRef.afterClosed().subscribe(() => {
      this.refresh();
    });
  }

  addCurrency(): void {
    this.openCurrencyDialog("add");
  }

  editCurrency(data: any): void {
    this.openCurrencyDialog("update", data);
  }

  viewCurrency(data: any): void {
    this.router.navigate([
      "/admin/configurations/glconfigs/currency/view",
      data.id,
    ]);
  }

  deleteCurrency(data: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Currency",
        message: `
    Are you sure you want to delete
    "<strong>${data.currencyName}</strong>"?
    This will disable the currency and its associated
    configuration from the system. Please ensure you
    no longer need this currency before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe({
      next: (confirmed: boolean) => {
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
      }
    });
  }
}
