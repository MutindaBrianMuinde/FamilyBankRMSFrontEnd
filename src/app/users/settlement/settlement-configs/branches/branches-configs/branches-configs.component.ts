import { SelectionModel } from '@angular/cdk/collections';
import { Subject, Observable } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap } from 'rxjs/operators';
import { Component, OnInit, ViewChild, AfterViewInit, Input, OnDestroy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MakerCheckerComponent } from 'src/app/shared/components/maker-checker/maker-checker.component';
import { SettlementService } from '../../../services/settlement-service';

// Updated to match actual API field names
interface Branch {
  id?: number;
  name: string;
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
  commissionAccount?: string;
  settlementAccount?: string;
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
  selector: 'app-branches-configs',
  standalone: false,
  templateUrl: './branches-configs.component.html',
  styleUrl: './branches-configs.component.sass',
})
export class BranchesConfigsComponent implements OnInit, AfterViewInit, OnDestroy {

  @Input() columns: TableColumn[] = [];

  private searchSubject = new Subject<string>();
  activeActions: any[] = [];

  // ── Column definitions ────────────────────────────────────────────────────────

  baseColumns = [
    { label: '#',           field: 'index',         width: '5ch'  },
    { label: 'Branch Name', field: 'name',           width: '15ch' },
    { label: 'Branch Code', field: 'branchCode',     width: '12ch' },
    { label: 'Legacy Code', field: 'legacyCode',     width: '12ch' },
    { label: 'Type',        field: 'type',           width: '10ch' },
    { label: 'Subsidiary',  field: 'subsidiaryName', width: '12ch' },
    { label: 'Module Type', field: 'moduleTypeName', width: '12ch' },
  ];

  requestedByColumn     = { label: 'Requested By',     field: 'createdBy',  width: '12ch' };
  approvedByColumn      = { label: 'Approved By',      field: 'verifiedBy', width: '12ch' };
  rejectionReasonColumn = { label: 'Rejection Reason', field: 'reason',     width: '20ch' };
  statusColumn          = { label: 'Status',           field: 'status',     type: 'badge', width: '12ch' };

  // ── Action sets ───────────────────────────────────────────────────────────────

  getActiveActions() {
    return [
      {
        label: 'View',
        icon: 'visibility',
        onClick: (row: Branch) => this.onView(row),
      },
      {
        label: 'Edit',
        icon: 'edit',
        onClick: (row: Branch) => this.router.navigate(
          ['/admin/configurations/settlement/branches/configure/edit', row.id],
          { state: { branch: row } }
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
        onClick: (row: Branch) => this.openMakerCheckerDialog(row, 'APPROVE'),
      },
      {
        label: 'Reject',
        icon: 'cancel',
        onClick: (row: Branch) => this.openMakerCheckerDialog(row, 'REJECT'),
      },
    ];
  }

  // ── Data ──────────────────────────────────────────────────────────────────────

  filteredBranches: Branch[] = [];
  approvedBranches: Branch[] = [];
  pendingBranches:  Branch[] = [];
  rejectedBranches: Branch[] = [];

  selectedApprovalStatus: 'APPROVED' | 'PENDING' | 'REJECTED' = 'APPROVED';

  approvalStatusOptions = [
    { id: 'APPROVED', name: 'APPROVED' },
    { id: 'PENDING',  name: 'PENDING'  },
    { id: 'REJECTED', name: 'REJECTED' },
  ];

  statusCards = [
    {
      key:   'APPROVED',
      title: 'Approved Branches',
      count: () => this.approvedBranches.length,
      icon:  'approved.svg',
    },
    {
      key:   'PENDING',
      title: 'Pending Approval',
      count: () => this.pendingBranches.length,
      icon:  'pending.svg',
    },
    {
      key:   'REJECTED',
      title: 'Rejected Branches',
      count: () => this.rejectedBranches.length,
      icon:  'rejected.svg',
    },
  ];

  dataSource: MatTableDataSource<Branch> = new MatTableDataSource<Branch>([]);
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  selection = new SelectionModel<Branch>(true, []);
  isLoading = true;

  currentPage   = 0;
  pageSize      = 100;
  sortField     = 'id';
  sortBy        = 'id';
  sortDirection = 'desc';

  constructor(
    public dialog: MatDialog,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: SnackbarService,
  ) {}

  ngOnInit(): void {
    this.loadAllBranches();
    this.onSearchBranches();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort      = this.sort;
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  // ── Load ──────────────────────────────────────────────────────────────────────

  loadAllBranches(): void {
    this.isLoading = true;

    const requests: Observable<any>[] = [
      this.settlementService.getBranchesByApprovalStatus('APPROVED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.settlementService.getBranchesByApprovalStatus('PENDING',  this.currentPage, this.pageSize, this.sortField, this.sortDirection),
      this.settlementService.getBranchesByApprovalStatus('REJECTED', this.currentPage, this.pageSize, this.sortField, this.sortDirection),
    ];

    // Service map() has already stripped response.result — unwrap data/content directly
    requests[0].subscribe(res => {
      this.approvedBranches = this.mapWithIndex(res?.data || res?.content || res || []);
      this.updateFilteredBranches();
    });

    requests[1].subscribe(res => {
      this.pendingBranches = this.mapWithIndex(res?.data || res?.content || res || []);
      this.updateFilteredBranches();
    });

    requests[2].subscribe(res => {
      this.rejectedBranches = this.mapWithIndex(res?.data || res?.content || res || []);
      this.updateFilteredBranches();
      this.isLoading = false;
    });
  }

  private mapWithIndex(data: any[]): Branch[] {
    return data.map((item, index) => ({ ...item, index: index + 1 }));
  }

  // ── Search ────────────────────────────────────────────────────────────────────

  onSearchBranches(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading   = true;
        this.currentPage = 0;

        if (!term?.trim()) {
          return new Observable(observer => {
            this.loadAllBranches();
            observer.complete();
          });
        }

        return this.settlementService.getAllBranches(
          this.currentPage, this.pageSize, this.sortBy, this.sortDirection,
          { searchValue: term.trim() }
        );
      })
    ).subscribe({
      next: (result: any) => {
        if (!result) return;
        // Service map() already unwrapped result envelope
        const data = result?.data || result?.content || result || [];
        this.approvedBranches = this.mapWithIndex(data.filter((b: any) => b.approvalStatus === 'APPROVED'));
        this.pendingBranches  = this.mapWithIndex(data.filter((b: any) => b.approvalStatus === 'PENDING'));
        this.rejectedBranches = this.mapWithIndex(data.filter((b: any) => b.approvalStatus === 'REJECTED'));
        this.updateFilteredBranches();
        this.isLoading = false;
      },
      error: err => {
        this.snackbar.alertError(err.error?.message || 'Search failed');
        this.isLoading = false;
      },
    });
  }

