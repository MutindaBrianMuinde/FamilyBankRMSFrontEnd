import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ServiceService } from '../services/service.service';
import { forkJoin } from 'rxjs';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/http';
import { NavigationExtras, Router } from '@angular/router';
import { PermissionsReference } from '../../data/types/permissions-reference';  
import { SnackbarService } from 'src/app/shared/services/snackbar.service';

@Component({
  selector: 'app-rollback',
  standalone: false,
  templateUrl: './rollback.component.html',
  styleUrl: './rollback.component.sass'
})
export class RollbackComponent implements OnInit{
  protected readonly PermissionsReference = PermissionsReference; 
  pendingRollbacks: any[] = [];
  approvedRollbacks: any[] = [];
  rejectedRollbacks: any[] = [];
  filteredRollbacks: any[] = [];
  totalApprovedCount = 0;
  totalPendingCount = 0;
  totalRejectedCount = 0;
  isLoading = true;
  currentPage = 0;
  pageSize = 1000;
  searchTerm: any;

  statusOptions = [
    { id: 'PENDING_APPROVAL', name: 'Pending' },
    { id: 'APPROVED', name: 'Approved' },
    { id: 'REJECTED', name: 'Rejected' },
  ];

  selectedStatus: 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED' = 'PENDING_APPROVAL';

  pendingColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch" },
    { label: "Pending Reason", field: "reason", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  rejectedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch" },
    { label: "Rejection Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  approvedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch" },
    { label: "Approval Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  readonly defaultColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch" },
    { label: "Pending Reason", field: "reason", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  allColumns = [...this.defaultColumns];

  readonly baseActions = [
    {
      label: 'View',
      icon: 'visibility',
      permission: this.PermissionsReference.VIEW_ROLLBACK,  
      onClick: (row: any) => this.viewRollback(row),
    },
  ];

  readonly pendingActions = [
    ...this.baseActions,
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_ROLLBACK,
      onClick: (row: any) => this.editRollback(row),
    },
    {
      label: "Approve",
      icon: "check_circle",
      permission: this.PermissionsReference.APPROVE_ROLLBACK,
      onClick: (row: any) => this.approveRollback(row),
    },
    {
      label: "Reject",
      icon: "cancel",
      permission: this.PermissionsReference.REJECT_ROLLBACK,
      onClick: (row: any) => this.rejectRollback(row),
    },
  ];

  statusCards = [
    {
      key: 'PENDING_APPROVAL',
      title: 'Pending',
      count: () => this.totalPendingCount,
      icon: 'pending.svg'
    },
    {
      key: 'APPROVED',
      title: 'Approved',
      count: () => this.totalApprovedCount,
      icon: 'approved.svg'
    },
    {
      key: 'REJECTED',
      title: 'Rejected',
      count: () => this.totalRejectedCount,
      icon: 'rejected.svg'
    }
  ];

  constructor(
    private router: Router,
    private dialog: MatDialog,
    private snackbar: SnackbarService,
    private rollbackService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.loadAllRollbacks();
  }

  onRollbackPaginationChange(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED') {
    this.onApprovalStatusFilterChange(status);
  }
  
  onApprovalStatusFilterChange(statusId: string | null): void {
    this.selectedStatus = statusId as any;

    switch (statusId) {
      case 'APPROVED':
        this.allColumns = this.approvedColumns;
      break;

      case 'PENDING_APPROVAL':
        this.allColumns = this.pendingColumns;
      break;

      case 'REJECTED':
        this.allColumns = this.rejectedColumns;
      break;
    }

    // Only filter locally if NOT searching
    if (!this.searchTerm) {
      this.applyFilter();
    }
  }

  get currentActions(): any[] {
    switch (this.selectedStatus) {
      case 'PENDING_APPROVAL':
        return this.pendingActions;

      case 'APPROVED':
      case 'REJECTED':
        return this.baseActions;

      default:
        // ALL RECORDS
        return this.baseActions;
    }
  }
  
  updateFilteredRollbacks(): void {
    this.onApprovalStatusFilterChange(this.selectedStatus || null);
  }

  onSearchRollbacks(searchTerm: string): void {
    this.searchTerm = searchTerm && searchTerm.trim() !== '' 
      ? searchTerm.trim() 
      : null;

    this.currentPage = 0;

    // Call backend search instead of local filtering
    this.searchRollbacks();
  }

  applyFilter(): void {
    switch (this.selectedStatus) {
      case 'APPROVED':
        this.filteredRollbacks = [...this.approvedRollbacks];
        break;
      case 'PENDING_APPROVAL':
        this.filteredRollbacks = [...this.pendingRollbacks];
        break;
      case 'REJECTED':
        this.filteredRollbacks = [...this.rejectedRollbacks];
        break;
    }
  }

  private normalizeRollback(row: any): any {
    return {
      ...row,
      glMaintenanceName: Array.isArray(row.glMaintenanceName)
        ? row.glMaintenanceName[0]
        : row.glMaintenanceName
    };
  }

  loadAllRollbacks(): void {
    this.isLoading = true;

    const baseParams = (status: string) => {
      let params = new HttpParams()
        .set('requestStatus', status)
        .set('page', this.currentPage.toString())
        .set('size', this.pageSize.toString());

      params = params.append('sortBy', 'id');
      params = params.append('sortBy', 'desc');

      return params;
    };

    forkJoin({
      approved: this.rollbackService.fetchRollback(baseParams('APPROVED')),
      pending: this.rollbackService.fetchRollback(baseParams('PENDING_APPROVAL')),
      rejected: this.rollbackService.fetchRollback(baseParams('REJECTED')),
    }).subscribe({
      next: ({ approved, pending, rejected }) => {
        this.approvedRollbacks = (approved.result?.data || []).map(r => this.normalizeRollback(r));
        this.pendingRollbacks = (pending.result?.data || []).map(r => this.normalizeRollback(r));
        this.rejectedRollbacks = (rejected.result?.data || []).map(r => this.normalizeRollback(r));

        this.totalApprovedCount = this.approvedRollbacks.length;
        this.totalPendingCount = this.pendingRollbacks.length;
        this.totalRejectedCount = this.rejectedRollbacks.length;

        this.updateFilteredRollbacks();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading rollbacks', err);
        this.isLoading = false;
      }
    });
  }

  openRollbackDialog(actionType: 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT', data?: any) {
    const dialogRef = this.dialog.open(AddRollbackComponent, {
      width: '900px',
      autoFocus: true,
      data: { 
        actionType, 
        rollback: data
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result === 'success') {
        this.loadAllRollbacks();
      }
    });
  }

  viewRollback(row: any): void {
    console.log("Rollback being sent:", row);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        status: row.requestStatus,
      }
    };
    console.log('view', navigationExtras)
    this.router.navigate(['/users/rollback/view', row.id], navigationExtras);
  }

  addRollback(): void {
    this.openRollbackDialog("ADD");
  }

  editRollback(data: any): void {
    this.openRollbackDialog("UPDATE", data);
  }

  approveRollback(data: any): void {
    this.openRollbackDialog ("APPROVE", data);
  }

  rejectRollback(data: any): void {
    this.openRollbackDialog("REJECT", data);
  }

  searchRollbacks(): void {
    this.isLoading = true;

    const baseParams = (status: string) => {
      let params = new HttpParams()
        .set('requestStatus', status)
        .set('page', this.currentPage.toString())
        .set('size', this.pageSize.toString());

      if (this.searchTerm) {
        params = params.set('searchTerm', this.searchTerm);
      }

      params = params.append('sortBy', 'id');
      params = params.append('sortBy', 'desc');

      return params;
    };

    forkJoin({
      approved: this.rollbackService.fetchRollback(baseParams('APPROVED')),
      pending: this.rollbackService.fetchRollback(baseParams('PENDING_APPROVAL')),
      rejected: this.rollbackService.fetchRollback(baseParams('REJECTED')),
    }).subscribe({
      next: ({ approved, pending, rejected }) => {
        this.approvedRollbacks = (approved.result?.data || []).map(r => this.normalizeRollback(r));
        this.pendingRollbacks = (pending.result?.data || []).map(r => this.normalizeRollback(r));
        this.rejectedRollbacks = (rejected.result?.data || []).map(r => this.normalizeRollback(r));

        this.totalApprovedCount = this.approvedRollbacks.length;
        this.totalPendingCount = this.pendingRollbacks.length;
        this.totalRejectedCount = this.rejectedRollbacks.length;

        // Combine all results when searching
        if (this.searchTerm) {
          this.filteredRollbacks = [
            ...this.pendingRollbacks,
            ...this.approvedRollbacks,
            ...this.rejectedRollbacks
          ];
        } else {
          this.updateFilteredRollbacks();
        }

        this.isLoading = false;

        // SHOW MESSAGE BASED ON SELECTED STATUS
        let message = '';

        if (this.searchTerm) {
          // When searching → depend on selected card
          switch (this.selectedStatus) {
            case 'APPROVED':
              message = approved.message;
              break;
            case 'PENDING_APPROVAL':
              message = pending.message;
              break;
            case 'REJECTED':
              message = rejected.message;
              break;
            default:
              // If no specific status → generic
              message = 'Search completed successfully';
          }
        } else {
          // Normal load
          message = 'Data loaded successfully';
        }

        this.snackbar.alertSuccess(message);
      },
      error: (err) => {
        console.error('Error searching rollbacks', err);
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      }
    });
  }
}