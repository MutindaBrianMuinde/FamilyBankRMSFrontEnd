import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ServiceService } from '../services/service.service';
import { Observable } from 'rxjs';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { PermissionsReference } from '../../data/types/permissions-reference';  
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

@Component({
  selector: 'app-rollback',
  standalone: false,
  templateUrl: './rollback.component.html',
  styleUrl: './rollback.component.sass'
})
export class RollbackComponent implements OnInit, AfterViewInit{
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
  page = 0;
  pageSize = 10;
  currentSortField: string = 'id';
  currentSortDirection: 'asc' | 'desc' = 'desc';
  searchTerm: any;

  statusOptions = [
    { id: 'PENDING_APPROVAL', name: 'Pending' },
    { id: 'APPROVED', name: 'Approved' },
    { id: 'REJECTED', name: 'Rejected' },
  ];

  dataSource: MatTableDataSource<any> = new MatTableDataSource<any>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selectedStatus: 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED' = 'PENDING_APPROVAL';

  pendingColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch", sortable: false },
    { label: "Pending Reason", field: "reason", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  rejectedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch", sortable: false },
    { label: "Rejection Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  approvedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch", sortable: false },
    { label: "Approval Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  readonly defaultColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName", width: "20ch", sortable: false },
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
    private snackbar: NotificationToastService,
    private rollbackService: ServiceService,
  ) {}

  ngOnInit(): void {
    this.loadAllRollbacks();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  onRollbackPaginationChange(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadAllRollbacks();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' }): void {
    this.currentSortField = event.field;
    this.currentSortDirection = event.direction;
    this.currentPage = 0; // Reset to first page when sorting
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
      break;

      case 'PENDING_APPROVAL':
        this.allColumns = this.pendingColumns;
      break;

      case 'REJECTED':
        this.allColumns = this.rejectedColumns;
      break;
    }

    this.applyFilter();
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

  get selectedTotalCount(): number {
    switch (this.selectedStatus) {
      case 'APPROVED':
        return this.totalApprovedCount;
      case 'PENDING_APPROVAL':
        return this.totalPendingCount;
      case 'REJECTED':
        return this.totalRejectedCount;
      default:
        return 0;
    }
  }

  private buildRollbackParams(status: 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED'): HttpParams {
    let params = new HttpParams()
      .set('requestStatus', status)
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());

    if (this.searchTerm) {
      params = params.set('searchTerm', this.searchTerm);
    }

    params = params.append('sortBy', this.currentSortField);
    params = params.append('sortBy', this.currentSortDirection);

    return params;
  }

  onSearchRollbacks(searchTerm: string): void {
    this.searchTerm = searchTerm && searchTerm.trim() !== '' 
      ? searchTerm.trim() 
      : null;

    this.currentPage = 0;

    // When clearing the search, restore the full backend total for the active status.
    if (!this.searchTerm) {
      this.pageSize = this.selectedTotalCount > 0 ? this.selectedTotalCount : this.pageSize;
    }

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

  loadAllRollbacks(): void {
    this.isLoading = true;

    const requests: Observable<any>[] = [
      this.rollbackService.fetchRollback(this.buildRollbackParams('APPROVED')),
      this.rollbackService.fetchRollback(this.buildRollbackParams('PENDING_APPROVAL')),
      this.rollbackService.fetchRollback(this.buildRollbackParams('REJECTED')),
    ];
    requests[0].subscribe(res => {
      this.approvedRollbacks = res.result?.data || res.result?.content || res;
      this.totalApprovedCount = res.result?.totalElements ?? res.result?.totalItems ?? this.approvedRollbacks.length;
      this.updateFilteredRollbacks();
      console.log('approved', res);
    });
    requests[1].subscribe(res => {
      this.pendingRollbacks = res.result?.data || res.result?.content || res;
      this.totalPendingCount = res.result?.totalElements ?? res.result?.totalItems ?? this.pendingRollbacks.length;
      this.updateFilteredRollbacks();
      console.log('pending', res);
    });
    requests[2].subscribe(res => {
      this.rejectedRollbacks = res.result?.data || res.result?.content || res;
      this.totalRejectedCount = res.result?.totalElements ?? res.result?.totalItems ?? this.rejectedRollbacks.length;
      this.updateFilteredRollbacks();
      console.log('rejected', res);
      this.isLoading = false;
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
    this.router.navigate(['/users/rollback/view', row.id]);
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

    const requests: Observable<any>[] = [
      this.rollbackService.fetchRollback(this.buildRollbackParams('APPROVED')),
      this.rollbackService.fetchRollback(this.buildRollbackParams('PENDING_APPROVAL')),
      this.rollbackService.fetchRollback(this.buildRollbackParams('REJECTED')),
    ];
    requests[0].subscribe(res => {
      this.approvedRollbacks = res.result?.data || res.result?.content || res;
      this.totalApprovedCount = res.result?.totalElements ?? res.result?.totalItems ?? this.approvedRollbacks.length;
      this.updateFilteredRollbacks();
      if (this.selectedStatus === 'APPROVED') {
        this.snackbar.alertSuccess(res.message);
      }
      console.log('approved', res);
    });
    requests[1].subscribe(res => {
      this.pendingRollbacks = res.result?.data || res.result?.content || res;
      this.totalPendingCount = res.result?.totalElements ?? res.result?.totalItems ?? this.pendingRollbacks.length;
      this.updateFilteredRollbacks();
      if (this.selectedStatus === 'PENDING_APPROVAL') {
        this.snackbar.alertSuccess(res.message);
      }
      console.log('pending', res);
    });
    requests[2].subscribe(res => {
      this.rejectedRollbacks = res.result?.data || res.result?.content || res;
      this.totalRejectedCount = res.result?.totalElements ?? res.result?.totalItems ?? this.rejectedRollbacks.length;
      this.updateFilteredRollbacks();
      console.log('rejected', res);
      if (this.selectedStatus === 'REJECTED') {
        this.snackbar.alertSuccess(res.message);
      }
      this.isLoading = false;
    });
  }
}