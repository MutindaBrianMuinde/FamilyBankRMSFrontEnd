import { Component, Input, OnDestroy, OnInit, ViewChild } from "@angular/core";
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatDialog, MatDialogConfig } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { Rows } from "lucide-angular";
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
  selector: 'app-tariffs-configurations',
  standalone: false,
  templateUrl: './tariffs-configurations.component.html',
  styleUrl: './tariffs-configurations.component.sass',
})
export class TariffsConfigurationsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference
  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Tariff Name", field: "tariffName", width: "15ch" },
    { label: "Tariff Type", field: "tariffType", width: "7ch" },
    { label: "Minimum Amount", field: "minimumAmount", width: "7ch" },
    { label: "Maximum Amount", field: "maximumAmount", width: "7ch" },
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
      permission: this.permissionsReference.VIEW_TARIFF,
      onClick: (row: any) => this.viewTariff(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_TARIFF,
      onClick: (row: any) => this.editTariff(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.permissionsReference.DELETE_TARIFF,
      onClick: (row: any) => this.deleteTariff(row),
    },
  ];

  tariffs: any[] = [];
  isLoading: boolean = true;

  page: number = 0;
  size: number = 200;
  sortBy: string = "id";
  direction: string = "desc";

  private searchSubject = new Subject<string>();

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    this.getTariffs(this.page, this.size, this.sortBy, this.direction);
    this.onSearchTariffs();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  refresh() {
    this.getTariffs(this.page, this.size, this.sortBy, this.direction);
  }

  getTariffs(
    page: number,
    size: number,
    sortBy: string,
    direction: string
  ) {
    this.isLoading = true;
    console.log('Loading all tariffs...');

    this.settlementService
      .getAllTariffs(page, size, sortBy, direction)
      .subscribe({
        next: (res) => {
          const allTariffs = res.result?.data || res;
          this.tariffs = allTariffs.filter((sub: any) => sub.status === true);
          this.isLoading = false;
        },
        error: (err) => {
          console.error("Error fetching tarrifs:", err);
          this.isLoading = false;
          this.snackbar.alertError(
            "Failed to load tariffs: " + err.message
          );
        }
      });
  }

  onSearchTariffs(searchTerm?: string): void {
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
            tap(() => this.getTariffs(this.page, this.size, this.sortBy, this.direction))
          );
        }
        return this.settlementService.searchAllTariffs({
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
        console.log('Search results received:', res);
        const allTariffs = res.data || [];
        this.tariffs = allTariffs.filter((sub: any) => sub.status === true);
        this.isLoading = false;
        if (this.tariffs.length > 0) {
          this.snackbar.alertSuccess(res.message || 'Search completed successfully');
        }
      },
      error: (err) => {
        console.error('Search operation failed:', err);
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      }
    });
  }

  viewTariff(data: any) {
    this.router.navigate([
      'admin/configurations/settlement/settlement-dashboard/edit-tariff',
      data.id
    ]);
  }

  editTariff(data: any) {
    this.router.navigate([
      'admin/configurations/settlement/settlement-dashboard/edit-tariff',
      data.id
    ]);
  }

  deleteTariff(data: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "520px",
      data: {
        title: "Delete Tariff",
        message: `Are you sure you want to delete "<strong>${data.tariffName}</strong>"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id) {
        this.settlementService.deleteTariff(data.id).subscribe({
          next: (response) => {
            this.snackbar.alertSuccess(response.message);
            this.refresh();
          },
          error: (err) => {
            this.snackbar.alertError(
              err.error?.message || "Failed to delete Tariff"
            );
          },
        });
      }
    });
  }

   addTariff() {
    this.router.navigate([
      'admin/configurations/settlement/settlement-dashboard/add-tariff',
    ]);
  }
}
