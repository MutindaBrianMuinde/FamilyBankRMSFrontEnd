import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { forkJoin, take } from 'rxjs';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-httum-config',
  standalone: false,
  templateUrl: './httum-config.component.html',
  styleUrl: './httum-config.component.sass',
})
export class HttumConfigComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  allData: { PENDING: any[]; APPROVED: any[]; PENDING_DELETE: any[] } = {
    PENDING: [],
    APPROVED: [],
    PENDING_DELETE: []
  };

  pending: any[] = [];
  approved: any[] = []
  pendingDeletion: any[] = [];
  filteredData: any[] = [];

  pendingSearchResults: any[] = [];
  approvedSearchResults: any[] = [];
  pendingDeletionSearchResults: any[] = [];

  isLoading = true;
  currentPage = 0;
  pageSize = 10;

  statusOptions = [
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING', name: 'PENDING' },
    { id: 'PENDING_DELETE', name: 'PENDING_DELETE' },
  ];

  selectedStatus: 'APPROVED' | 'PENDING' | 'PENDING_DELETE' = 'PENDING';

  baseColumns = [
    { label: "#", field: "index" },
    { label: "Module Name", field: "moduleName" },
    { label: "Transaction Category", field: "transactionCategory" },
    { label: "Source Type", field: "sourceType" },
    { label: "Customer Account", field: "customerAccountColumn" },
    { label: "Status", field: "approvalStatus", type: "badge" },
  ];

  view = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.viewHTTUMConfig(row)
    },
  ];

  pendingActions = [
    ...this.view,
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.editHTTUMConfig(row),
    },
    {
      label: "Approve",
      icon: "check_circle",
      permission: this.PermissionsReference.APPROVE_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.approveHTTTUMConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.deleteHTTUMConfig(row),
    },
  ];

  deletingActions = [
    ...this.view,
    {
      label: "Approve",
      icon: "check_circle",
      permission: this.PermissionsReference.APPROVE_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.approveHTTTUMConfig(row),
    },
  ];

  approvedActions = [
    ...this.view,
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.editHTTUMConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_HTTUM_CONFIGURATION,
      onClick: (row: any) => this.deleteHTTUMConfig(row),
    },
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private snackbar: NotificationToastService,
    private httumService: ServiceService,
  ) { }

  statusCards = [
    {
      key: 'PENDING',
      title: 'Pending',
      count: () => this.pending.length,
      icon: 'pending.svg'
    },
    {
      key: 'APPROVED',
      title: 'Approved',
      count: () => this.approved.length,
      icon: 'approved.svg'
    },
    {
      key: 'PENDING_DELETE',
      title: 'Pending Delete',
      count: () => this.pendingDeletion.length,
      icon: 'rejected.svg'
    }
  ];

  ngOnInit(): void {
    this.loadAllHTTUMConfig();
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'PENDING_DELETE') {
    this.onApprovalStatusFilterChange(status);
  }

  private normalizeToArray(data: any): any[] {
    if (!data) return [];
    if (Array.isArray(data)) return data;
    return [data];
  }

  onApprovalStatusFilterChange(statusId: string | null): void {
    this.selectedStatus = statusId as any;
    this.applySearchFilter();
  }

  applySearchFilter(searchValue: string = '') {
    const normalizedSearch = searchValue.trim().toLowerCase();

    if (normalizedSearch) {
      // SEARCH ACTIVE → merge all statuses
      this.filteredData = [
        ...this.allData.PENDING,
        ...this.allData.APPROVED,
        ...this.allData.PENDING_DELETE
      ].filter(item =>
        Object.values(item).some(val =>
          String(val).toLowerCase().includes(normalizedSearch)
        )
      );
    } else {
      // NO SEARCH → apply status filter
      switch (this.selectedStatus) {
        case 'PENDING':
          this.filteredData = [...this.allData.PENDING];
          break;
        case 'APPROVED':
          this.filteredData = [...this.allData.APPROVED];
          break;
        case 'PENDING_DELETE':
          this.filteredData = [...this.allData.PENDING_DELETE];
          break;
      }
    }
  }

  get currentActions(): any[] {
    switch (this.selectedStatus) {
      case 'PENDING':
        return this.pendingActions;

      case 'APPROVED':
        return this.approvedActions;

      case 'PENDING_DELETE':
        return this.deletingActions;

      default:
        // ALL RECORDS
        return this.view;
    }
  }

  loadAllHTTUMConfig(): void {
    this.isLoading = true;
    const baseParams = (status: string) => new HttpParams().set('status', status);

    forkJoin({
      approved: this.httumService.fetchHTTUMConfig(baseParams('APPROVED')),
      pending: this.httumService.fetchHTTUMConfig(baseParams('PENDING')),
      pending_delete: this.httumService.fetchHTTUMConfig(baseParams('PENDING_DELETE')),
    }).subscribe({
      next: ({ approved, pending, pending_delete }) => {
        this.allData.APPROVED = this.normalizeToArray(approved);
        this.allData.PENDING = this.normalizeToArray(pending);
        this.allData.PENDING_DELETE = this.normalizeToArray(pending_delete);

        this.approved = this.allData.APPROVED;
        this.pending = this.allData.PENDING;
        this.pendingDeletion = this.allData.PENDING_DELETE;

        this.onApprovalStatusFilterChange(this.selectedStatus);
        this.isLoading = false;
      },
      error: () => (this.isLoading = false),
    });
  }

  addHTTUMConfig(): void {
    console.log('Navigating to add upload file config...');
    this.router.navigate(['/admin/dashboard/upload-file-config/add']);
  }

  viewHTTUMConfig(row: any) {
    console.log('Navigating to view upload file config...', row);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        status: row.approvalStatus,
      }
    };
    console.log('view', navigationExtras)

    this.router.navigate(['/admin/dashboard/upload-file-config/view', row.id], navigationExtras);
  }

  editHTTUMConfig(row: any): void {
    console.log('Edit clicked for row:', row);
    this.router.navigate(['edit', row.id], {
      relativeTo: this.route,
      state: { httumConfig: row }
    });
  }

  updateSearch(event: any[] | string) {
    // Handle both array and string inputs
    if (typeof event === 'string') {
      this.searchGen(this.currentPage, this.pageSize, event);
    } else {
      this.searchGen(event[0], event[1], event[2]);
    }
  }

  searchGen(page: number, size: number, value: string) {
    this.isLoading = true;

    if (!value) {
      // Clear search results to show default records
      this.approvedSearchResults = [];
      this.pendingSearchResults = [];
      this.pendingDeletionSearchResults = [];
      this.applySearchFilter();
      this.isLoading = false;
      return;
    }

    const baseParams = (status: string) => {
      return new HttpParams()
        .set('page', this.currentPage.toString())
        .set('size', this.pageSize.toString())
        .set("status", status)
        .set("searchValue", value);
    };

    forkJoin({
      approved: this.httumService.globalHTTUMConfigSearch(baseParams('APPROVED')),
      pending: this.httumService.globalHTTUMConfigSearch(baseParams('PENDING')),
      pending_delete: this.httumService.globalHTTUMConfigSearch(baseParams('PENDING_DELETE')),
    }).subscribe({
      next: ({ approved, pending, pending_delete }) => {
        this.approvedSearchResults = this.normalizeToArray(approved.entity?.data);
        this.pendingSearchResults = this.normalizeToArray(pending.entity?.data);
        this.pendingDeletionSearchResults = this.normalizeToArray(pending_delete.entity?.data);

        this.applySearchFilter();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error searching upload file configs', err);
        this.isLoading = false;
      },
    });
  }

  approveHTTTUMConfig(data) {
    console.log('data', data);
    if (data.approvalStatus === 'PENDING_DELETE') {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: "820px",
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "85vh",

        panelClass: "confirm-dialog-panel",

        autoFocus: false,
        restoreFocus: true,
        disableClose: false,
        data: {
          title: 'Delete Upload File Configuration',
          message: `Are you sure you want to delete this configuration "${data.moduleName}"? This action cannot be undone.`,
          confirmText: 'Delete',
          cancelText: 'Cancel',
        }
      });

      dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(result => {
        this.isLoading = true;
        this.httumService.verifyHTTUMConfig(data.id).subscribe({
          next: (data) => {
            this.isLoading = false;
            dialogRef.close(true);
            this.snackbar.alertSuccess(`Successfully deleted Upload File Configuration: "${data.moduleName}"`);
            this.loadAllHTTUMConfig();
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||
              err?.error?.message ||
              'Approval failed';
            this.isLoading = false;
            dialogRef.close(true);
            this.snackbar.alertError(errorMessage);
          }
        });
      });
    } else if (data.approvalStatus === 'PENDING') {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: "820px",
        maxWidth: "calc(100vw - 32px)",
        maxHeight: "85vh",

        panelClass: "confirm-dialog-panel",

        autoFocus: false,
        restoreFocus: true,
        disableClose: false,
        data: {
          title: 'Approve Upload File Configuration',
          message: `Are you sure you want to approve this configuration "${data.moduleName}"?`,
          confirmText: 'Approve',
          cancelText: 'Cancel',
        }
      });

      dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(result => {
        this.isLoading = true;
        this.httumService.verifyHTTUMConfig(data.id).subscribe({
          next: (res) => {
            this.isLoading = false;
            dialogRef.close(true);
            this.snackbar.alertSuccess(res.message);
            this.loadAllHTTUMConfig();
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||
              err?.error?.message ||
              'Approval failed';
            this.isLoading = false;
            dialogRef.close(true);
            this.snackbar.alertError(errorMessage);
          }
        });
      });
    }
  }

  deleteHTTUMConfig(data) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Upload File Configuration",
        message: `
    Are you sure you want to delete
    "<strong>${data.moduleName}</strong>"?
    This will delete the configuration from the system. Please ensure you
    no longer need this configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(result => {
      this.isLoading = true;
      this.httumService.deleteHTTUMConfig(data.id).subscribe({
        next: (res) => {
          this.isLoading = false;
          dialogRef.close(true);
          this.snackbar.alertSuccess(res.message);
          this.loadAllHTTUMConfig();
        },
        error: (err) => {
          console.error('Delete failed:', err);
          const errorMessage =
            err?.error?.error ||
            err?.error?.message ||
            'Delete failed';
          this.isLoading = false;
          dialogRef.close(true);
          this.snackbar.alertError(errorMessage);
        }
      });
    });
  }
}