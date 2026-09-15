import { Component, OnInit, OnDestroy, ViewChild } from "@angular/core";
import { Observable, Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { SettlementService } from "../../../services/settlement-service";



export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;
  maxChars?: number;
}


@Component({
  selector: "app-rates-configurations",
  standalone: false,
  templateUrl: "./rates-configurations.component.html",
  styleUrls: ["./rates-configurations.component.sass"],
})
export class RatesConfigurationsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  displayedColumns: string[] = ["id", "percentage", "rateType", "moduleTypeName", "status", "actions"];
  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Percentage", field: "percentage", width: "10ch" },
    { label: "Rate Type", field: "rateType", width: "10ch" },
    { label: "Module", field: "moduleTypeName" },
    { label: "Status", field: "status", type: "badge" },
  ];
  dataSource!: MatTableDataSource<any>;

  private searchSubject = new Subject<string>();
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  rateConfigs: any[] = [];

  page = 0;
  size = 1000;
  sortBy = "id";
  direction = "desc";
  totalItems = 0;

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.permissionsReference.VIEW_RATES_CONFIG,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/settlement/rate-configs/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_RATES_CONFIG,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/settlement/rate-configs/edit",
          row.id
        ]),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.permissionsReference.DELETE_RATES_CONFIG,
      onClick: (row: any) => this.confirmDelete(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
  ];

  constructor(
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
  ) { }

  ngOnInit(): void {
    this.getRateConfigs();
    this.onSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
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
        return this.settlementService.getAllRateConfigs(
          this.page,
          this.size,
          this.sortBy,
          this.direction,
          term?.trim() || undefined
        );
      })
    ).subscribe({
      next: (res: any) => {
        this.rateConfigs = (res.data || []).map((item, index) => ({
          ...item,
          index: index + 1 + (this.page * this.size)
        }));
        this.totalItems = res.totalItems || 0;
        this.isLoading = false;
        if (this.rateConfigs.length > 0 && searchTerm) {
          this.snackbar.alertSuccess(res.message || 'Search completed successfully');
        }
      },
      error: (err) => {
        console.error('Search failed:', err);
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      }
    });
  }

  getRateConfigs(): void {
    this.isLoading = true;
    this.settlementService
      .getAllRateConfigs(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.rateConfigs = (res.data || []).map((item, index) => ({
            ...item,
            index: index + 1 + (this.page * this.size)
          }));
          this.totalItems = res.totalItems || 0;
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Full error object:', err);
          this.rateConfigs = [];
          this.isLoading = false;
          this.snackbar.alertError(
            'Failed to load Rate Configs: ' + (err?.message || 'Unknown error')
          );
        },
      });
  }


  refresh(): void {
    this.getRateConfigs();
  }

  onPageChange(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    this.getRateConfigs();
  }

  applyFilter(event: Event | string): void {
    let filterValue = "";
    if (typeof event === "string") {
      filterValue = event;
    } else {
      filterValue = (event.target as HTMLInputElement).value;
    }
    this.onSearch(filterValue);
  }

  addRates(): void {
    this.router.navigate([
      "/admin/configurations/settlement/rate-configs/configure",
    ]);
  }


  onHeaderButton(id: string) {
    if (id === "create") this.addRates();
  }

  confirmDelete(row: any) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Rate Configuration",
        message: `
    Are you sure you want to delete
    "<strong>${row.rateType}" for module "${row.moduleTypeName}</strong>"?
    This will delete the configuration from the system. Please ensure you
    no longer need this configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.settlementService.deleteRateConfig(row.id).subscribe({
          next: () => {
            this.snackbar.alertSuccess(`Rate configuration "${row.rateType}" deleted successfully!`);
            this.refresh();
          },
          error: (err) => {
            console.error('Delete failed:', err);
            this.snackbar.alertError(`Failed to delete rate configuration: ${err.message}`);
          }
        });
      }
    });
  }
}
