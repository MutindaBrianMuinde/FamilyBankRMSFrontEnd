import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, forkJoin } from 'rxjs';
import { ServiceService } from '../../services/service.service';
import { MakerCheckerComponent } from 'src/app/shared/components/maker-checker/maker-checker.component';
import { ManualMatchingMakerCheckerComponent } from '../manual-matching-maker-checker/manual-matching-maker-checker.component';
import { Transaction, ViewTransactionComponent } from '../view-transaction/view-transaction.component';

export interface ManualReconInitPayload {
  transactions: string;
  moduleTypeId: number;
  transactionIds: number[];
  reason: string;
  action: 'MATCH' | 'UNMATCH';
}

interface ManualRequest {
  id: number;
  transactions: string;
  moduleName: string;
  reconDate: string;
  requestedAt: string;
  requestedBy: string;
  approvedBy?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reason?: string;
}

interface TableAction<T> {
  label: string;
  icon: string;
  onClick: (row: T) => void;
}

@Component({
  selector: 'app-manual-triggers',
  standalone: false,
  templateUrl: './manual-triggers.component.html',
  styleUrls: ['./manual-triggers.component.scss'],
})
export class ManualTriggersComponent implements OnInit {
  isLoading = false;
  selectedTabIndex = 0;

  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED';

  baseColumns = [
    { label: 'ID', field: 'index' },
    { label: 'action', field: 'action' },
    { label: 'Recon Date', field: 'reconDate', type: 'date' },
    { label: 'Requested By', field: 'requestedBy' },
    // { label: 'Requested At', field: 'requestedAt', type: 'date' },
    { label: 'Approved By', field: 'reviewedBy' },
    { label: 'Status', field: 'status', type: 'badge' },
  ];

  rejectedColumns = [...this.baseColumns, { label: 'Rejection Reason', field: 'reason' }];

  activeRequests: ManualRequest[] = [];
  pendingRequests: ManualRequest[] = [];
  rejectedRequests: ManualRequest[] = [];

 activeActions: TableAction<ManualRequest>[] = [
  {
    label: 'View',
    icon: 'visibility',
    onClick: (row) => this.viewTransactionDialog(row)
  }
];

pendingActions: TableAction<ManualRequest>[] = [
  {
    label: 'View',
    icon: 'visibility',
    onClick: (row) => this.viewTransactionDialog(row)
  },
  {
    label: 'Approve',
    icon: 'check_circle',
    onClick: (row) => this.openMakerCheckerDialog(row, 'APPROVED')
  },
  {
    label: 'Reject',
    icon: 'cancel',
    onClick: (row) => this.openMakerCheckerDialog(row, 'REJECTED')
  }
];

rejectedActions: TableAction<ManualRequest>[] = [
  {
    label: 'View',
    icon: 'visibility',
    onClick: (row) => this.viewTransactionDialog(row)
  }
];

  filteredRequests: ManualRequest[] = [];
  displayedColumns = this.baseColumns;
  tableSubtitle = 'List of approved/executed manual requests.';

  statusCards = [
    {
      key: 'APPROVED',
      title: 'Approved Requests',
      count: () => this.activeRequests.length,
      icon: 'approved.svg'
    },
    {
      key: 'PENDING',
      title: 'Pending Approval',
      count: () => this.pendingRequests.length,
      icon: 'pending.svg'
    },
    {
      key: 'REJECTED',
      title: 'Rejected Requests',
      count: () => this.rejectedRequests.length,
      icon: 'rejected.svg'
    }
  ];

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private snackBar: MatSnackBar,
    private reconService: ServiceService
  ) { }

  ngOnInit(): void {
    this.loadRequests();
  }

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
  this.onApprovalStatusFilterChange(status);
}

onApprovalStatusFilterChange(statusId: 'APPROVED' | 'PENDING' | 'REJECTED') {
  this.selectedApprovalStatus = statusId;

  switch (statusId) {
    case 'APPROVED':
      this.filteredRequests = [...this.activeRequests];
      this.activeActions = this.activeActions;
      this.displayedColumns = this.baseColumns;
      this.tableSubtitle = 'List of approved/executed manual requests.';
      break;

    case 'PENDING':
      this.filteredRequests = [...this.pendingRequests];
      this.activeActions = this.pendingActions;
      this.displayedColumns = this.baseColumns;
      this.tableSubtitle = 'List of requests awaiting approval.';
      break;

    case 'REJECTED':
      this.filteredRequests = [...this.rejectedRequests];
      this.activeActions = this.rejectedActions;
      this.displayedColumns = this.rejectedColumns;
      this.tableSubtitle = 'List of rejected manual requests.';
      break;
  }
}

  onTabChange(event: any): void {
    this.selectedTabIndex = event.index;
  }
  loadRequests() {
    this.isLoading = true;

    forkJoin({
      active: this.reconService.fetchActiveManualRequests(),
      pending: this.reconService.fetchPendingManualExecutions(0, 200),
      rejected: this.reconService.fetchRejectedManualRequests()
    }).subscribe({
      next: (res) => {
        this.isLoading = false;
        this.activeRequests = (res.active?.entity?.content || []).map(r => ({
          ...r,
          id: Number(r.id) 
        }));
        this.pendingRequests = (res.pending?.entity?.content || []).map(r => ({
          ...r,
          id: Number(r.id)
        }));
        this.rejectedRequests = (res.rejected?.entity?.content || []).map(r => ({
          ...r,
          id: Number(r.id)
        }));
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error fetching manual requests:', err);
        this.snackBar.open('Failed to load manual requests', 'Close', { duration: 2000 });
      }
    });
    this.onApprovalStatusFilterChange(this.selectedApprovalStatus);
  }

  initiateRecon() {
    this.router.navigate(['users/initiate-recon']);
  }

  refresh() {
    this.loadRequests();
  }

  openMakerCheckerDialog(
    row: ManualRequest,
    actionType: 'APPROVED' | 'REJECTED'
  ) {
    const dialogRef = this.dialog.open(ManualMatchingMakerCheckerComponent, {
      disableClose: true,
      width: '1000px',
      maxWidth: '90vw',
      panelClass: 'app-maker-checker-dialog',
      data: {
        title: actionType === 'APPROVED' ? 'Approve Request' : 'Reject Request',
        subtitle: 'Review transactions before confirming action',
        requestId: row.id,
        preSelectedAction: actionType,
        onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => {
          this.refresh();
          dialogRef.close();
        }
      }
    });
  }

  viewTransactionDialog(row: ManualRequest) {
    this.dialog.open(ViewTransactionComponent, {
      width: '900px',
      data: { transatransaction: row  }
    });
  }
}