  // ── Filter / Status Cards ─────────────────────────────────────────────────────

  onStatusCardClick(status: 'APPROVED' | 'PENDING' | 'REJECTED'): void {
    this.onApprovalStatusFilterChange(status);
  }

  onApprovalStatusFilterChange(statusId: string): void {
    this.selectedApprovalStatus = statusId as any;
    this.updateColumnsForStatus(this.selectedApprovalStatus);

    switch (statusId) {
      case 'APPROVED':
        this.filteredBranches = [...this.approvedBranches];
        this.activeActions    = this.getActiveActions();
        break;
      case 'PENDING':
        this.filteredBranches = [...this.pendingBranches];
        this.activeActions    = this.getPendingActions();
        break;
      case 'REJECTED':
        this.filteredBranches = [...this.rejectedBranches];
        this.activeActions    = this.getActiveActions();
        break;
      default:
        this.filteredBranches = [...this.approvedBranches, ...this.pendingBranches, ...this.rejectedBranches];
        this.activeActions    = this.getActiveActions();
        break;
    }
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
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.rejectionReasonColumn, this.statusColumn];
        break;
      default:
        this.columns = [...this.baseColumns, this.requestedByColumn, this.approvedByColumn, this.statusColumn];
        break;
    }
  }

  updateFilteredBranches(): void {
    this.onApprovalStatusFilterChange(this.selectedApprovalStatus || 'APPROVED');
  }

  // ── Navigation ────────────────────────────────────────────────────────────────

  addBranch(): void {
    this.router.navigate(['/admin/configurations/settlement/branches/configure']);
  }

  onView(row: Branch): void {
    this.router.navigate(
      ['/admin/configurations/settlement/branches/configure/view', row.id],
      { state: { branch: row } }
    );
  }

  // ── Pagination / Sort ─────────────────────────────────────────────────────────

  onPageChange(event: any): void {
    this.currentPage = event.pageIndex;
    this.pageSize    = event.pageSize;
    this.loadAllBranches();
  }

  onSortChange(event: any): void {
    this.sortField     = event.active;
    this.sortDirection = event.direction;
    this.loadAllBranches();
  }

  // ── Maker-Checker Dialog ──────────────────────────────────────────────────────

  openMakerCheckerDialog(row: Branch, actionType: 'APPROVE' | 'REJECT'): void {
    const actionLabel = actionType === 'APPROVE' ? 'Approve Branch' : 'Reject Branch';

    const dialogRef = this.dialog.open(MakerCheckerComponent, {
      disableClose: true,
      width: '1000px',
      maxWidth: '90vw',
      panelClass: 'app-maker-checker-dialog',
      data: {
        title:             actionLabel,
        subtitle:          'Review details before confirming action',
        branchName:        row.name,
        branchCode:        row.branchCode,
        type:              row.type,
        moduleTypeName:    row.moduleTypeName,
        subsidiaryName:    row.subsidiaryName,
        status:            row.status,
        preSelectedAction: actionType,
        onConfirm: (decision: 'APPROVE' | 'REJECT', reason?: string) => {
          let apiCall: Observable<any>;

          if (decision === 'APPROVE') {
            apiCall = this.settlementService.approveBranch(row.id!);
          } else {
            if (!reason?.trim()) {
              this.snackbar.alertError('Rejection reason is required');
              return;
            }
            apiCall = this.settlementService.rejectBranch(row.id!, reason.trim());
          }

          apiCall.subscribe({
            next: () => {
              this.snackbar.alertSuccess(
                `Branch "${row.name}" ${decision.toLowerCase()}d successfully`
              );
              this.loadAllBranches();
              dialogRef.close();
            },
            error: err => {
              this.snackbar.alertError(
                err.error?.message || `Failed to ${decision.toLowerCase()} branch`
              );
            },
          });
        },
      },
    });
  }
}