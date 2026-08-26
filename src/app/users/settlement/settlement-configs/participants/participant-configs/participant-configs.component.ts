import { SelectionModel } from '@angular/cdk/collections';
import { Subject, Observable, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, finalize, takeUntil, tap } from 'rxjs/operators';
import {
  Component,
  OnInit,
  ViewChild,
  AfterViewInit,
  Input,
  OnDestroy,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';

import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { MakerCheckerComponent } from 'src/app/shared/components/maker-checker/maker-checker.component';
import { SettlementService } from '../../../services/settlement-service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

interface Participant {
  id?: number;
  name: string;
  participantCode: string;
  branchCode: string;
  legacyCode?: string;
  type: string;

  currency?: string;
  subsidiaryId: number;
  subsidiaryName?: string;

  moduleTypeId: number;
  moduleTypeName?: string;

  isSpecialRate: 'Y' | 'N';
  specialRateCode?: string;

  settlementAccount?: string;
  commissionAccount?: string;
  fxgainAccount?: string;
  sharedAccount?: string;

  status: boolean;
  approvalStatus: string;

  createdBy?: string;
  verifiedBy?: string;
  reason?: string;
}

export interface TableColumn {
  label: string;
  field: string;
  type?: 'badge' | 'date';
  extraField?: string;
  width?: string;
  maxChars?: number;
}

@Component({
  selector: 'app-participant-configs',
  standalone: false,
  templateUrl: './participant-configs.component.html',
  styleUrl: './participant-configs.component.sass',
})
export class ParticipantConfigsComponent implements OnInit, AfterViewInit, OnDestroy {

  protected readonly PermissionsReference = PermissionsReference;

  @Input() columns: TableColumn[] = [];

  private destroy$ = new Subject<void>();
  private searchSubject = new Subject<string>();

  activeActions: any[] = [];

  // =========================
  // Columns
  // =========================
  baseColumns = [
    { label: '#', field: 'index', width: '5ch' },
    { label: 'Participant Name', field: 'name', width: '15ch' },
    // { label: 'Participant Code', field: 'participantCode', width: '12ch' },
    { label: 'Settlement Account', field: 'settlementAccount', width: '20ch' },
    // { label: 'Type', field: 'type', width: '10ch' },
    // { label: 'Subsidiary', field: 'subsidiaryName', width: '12ch' },
    // { label: 'Module Type', field: 'moduleTypeName', width: '12ch' },
  ];

  requestedByColumn = { label: 'Requested By', field: 'createdBy', width: '12ch' };
  approvedByColumn = { label: 'Approved By', field: 'verifiedBy', width: '12ch' };
  rejectionReasonColumn = { label: 'Rejection Reason', field: 'reason', width: '20ch' };
  statusColumn = { label: 'Status', field: 'status', type: 'badge', width: '12ch' };

  // =========================
  // Actions
  // =========================
  getActiveActions() {
    return [
      {
        label: 'View',
        icon: 'visibility',
        permission: this.PermissionsReference.VIEW_BRANCH_CONFIG,
        onClick: (row: Participant) => this.onView(row),
      },
      {
        label: 'Edit',
        icon: 'edit',
        permission: this.PermissionsReference.EDIT_BRANCH_CONFIG,
        onClick: (row: Participant) =>
          this.router.navigate(
            ['/admin/configurations/settlement/participants/edit', row.id],
            { state: { participant: row } }
          ),
      },
    ];
  }

  getPendingActions() {
    return [
      ...this.getActiveActions(),
      {
        label: 'Approve',
        icon: 'check_circle',
        permission: this.PermissionsReference.APPROVE_BRANCH_CONFIG,
        onClick: (row: Participant) => this.openMakerCheckerDialog(row, 'APPROVE'),
      },
      {
        label: 'Reject',
        icon: 'cancel',
        onClick: (row: Participant) => this.openMakerCheckerDialog(row, 'REJECT'),
      },
    ];
  }

  // =========================
  // State
  // =========================
  filteredParticipants: Participant[] = [];
  approvedParticipants: Participant[] = [];
  pendingParticipants: Participant[] = [];
  rejectedParticipants: Participant[] = [];

  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'PENDING';

  approvalStatusOptions = [
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING', name: 'PENDING' },
    { id: 'REJECTED', name: 'REJECTED' },
  ];

  statusCards = [
    {
      key: 'APPROVED',
      title: 'Approved Participants',
      count: () => this.approvedParticipants.length,
      icon: 'approved.svg',
    },
    {
      key: 'PENDING',
      title: 'Pending Approval',
      count: () => this.pendingParticipants.length,
      icon: 'pending.svg',
    },
    {
      key: 'REJECTED',
      title: 'Rejected Participants',
      count: () => this.rejectedParticipants.length,
      icon: 'rejected.svg',
    },
  ];

  // =========================
  // Table
  // =========================
  dataSource: MatTableDataSource<Participant> = new MatTableDataSource<Participant>([]);
  selection = new SelectionModel<Participant>(true, []);

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;

  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  sortField = 'id';
  sortBy = 'id';
  sortDirection = 'desc';

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: NotificationToastService,
  ) { }

  // =========================
  // Lifecycle
  // =========================
  ngOnInit(): void {
    this.loadAllParticipants();
    this.initSearch();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.searchSubject.complete();
  }

  // =========================
  // Load
  // =========================

  private extractData(res: any): any[] {
    return res?.result?.data || res?.data || res?.content || [];
  }

  loadAllParticipants(): void {
    this.isLoading = true;

    const requests: Observable<any>[] = [
      this.settlementService.getBranchesByApprovalStatus('VERIFIED', this.currentPage, this.pageSize, this.sortField, this.sortDirection, 'Participant'),
      this.settlementService.getBranchesByApprovalStatus('PENDING', this.currentPage, this.pageSize, this.sortField, this.sortDirection, 'Participant'),
      this.settlementService.getBranchesByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection, 'Participant'),
    ];

    requests[0].subscribe(res => {
      this.approvedParticipants = this.mapWithIndex(this.extractData(res));
      this.updateFilteredParticipants();
    });

    requests[1].subscribe(res => {
      this.pendingParticipants = this.mapWithIndex(this.extractData(res));
      this.updateFilteredParticipants();
    });

    requests[2].subscribe(res => {
      this.rejectedParticipants = this.mapWithIndex(this.extractData(res));
      this.updateFilteredParticipants();
      this.isLoading = false;
    });
  }

  private mapWithIndex(data: any[]): Participant[] {
    return data.map((item, index) => ({
      ...item,
      index: index + 1,
    }));
  }

  // =========================
  // Search
  // =========================
  initSearch(): void {
    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      tap(() => {
        this.isLoading = true;
      }),
      switchMap(term => {
        if (!term?.trim()) {
          this.loadAllParticipants();
          return of([]);
        }

        return this.settlementService.getAllBranches(
          this.currentPage,
          this.pageSize,
          this.sortBy,
          this.sortDirection,
          { searchValue: term.trim(), branchType: 'Participant' }
        );
      }),
      takeUntil(this.destroy$)
      ).subscribe({
      next: (result: any) => {
        if (!result) return;

        const data = this.extractData(result);

        this.approvedParticipants = this.mapWithIndex(data.filter((x: any) => x.status === 'VERIFIED'));
        this.pendingParticipants = this.mapWithIndex(data.filter((x: any) => x.status === 'PENDING'));
        this.rejectedParticipants = this.mapWithIndex(data.filter((x: any) => x.status === 'REJECTED'));

        this.updateFilteredParticipants();
        this.isLoading = false;
      },
      error: err => {
        this.snackbar.alertError(err.error?.message || 'Search failed');
        this.isLoading = false;
      },
    });
  }

  onSearchParticipants(term?: string): void {
    if (term !== undefined) {
      this.searchSubject.next(term);
    }
  }

  // =========================
  // Filtering
  // =========================
  onStatusCardClick(status: any): void {
    this.onApprovalStatusFilterChange(status);
  }

  onApprovalStatusFilterChange(statusId: string): void {
    this.selectedApprovalStatus = statusId as any;
    this.updateColumnsForStatus(statusId as any);

    switch (statusId) {
      case 'APPROVED':
        this.filteredParticipants = [...this.approvedParticipants];
        this.activeActions = this.getActiveActions();
        break;

      case 'PENDING':
        this.filteredParticipants = [...this.pendingParticipants];
        this.activeActions = this.getPendingActions();
        break;

      case 'REJECTED':
        this.filteredParticipants = [...this.rejectedParticipants];
        this.activeActions = this.getActiveActions();
        break;
    }
  }

  updateFilteredParticipants(): void {
    this.onApprovalStatusFilterChange(this.selectedApprovalStatus || 'APPROVED');
  }

  updateColumnsForStatus(status: 'APPROVED' | 'PENDING' | 'REJECTED'): void {
    switch (status) {
      case 'APPROVED':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;

      case 'PENDING':
        this.columns = [...this.baseColumns, this.requestedByColumn, this.statusColumn];
        break;

      case 'REJECTED':
        this.columns = [
          ...this.baseColumns,
          this.requestedByColumn,
          this.approvedByColumn,
          this.rejectionReasonColumn,
          this.statusColumn,
        ];
        break;
    }
  }

  // =========================
  // Actions
  // =========================
  addParticipant(): void {
    this.router.navigate(['/admin/configurations/settlement/participants/configure']);
  }

  onView(row: Participant): void {
    this.router.navigate(
      ['/admin/configurations/settlement/participants/view', row.id],
      { state: { participant: row } }
    );
  }

  onPageChange(event: { pageNumber: number; pageSize: number }): void {
    this.currentPage = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadAllParticipants();
  }

   openMakerCheckerDialog(row: Participant, actionType: 'APPROVE' | 'REJECT'): void {
  const dialogRef = this.dialog.open(MakerCheckerComponent, {
    disableClose: true,
    width: '1000px',
    maxWidth: '90vw',
    panelClass: 'app-maker-checker-dialog',
    data: {
      title: actionType === 'APPROVE' ? 'Approve Participant' : 'Reject Participant',
      subtitle: 'Review details before confirming action',
      status: row.status,
      preSelectedAction: actionType === 'APPROVE' ? 'VERIFIED' : 'REJECTED',
      fields: [
        { label: 'Participant Name', value: row.name },
        { label: 'Participant Code', value: row.branchCode },
        { label: 'Type', value: row.type },
        { label: 'Module Type', value: row.moduleTypeName },
        { label: 'Subsidiary', value: row.subsidiaryName },
      ],
      onConfirm: (decision: 'VERIFIED' | 'REJECTED', reason?: string) => {
        this.settlementService.verifyBranch(row.id!, decision, reason?.trim()).subscribe({
          next: () => {
            this.snackbar.alertSuccess(
              `Participant "${row.name}" ${decision === 'VERIFIED' ? 'approved' : 'rejected'} successfully`
            );
            // ↓ map 'VERIFIED' → 'APPROVED' to match selectedApprovalStatus type
            this.selectedApprovalStatus = decision === 'VERIFIED' ? 'APPROVED' : 'REJECTED';
            this.loadAllParticipants();
            dialogRef.close();
          },
          error: err => {
            this.snackbar.alertError(
              err.error?.message || `Failed to ${decision === 'VERIFIED' ? 'approve' : 'reject'} participant`
            );
          },
        });
      },
    },
  });
}
}