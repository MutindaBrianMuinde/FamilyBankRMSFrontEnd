import { Component, OnInit } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ServiceService } from '../../services/service.service';
import { ManualMatchingMakerCheckerComponent } from '../manual-matching-maker-checker/manual-matching-maker-checker.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ModuleTypeHandlerService } from 'src/app/admin/configurations/glconfigs/services/module-type-handler.service';
export interface ManualReconInitPayload {
  transactions: string;
  moduleTypeId: number;
  transactionIds: number[];
  reason: string;
  action: 'MATCH' | 'UNMATCH';
}

interface ManualRequest {
  id: number;
  batchId?: string;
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
  permission?: string;
  onClick: (row: T) => void;
}

@Component({
  selector: 'app-manual-triggers',
  standalone: false,
  templateUrl: './manual-triggers.component.html',
  styleUrls: ['./manual-triggers.component.scss'],
})
export class ManualTriggersComponent implements OnInit {

  isLoading = true;
  selectedTabIndex = 0;

  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED';
  selectedModuleTypeId: number | null = null;
  protected readonly PermissionsReference = PermissionsReference;

  baseColumns = [
    { label: '#', field: 'index' },
    { label: 'action', field: 'action' },
    { label: 'Module Name', field: 'moduleName', width: "16ch" },
    { label: 'Recon Date', field: 'reconDate', type: 'date' },
    { label: 'Requested At', field: 'requestedAt', type: 'date' },
    { label: 'Requested By', field: 'requestedBy', width: "12ch" },
    { label: 'Approved By', field: 'reviewedBy', width: "12ch" },
    { label: 'Status', field: 'status', type: 'badge' },
  ];

  rejectedColumns = [
    { label: '#', field: 'index' },
    { label: 'action', field: 'action' },
    { label: 'Module Name', field: 'moduleName', width: "16ch" },
    { label: 'Recon Date', field: 'reconDate', type: 'date' },
    { label: 'Requested At', field: 'requestedAt', type: 'date' },
    { label: 'Requested By', field: 'requestedBy', width: "12ch" },
    { label: 'Approved By', field: 'reviewedBy', width: "12ch" },
    { label: 'Rejection Reason', field: 'reason', width: "12ch" },
    { label: 'Status', field: 'status', type: 'badge' },

  ];

  pendingColumns = [
    { label: '#', field: 'index' },
    { label: 'action', field: 'action' },
    { label: 'Module Name', field: 'moduleName', width: "16ch" },
    { label: 'Recon Date', field: 'reconDate', type: 'date' },
    { label: 'Requested At', field: 'requestedAt', type: 'date' },
    { label: 'Requested By', field: 'requestedBy', width: "12ch" },
    { label: 'Status', field: 'status', type: 'badge' },
  ]

  activeRequests: ManualRequest[] = [];
  pendingRequests: ManualRequest[] = [];
  rejectedRequests: ManualRequest[] = [];

  activeActions: TableAction<ManualRequest>[] = [
    {
      label: 'View',
      icon: 'visibility',
      permission: this.PermissionsReference.VIEW_MANUAL_MATCHING,
      onClick: (row) => this.viewTransactionDialog(row)
    }
  ];

  approvedActions: TableAction<ManualRequest>[] = [
    {
      label: 'View',
      icon: 'visibility',
      permission: this.PermissionsReference.VIEW_MANUAL_MATCHING,
      onClick: (row) => this.viewTransactionDialog(row)
    }
  ];

  pendingActions: TableAction<ManualRequest>[] = [
    {
      label: 'View',
      icon: 'visibility',
      permission: this.PermissionsReference.VIEW_MANUAL_MATCHING,
      onClick: (row) => this.viewTransactionDialog(row)
    },
    {
      label: 'Approve',
      icon: 'check_circle',
      permission: this.PermissionsReference.APPROVE_MANUAL_MATCHING,
      onClick: (row) => this.openMakerCheckerDialog(row, 'APPROVED')
    },
    {
      label: 'Reject',
      icon: 'cancel',
      permission: this.PermissionsReference.APPROVE_MANUAL_MATCHING,
      onClick: (row) => this.openMakerCheckerDialog(row, 'REJECTED')
    }
  ];

  rejectedActions: TableAction<ManualRequest>[] = [
    {
      label: 'View',
      icon: 'visibility',
      permission: this.PermissionsReference.VIEW_MANUAL_MATCHING,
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
    private snackbar: NotificationToastService,
    private reconService: ServiceService,
    private moduleTypeHandler: ModuleTypeHandlerService
  ) { }

  ngOnInit(): void {
    this.moduleTypeHandler.loadModuleTypes(
      () => this.loadRequests(),
      () => {
        this.snackbar.alertError('Failed to load module types');
        this.loadRequests();
      }
    );
  }

  get moduleTypeOptions() {
    return this.moduleTypeHandler.moduleTypeOptions;
  }


  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED') {
    this.onApprovalStatusFilterChange(status);
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.selectedModuleTypeId = moduleTypeId;
    this.loadRequests();
  }

  onApprovalStatusFilterChange(statusId: 'APPROVED' | 'PENDING' | 'REJECTED') {
    this.selectedApprovalStatus = statusId;

    switch (statusId) {
      case 'APPROVED':
        this.filteredRequests = [...this.activeRequests];
        this.activeActions = this.approvedActions;   // ✅ Correct
        this.displayedColumns = this.baseColumns;
        this.tableSubtitle = 'List of approved/executed manual requests.';
        break;

      case 'PENDING':
        this.filteredRequests = [...this.pendingRequests];
        this.activeActions = this.pendingActions;
        this.displayedColumns = this.pendingColumns;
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
      active: this.reconService.fetchActiveManualRequests(0, 200, this.selectedModuleTypeId),
      pending: this.reconService.fetchPendingManualExecutions(0, 200, this.selectedModuleTypeId),
      rejected: this.reconService.fetchRejectedManualRequests(0, 200, this.selectedModuleTypeId)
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
        this.onApprovalStatusFilterChange(this.selectedApprovalStatus);
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error fetching manual requests:', err);
        this.snackbar.alertError('Failed to load manual requests');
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
        requestId: row.id,
        batchId: row.batchId,
        preSelectedAction: actionType,
        onConfirm: (decision: 'APPROVED' | 'REJECTED', reason?: string) => {
          this.refresh();
          dialogRef.close();
        }
      }
    });
  }

  viewTransactionDialog(row: ManualRequest) {
    if (!row?.batchId) {
      this.snackbar.alertError('Batch id missing for this request');
      return;
    }
    this.router.navigate(['users/manual-triggers/view', row.batchId], {
      state: { request: row }
    });
  }
}
