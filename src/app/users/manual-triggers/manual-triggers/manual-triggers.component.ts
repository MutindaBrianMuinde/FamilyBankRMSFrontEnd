import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, forkJoin } from 'rxjs';
import { ServiceService } from '../../services/service.service';
import { MakerCheckerComponent } from 'src/app/shared/components/maker-checker/maker-checker.component';
import { ManualMatchingMakerCheckerComponent } from '../manual-matching-maker-checker/manual-matching-maker-checker.component';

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

@Component({
  selector: 'app-manual-triggers',
  standalone: false,
  templateUrl: './manual-triggers.component.html',
  styleUrls: ['./manual-triggers.component.scss'],
})
export class ManualTriggersComponent implements OnInit {
  isLoading = false;
  selectedTabIndex = 0;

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

  activeActions = [
    { label: 'View', icon: 'visibility' },
    // { label: 'Edit', icon: 'edit' },
  ];

  pendingActions = [
    { label: 'View', icon: 'visibility' },
    { label: 'Edit', icon: 'edit' },
    { label: 'Approve', icon: 'check_circle', onClick: (row: ManualRequest) => this.openMakerCheckerDialog(row, 'APPROVED') },
    { label: 'Reject', icon: 'cancel', onClick: (row: ManualRequest) => this.openMakerCheckerDialog(row, 'REJECTED') },
  ];

  rejectedActions = [
    { label: 'View', icon: 'visibility' },
    // { label: 'Edit', icon: 'edit' },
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
          id: Number(r.id)   // enforce numeric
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
        requestId: row.id,       // already numeric
        preSelectedAction: actionType,
        onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => {
          let apiCall;

          if (decision === 'APPROVED') {
            apiCall = this.reconService.approveManualRequest(Number(row.id));
          } else {
            if (!reason || !reason.trim()) {
              this.snackBar.open('Rejection reason is required', 'Close', { duration: 2000 });
              return;
            }
            // TypeScript still thinks 'reason' might be undefined, so assign to a const
            const trimmedReason: string = reason.trim();
            apiCall = this.reconService.rejectManualRequest(Number(row.id), trimmedReason);
          }
          apiCall.subscribe({
            next: () => {
              this.snackBar.open(`Request ${decision.toLowerCase()}d successfully`, 'Close', { duration: 2000 });
              this.refresh();
              dialogRef.close();
            },
            error: () => {
              this.snackBar.open(`Failed to ${decision.toLowerCase()} request`, 'Close', { duration: 2000 });
            }
          });
        }
      }
    });
  }

}
