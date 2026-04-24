import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ServiceService } from '../services/service.service';
import { forkJoin } from 'rxjs';
import { AddRollbackComponent } from './add-rollback/add-rollback.component';
import { HttpParams } from '@angular/common/http';
import { NavigationExtras, Router } from '@angular/router';
import { PermissionsReference } from '../../data/types/permissions-reference';  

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
  pageSize = 100;
  searchReconDate: string | null = null;
  searchRequestedBy: string | null = null;
  searchDateFrom: string | null = null;
  searchTerm: any;
  currentSearchParsed: any = null;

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
    { label: "Module Name", field: "moduleTypeName" },
    { label: "Pending Reason", field: "reason", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  rejectedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName" },
    { label: "Rejection Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  approvedColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy", width: "12ch" },
    { label: "Module Name", field: "moduleTypeName" },
    { label: "Approval Reason", field: "verifierRemarks", width: "20ch" },
    { label: "Status", field: "requestStatus", type: "badge" },
  ];

  readonly defaultColumns = [
    { label: "#", field: "index" },
    { label: "Recon Date", field: "reconDate", type: "date" },
    { label: "Rollback Date", field: "createdAt", type: "date" },
    { label: "Requested By", field: "requestedBy" },
    { label: "Module Name", field: "moduleTypeName" },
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

  onSearchRollbacks(searchTerm: string): void {
    if (!searchTerm || searchTerm.trim() === '') {
      // Clear search parameters
      this.currentSearchParsed = null;
      this.searchTerm = null;
      this.searchReconDate = null;
      this.searchRequestedBy = null;
      this.searchDateFrom = null;
    } else {
      // Set the search term for the API endpoint
      this.searchTerm = searchTerm.trim();
      
      // Parse search term to extract dates and requestedBy if provided
      const trimmedTerm = searchTerm.trim();
      
      // Clear previous search parameters
      this.searchReconDate = null;
      this.searchRequestedBy = null;
      this.searchDateFrom = null;
      
      // Check for 'MMM dd, yyyy, HH:mm' format first (more specific pattern)
      const mmmDdyyyyHhMmPattern = /([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4}),\s+(\d{1,2}):(\d{2})/;
      const mmmHhMmMatch = trimmedTerm.match(mmmDdyyyyHhMmPattern);
      
      if (mmmHhMmMatch) {
        // Convert 'MMM dd, yyyy, HH:mm' to 'yyyy-MM-dd' for dateFrom
        const [_, month, day, year] = mmmHhMmMatch;
        const monthObj = new Date(`${month} 1, 2000`);
        const monthNum = String(monthObj.getMonth() + 1).padStart(2, '0');
        const dayNum = String(day).padStart(2, '0');
        this.searchDateFrom = `${year}-${monthNum}-${dayNum}`;
        
        // Remove the date from search term to get requestedBy
        const remainingTerm = trimmedTerm.replace(mmmDdyyyyHhMmPattern, '').trim();
        this.searchRequestedBy = remainingTerm || null;
      } else {
        // Check for 'MMM dd, yyyy' format
        const mmmDdyyyyPattern = /([A-Za-z]{3})\s+(\d{1,2}),\s+(\d{4})/;
        const mmmMatch = trimmedTerm.match(mmmDdyyyyPattern);
        
        if (mmmMatch) {
          // Convert 'MMM dd, yyyy' to 'yyyy-MM-dd' for reconDate
          const [_, month, day, year] = mmmMatch;
          const monthObj = new Date(`${month} 1, 2000`);
          const monthNum = String(monthObj.getMonth() + 1).padStart(2, '0');
          const dayNum = String(day).padStart(2, '0');
          this.searchReconDate = `${year}-${monthNum}-${dayNum}`;
          
          // Remove the date from search term to get requestedBy
          const remainingTerm = trimmedTerm.replace(mmmDdyyyyPattern, '').trim();
          this.searchRequestedBy = remainingTerm || null;
        } else {
          // Check for other date patterns (YYYY-MM-DD or MM/DD/YYYY)
          const datePattern = /\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}/;
          const dateMatch = trimmedTerm.match(datePattern);
          
          if (dateMatch) {
            this.searchReconDate = dateMatch[0];
            // Remove the date from search term to get requestedBy
            const remainingTerm = trimmedTerm.replace(datePattern, '').trim();
            this.searchRequestedBy = remainingTerm || null;
          } else {
            // No date found, use as requestedBy
            this.searchRequestedBy = trimmedTerm;
          }
        }
      }

      this.currentSearchParsed = {
        searchReconDate: this.searchReconDate,
        searchRequestedBy: this.searchRequestedBy,
        searchDateFrom: this.searchDateFrom
      };
    }
    
    // Reset to first page and apply filter
    this.currentPage = 0;
    this.applyFilter();
  }

  applyFilter(): void {
    let data: any[] = [];
    switch (this.selectedStatus) {
      case 'APPROVED':
        data = this.approvedRollbacks;
        break;
      case 'PENDING_APPROVAL':
        data = this.pendingRollbacks;
        break;
      case 'REJECTED':
        data = this.rejectedRollbacks;
        break;
    }
    if (this.currentSearchParsed) {
      this.filteredRollbacks = data.filter(row => this.matchesSearch(row, this.currentSearchParsed));
    } else {
      this.filteredRollbacks = [...data];
    }
  }

  matchesSearch(row: any, parsed: any): boolean {
    if (parsed.searchReconDate) {
      if (!row.reconDate || !row.reconDate.includes(parsed.searchReconDate)) return false;
    }
    if (parsed.searchRequestedBy) {
      if (!row.requestedBy || !row.requestedBy.toLowerCase().includes(parsed.searchRequestedBy.toLowerCase())) return false;
    }
    if (parsed.searchDateFrom) {
      if (!row.createdAt || !row.createdAt.startsWith(parsed.searchDateFrom)) return false;
    }
    return true;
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
      params = params.append('sortBy', 'asc');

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
      params = params.append('sortBy', 'asc');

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

        this.updateFilteredRollbacks();
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error loading rollbacks', err);
        this.isLoading = false;
      }
    });
  }
}