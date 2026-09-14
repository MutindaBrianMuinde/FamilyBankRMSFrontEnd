import { Component, OnInit, OnDestroy, ViewChild } from "@angular/core";
import { Observable, Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatTableDataSource } from "@angular/material/table";
import { Router } from "@angular/router";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService, ModuleType } from "../services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";
import { ViewModuleTypesComponent } from "./view-module-types/view-module-types.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ModuleTypeImportDialogComponent } from "./module-type-import-dialog/module-type-import-dialog.component";

export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;
  maxChars?: number;
}

@Component({
  selector: "app-module-types",
  standalone: false,
  templateUrl: "./module-types.component.html",
  styleUrl: "./module-types.component.scss",
})
export class ModuleTypesComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  displayedColumns: string[] = ["id", "moduleName", "status", "actions"];
  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Module Name", field: "moduleName" },
    { label: "Process Type", field: "processType" },
    { label: "Recon Type", field: "reconType", width: "10ch" },
    { label: "Status", field: "status", type: "badge" },
  ];
  dataSource!: MatTableDataSource<any>;

  private searchSubject = new Subject<string>();
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  moduleTypes: any[] = [];
  totalDataCount = 0;
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "desc";
  currentSearchTerm = '';

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.permissionsReference.VIEW_MODULE_TYPE,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/module-types/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.permissionsReference.EDIT_MODULE_TYPE,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/module-types/edit",
          row.id,
        ]),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.permissionsReference.DELETE_MODULE_TYPE,
      onClick: (row: any) => this.confirmDelete(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
  ];

  constructor(
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
  ) { }

  ngOnInit(): void {
    this.getModules();
    this.onSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  onSearch(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.currentSearchTerm = searchTerm?.trim() ?? '';
      this.searchSubject.next(this.currentSearchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.page = 0;
        this.currentSearchTerm = term?.trim() ?? '';

        if (!this.currentSearchTerm) {
          return of(null).pipe(
            tap(() => this.getModules())
          );
        }

        return this.configService.searchAllModuleTypes({
          page: this.page,
          size: this.size,
          sortBy: this.sortBy,
          direction: this.direction,
          searchValue: this.currentSearchTerm
        });
      })
    ).subscribe({
      next: (res: any) => {
        if (!res) return;
        this.page = res.currentPage ?? this.page;
        this.moduleTypes = (res.data || []).map((item: any, index: number) => ({
          ...item,
          index: this.page * this.size + index + 1,
        }));
        this.totalDataCount = res.totalItems ?? this.moduleTypes.length;
        this.isLoading = false;
        if (this.moduleTypes.length > 0) this.snackbar.alertSuccess(res.message || 'Search completed successfully');
      },
      error: (err) => {
        console.error('Search failed:', err);
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      }
    });
  }

  getModules(): void {
    this.isLoading = true;
    this.moduleTypes = [];

    this.configService
      .getTableModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          const rawData = (res as any)?.result?.data || (res as any)?.result?.content || [];
          this.page = (res as any)?.result?.currentPage ?? this.page;
          this.totalDataCount = (res as any)?.result?.totalItems ?? (res as any)?.result?.totalElements ?? rawData.length;
          this.moduleTypes = rawData.map((item: any, index: number) => ({
            ...item,
            index: this.page * this.size + index + 1,
          }));
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Full error object:', err);
          this.moduleTypes = [];
          this.isLoading = false;
          this.snackbar.alertError(
            'Failed to load Module Types: ' + (err?.message || 'Unknown error')
          );
        },
      });
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    if (this.currentSearchTerm) {
      this.onSearch();
    } else {
      this.getModules();
    }
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }) {
    this.sortBy = event.field;
    this.direction = event.direction || 'asc';
    this.page = 0;
    if (this.currentSearchTerm) {
      this.onSearch();
    } else {
      this.getModules();
    }
  }

  viewModuleType(data: any): void {
    this.dialog.open(ViewModuleTypesComponent, {
      width: '30%',
      height: '100vh',
      position: { top: '0', right: '0' },
      data: { id: data.id },
      panelClass: 'right-side-dialog'
    });
  }
  refresh(): void {
    this.getModules();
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

  addModuleType(): void {
    this.router.navigate([
      "/admin/configurations/module-types/add",
    ]);
  }

  viewModules(row: any) {
    this.dialog.open(ViewModuleTypesComponent, {
      width: '1000px',
      data: { module: row }
    });
  }

  onHeaderButton(id: string) {
    if (id === "create") this.addModuleType();
  }

  onImportButtonClick(): void {
    const dialogRef = this.dialog.open(ModuleTypeImportDialogComponent, {
      width: '560px',
      panelClass: 'app-confirm-dialog'
    });

    dialogRef.afterClosed().subscribe((payload: any) => {
      if (!payload) {
        return;
      }
      this.configService.importModuleType(payload).subscribe({
        next: (res: any) => {
          this.snackbar.alertSuccess(res?.message || 'Module import completed successfully');
          this.refresh();
        },
        error: (err) => {
          this.snackbar.alertError(err?.error?.message || err?.message || 'Module import failed');
        }
      });
    });
  }

  confirmDelete(data: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "920px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",
      panelClass: "confirm-dialog-panel",
      autoFocus: false,
      restoreFocus: true,
      disableClose: false,
      data: {
        title: "Delete Module Type",
        message: `
        Are you sure you want to delete
        "<strong>${data.moduleName}</strong>"?

        You can either soft delete the module type, which preserves
        its configuration and historical references, or permanently
        hard delete it and remove its associated configuration.
        Please choose the appropriate action below.
      `,
        confirmText: "Hard Delete",
        confirmResult: "hard-delete",
        confirmPermission: this.permissionsReference.HARD_DELETE_MODULE_TYPE,

        secondaryConfirmText: "Soft Delete",
        secondaryResult: "soft-delete",
        secondaryPermission: this.permissionsReference.DELETE_MODULE_TYPE,

        cancelText: "Cancel",
        isWarning: true,
      },
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (!result) return;
      if (result === "soft-delete") this.performSoftDelete(data);
      if (result === "hard-delete") this.performHardDelete(data);
    });
  }

  private performSoftDelete(data: any): void {
    this.configService.deleteModuleType(data.id).subscribe({
      next: (res: any) => {
        this.snackbar.alertSuccess(
          res?.message ||
          `Module type "${data.moduleName}" soft deleted successfully!`
        );

        this.refresh();
      },

      error: (err) => {
        console.error("Soft delete failed:", err);

        this.snackbar.alertError(
          err?.error?.message ||
          `Failed to soft delete module type: ${data.moduleName}`
        );
      },
    });
  }

  private performHardDelete(data: any): void {
    this.configService.hardDeleteModuleType(data.id).subscribe({
      next: (res: any) => {
        this.snackbar.alertSuccess(
          res?.message ||
          `Module type "${data.moduleName}" permanently deleted successfully!`
        );

        this.refresh();
      },

      error: (err) => {
        console.error("Hard delete failed:", err);

        this.snackbar.alertError(
          err?.error?.message ||
          `Failed to permanently delete module type: ${data.moduleName}`
        );
      },
    });
  }

  // confirmHardDelete(row: any) {
  //   const dialogRef = this.dialog.open(ConfirmDialogComponent, {
  //     width: '600px',
  //     data: {
  //       title: 'Hard Delete Module Type',
  //       message: `Are you sure you want to hard delete the module type "${row.moduleName}" and all related configuration records? This action is permanent and cannot be undone.`,
  //       confirmText: 'Hard Delete',
  //       cancelText: 'Cancel',
  //     }
  //   });

  //   dialogRef.afterClosed().subscribe(result => {
  //     if (result) {
  //       this.configService.hardDeleteModuleType(row.id).subscribe({
  //         next: () => {
  //           this.snackbar.alertSuccess(`Module type "${row.moduleName}" hard deleted successfully!`);
  //           this.refresh();
  //         },
  //         error: (err) => {
  //           console.error('Hard delete failed:', err);
  //           this.snackbar.alertError(err?.error?.message || `Failed to hard delete module type: ${err.message}`);
  //         }
  //       });
  //     }
  //   });
  // }

  confirmHardDelete(data: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Hard Delete Module Type",
        message: `
    Are you sure you want to delete
    "<strong>${data.moduleName}</strong>"?
    This will permantly delete the module type and its associated
    configuration from the system. This action is permanent and cannot be undone..
  `,
        confirmText: "Hard Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.configService.hardDeleteModuleType(data.id).subscribe({
          next: () => {
            this.snackbar.alertSuccess(`Module type "${data.moduleName}" hard deleted successfully!`);
            this.refresh();
          },
          error: (err) => {
            console.error('Hard delete failed:', err);
            this.snackbar.alertError(err?.error?.message || `Failed to hard delete module type: ${err.message}`);
          }
        });
      }
    });
  }

}
