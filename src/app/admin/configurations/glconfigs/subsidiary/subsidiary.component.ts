import { Component, OnDestroy, OnInit } from "@angular/core";
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatDialog } from "@angular/material/dialog";
import { Router } from "@angular/router";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from "../services/configshandler.service";
import { AddSubsidiaryComponent } from "./add-subsidiary/add-subsidiary.component";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;
  maxChars?: number;
}

@Component({
  selector: "app-subsidiary",
  templateUrl: "./subsidiary.component.html",
  styleUrl: "./subsidiary.component.sass",
  standalone: false,
})
export class SubsidiaryComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference
  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Subsidiary Name", field: "subsidiaryName", width: "15ch" },
    { label: "Subsidiary Code", field: "subsidiaryCode", width: "7ch" },
    { label: "Short Name", field: "shortName", width: "7ch" },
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
      permission: this.permissionsReference.VIEW_SUBSIDIARY,
      onClick: (row: any) => this.viewsubsidiary(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_SUBSIDIARY,
      onClick: (row: any) => this.editsubsidiary(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.permissionsReference.DELETE_SUBSIDIARY,
      onClick: (row: any) => this.deletesubsidiary(row),
    },
  ];

  subsidiaries: any[] = [];
  isLoading: boolean = true;
  totalDataCount = 0;
  page: number = 0;
  size: number = 10;
  sortBy: string = "id";
  direction: string = "desc";

  private searchSubject = new Subject<string>();

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService
  ) { }

  ngOnInit(): void {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
    this.onSearchSubs();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  refresh() {
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  getSubsidiaries(
    page: number,
    size: number,
    sortBy: string,
    direction: string
  ) {
    this.isLoading = true;

    this.configService
      .getAllSubsidiaries(page, size, sortBy, direction)
      .subscribe({
        next: (res) => {
          const allSubs = res.result?.data || res.result?.content || res;
          this.totalDataCount = res.result?.totalElements ?? res.result?.totalItems ?? allSubs.length;
          this.subsidiaries = allSubs;
          this.isLoading = false;
        },
        error: (err) => {
          console.error("Error fetching subsidiaries:", err);
          this.isLoading = false;
          this.snackbar.alertError(
            "Failed to load subsidiaries: " + err.message
          );
        }
      });
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }) {
    this.sortBy = event.field;
    this.direction = event.direction || 'asc';
    this.page = 0;
    this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction);
  }

  onSearchSubs(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      console.log('Search input emitted from template:', searchTerm);
      this.searchSubject.next(searchTerm);
      return;
    }

    console.log('Initializing debounced search subscriber...');
    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.page = 0;

        if (!term?.trim()) {
          console.log('Search term empty, reloading original list.');
          return of(null).pipe(
            tap(() => this.getSubsidiaries(this.page, this.size, this.sortBy, this.direction))
          );
        }

        console.log('Triggering backend search API for:', term.trim());
        return this.configService.searchAllSubsidiaries({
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
        const allSubs = res.data || [];
        this.subsidiaries = allSubs.filter((sub: any) => sub.status === true);
        this.totalDataCount = res.totalItems ?? this.subsidiaries.length;
        this.isLoading = false;
        if (this.subsidiaries.length > 0) {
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

  viewsubsidiary(data: any) {
    this.router.navigate([
      '/admin/configurations/view-subsidiary',
      data.id
    ]);
  }

  editsubsidiary(data: any) {
    this.openSubsidiaryDialog("update", data);
  }

  deletesubsidiary(data: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Subsidiary",
        message: `
    Are you sure you want to delete
    "<strong>${data.subsidiaryName}</strong>"?
    This will disable the subsidiary and its associated
    configuration from the system. Please ensure you
    no longer need this subsidiary before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id) {
        this.configService.deleteSub(data.id).subscribe({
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

  addSubsidiary() {
    this.openSubsidiaryDialog("add");
  }

  private openSubsidiaryDialog(
    mode: "add" | "view" | "update" | "delete",
    data?: any
  ) {
    const dialogRef = this.dialog.open(AddSubsidiaryComponent, {
      width: "960px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "90vh",
      panelClass: ["clean-dialog", "top-aligned-dialog"],
      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: { mode, row: data },
    });

    dialogRef.afterClosed().subscribe(() => this.refresh());
  }
}
