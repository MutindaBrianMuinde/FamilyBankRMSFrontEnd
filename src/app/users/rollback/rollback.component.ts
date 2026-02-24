import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ServiceService } from '../services/service.service';
import { forkJoin } from 'rxjs';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/http';
import { NavigationExtras, Router } from '@angular/router';

@Component({
  selector: 'app-rollback',
  standalone: false,
  templateUrl: './rollback.component.html',
  styleUrl: './rollback.component.sass'
})
export class RollbackComponent implements OnInit{
  pendingRollbacks: any[] = [];
  approvedRollbacks: any[] = [];
  rejectedRollbacks: any[] = [];
  filteredRollbacks: any[] = [];
  isLoading = true;

  statusOptions = [
    { id: 'PENDING_APPROVAL', name: 'Pending' },
    { id: 'APPROVED', name: 'Approved' },
    { id: 'REJECTED', name: 'Rejected' },
  ];

  selectedStatus: '' | 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED' = '';

  pendingColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Pending Reason", field: "reason", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  rejectedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Rejection Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  approvedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Approval Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  readonly defaultColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Gl Maintenance", field: "glMaintenanceName" },
    { label: "Pending Reason", field: "reason", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  allColumns = [...this.defaultColumns];

  readonly baseActions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.viewRollback(row),
    },
  ];

  readonly pendingActions = [
    ...this.baseActions,
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: any) => this.editRollback(row),
    },
    {
      label: "Approve",
      icon: "check_circle",
      onClick: (row: any) => this.approveRollback(row),
    },
    {
      label: "Reject",
      icon: "cancel",
      onClick: (row: any) => this.rejectRollback(row),
    },
  ];

  statusCards = [
    {
      key: 'PENDING_APPROVAL',
      title: 'Pending',
      count: () => this.pendingRollbacks.length,
      icon: 'pending.svg'
    },
    {
      key: 'APPROVED',
      title: 'Approved',
      count: () => this.approvedRollbacks.length,
      icon: 'approved.svg'
    },
    {
      key: 'REJECTED',
      title: 'Rejected',
      count: () => this.rejectedRollbacks.length,
      icon: 'rejected.svg'
    }
  ];

  constructor(
    private router: Router,
    private dialog: MatDialog,
    private rollbackService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.loadAllRollbacks();
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED') {
    this.onApprovalStatusFilterChange(status);
  }
  
  onApprovalStatusFilterChange(statusId: string | null): void {
    this.selectedStatus = statusId as any;

    switch (statusId) {
      case 'APPROVED':
        this.allColumns = this.approvedColumns;
        this.filteredRollbacks = [...this.approvedRollbacks];
      break;

      case 'PENDING_APPROVAL':
        this.allColumns = this.pendingColumns;
        this.filteredRollbacks = [...this.pendingRollbacks];
      break;

      case 'REJECTED':
        this.allColumns = this.rejectedColumns;
        this.filteredRollbacks = [...this.rejectedRollbacks];
      break;

      // default:
      //   // ALL RECORDS
      //   this.allColumns = [...this.defaultColumns];
      //   this.filteredRollbacks = [
      //     ...this.pendingRollbacks,
      //     ...this.approvedRollbacks,
      //     ...this.rejectedRollbacks,
      //   ];
      // break;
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
        .set('page', 0)
        .set('size', 10);

      params = params.append('sortBy', 'id');
      params = params.append('sortBy', 'asc');

      return params;
    };

    forkJoin({
      approved: this.rollbackService.fetchRollback(baseParams('APPROVED')),
      pending: this.rollbackService.fetchRollback(baseParams('PENDING_APPROVAL')),
      rejected: this.rollbackService.fetchRollback(baseParams('REJECTED')),
    }).subscribe({
      next: ({ approved, pending, rejected }) => {
        this.approvedRollbacks =
          (approved.result?.data || []).map(r => this.normalizeRollback(r));

        this.pendingRollbacks =
          (pending.result?.data || []).map(r => this.normalizeRollback(r));

        this.rejectedRollbacks =
          (rejected.result?.data || []).map(r => this.normalizeRollback(r));

        // Apply current filter AFTER loading all data
        this.selectedStatus = 'PENDING_APPROVAL';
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
      width: '700px',
      autoFocus: true,
      data: { actionType, data },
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
}