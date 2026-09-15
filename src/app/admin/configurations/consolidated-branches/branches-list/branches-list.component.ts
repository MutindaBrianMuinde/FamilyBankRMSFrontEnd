import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router, ActivatedRoute } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { finalize, forkJoin, Subject, takeUntil } from 'rxjs';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import {
  BranchType,
  ConsolidatedBranchesService,
  ConsolidatedBranchRow,
} from '../consolidated-branches.service';
import { BranchTypePickerDialogComponent } from '../branch-type-picker-dialog/branch-type-picker-dialog.component';

@Component({
  selector: 'app-branches-list',
  templateUrl: './branches-list.component.html',
  styleUrls: ['./branches-list.component.scss'],
  standalone: false,
})
export class BranchesListComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  readonly BranchType = BranchType;

  isLoading = false;
  totalDataCount = 0;
  page = 0;
  size = 10;
  searchTerm = '';

  activeTypeFilter: BranchType | null = null;

  floatModuleId: number | null = null;
  floatModuleName = '';

  private allBranches: ConsolidatedBranchRow[] = [];
  branches: ConsolidatedBranchRow[] = [];

  //  customFilters: plain label/value pairs, no permission checks 
  readonly branchTypeFilters = [
    { value: BranchType.FLOAT, label: 'Float' },
    { value: BranchType.RECON, label: 'Recon' },
  ];

  //  Columns 
  columns = [
    { label: '#', field: 'index' },
    {
      label: 'Branch Type',
      field: 'branchType',
      formatter: (row: any) => row.branchType === BranchType.FLOAT ? 'Float' : 'Recon',
    },
    { label: 'Branch Code', field: 'branchCode' },
    { label: 'Branch Name', field: 'branchName' },
    { label: 'Status', field: 'status', type: 'badge' },
  ];

  actions = [
    {
      label: 'View',
      icon: 'visibility',
      permission: PermissionsReference.VIEW_FLOAT_BRANCH_CONFIG,
      onClick: (row: any) => this.viewBranch(row),
    },
    {
      label: 'Edit',
      icon: 'edit',
      permission: PermissionsReference.EDIT_FLOAT_BRANCH_CONFIG,
      onClick: (row: any) => this.editBranch(row),
    },
    {
      label: 'Delete',
      icon: 'delete',
      color: 'warn',
      permission: PermissionsReference.DELETE_FLOAT_BRANCH_CONFIG,
      onClick: (row: any) => this.deleteBranch(row),
    },
  ];

  private destroy$ = new Subject<void>();

  constructor(
    private branchesService: ConsolidatedBranchesService,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private snackbar: NotificationToastService,
  ) { }

  ngOnInit(): void {
    this.loadAllBranches();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadAllBranches(): void {
    this.isLoading = true;
    this.allBranches = [];
    this.branches = [];

    if (!this.floatModuleId) {
      this.branchesService
        .getFloatModule()
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (module) => {
            this.floatModuleId = module?.id ?? null;
            this.floatModuleName = module?.moduleName ?? '';
            this.fetchBothBranches();
          },
          error: () => this.fetchReconOnly(),
        });
    } else {
      this.fetchBothBranches();
    }
  }

  private fetchBothBranches(): void {
    const reconParams: any = { page: 0, size: 1000, sort: 'id,desc' };
    if (this.searchTerm) reconParams['search'] = this.searchTerm;

    forkJoin({
      float: this.branchesService.getFloatBranches(this.floatModuleId!, this.searchTerm, 0, 1000),
      recon: this.branchesService.getReconBranches(reconParams),
    })
      .pipe(finalize(() => (this.isLoading = false)), takeUntil(this.destroy$))
      .subscribe({
        next: ({ float, recon }) => {
          const merged = [
            ...this.extractFloatRows(float),
            ...this.extractReconRows(recon),
          ];
          // Interleave both types sorted by id descending — newest first
          this.allBranches = merged.sort((a, b) => (b.id ?? 0) - (a.id ?? 0));
          this.applyTypeFilter();
        },
        error: () => this.snackbar.alertError('Failed to load branches.'),
      });
  }

  private fetchReconOnly(): void {
    const params: any = { page: 0, size: 1000, sort: 'id,desc' };
    this.branchesService
      .getReconBranches(params)
      .pipe(finalize(() => (this.isLoading = false)), takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.allBranches = this.extractReconRows(res);
          this.applyTypeFilter();
        },
        error: () => this.snackbar.alertError('Failed to load recon branches.'),
      });
  }

  private extractFloatRows(res: any): ConsolidatedBranchRow[] {
    const entity = res?.entity;
    let raw: any[] = [];
    if (Array.isArray(entity)) raw = entity;
    else if (entity?.content) raw = entity.content;
    else if (entity?.data) raw = entity.data;
    else if (Array.isArray(res)) raw = res;
    return raw.map((b: any) => ({
      ...b,
      branchType: BranchType.FLOAT,
      branchName: b.branchName,
      moduleTypeName: b.moduleTypeName ?? this.floatModuleName,
    }));
  }

  private extractReconRows(res: any): ConsolidatedBranchRow[] {
    const raw: any[] = res?.content ?? [];
    return raw.map((b: any) => ({
      ...b,
      branchType: BranchType.RECON,
      branchName: b.name,
      // Hardcode Active until backend implements status for recon branches
      status: true,
    }));
  }

  //  Filter 
  onTypeFilterChange(value: BranchType | null): void {
    this.activeTypeFilter = value ?? null;
    this.applyTypeFilter();
  }

  private applyTypeFilter(): void {
    this.branches = this.activeTypeFilter
      ? this.allBranches.filter(b => b.branchType === this.activeTypeFilter)
      : [...this.allBranches];
    this.totalDataCount = this.branches.length;
  }

  //  Add 
  openAddDialog(): void {
    this.dialog.open(BranchTypePickerDialogComponent, {
      width: '920px',
      maxWidth: '90vw',
      panelClass: 'app-confirm-dialog',
    }).afterClosed().subscribe((chosenType: BranchType | undefined) => {
      if (!chosenType) return;
      this.router.navigate(['add'], {
        relativeTo: this.route,
        queryParams: { type: chosenType },
      });
    });
  }

  //  Navigation 
  viewBranch(row: any): void {
    this.router.navigate(['view', row.id], {
      relativeTo: this.route,
      queryParams: { type: row.branchType },
    });
  }

  editBranch(row: any): void {
    this.router.navigate(['edit', row.id], {
      relativeTo: this.route,
      queryParams: { type: row.branchType },
    });
  }

  //  Delete 
  deleteBranch(row: any): void {
    const name = row.branchType === BranchType.FLOAT
      ? row.branchName
      : (row.name ?? row.branchName);
    this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Branch",
        message: `
    Are you sure you want to delete
    "<strong>${name}</strong>"?
    This will delete the configuration from the system. Please ensure you
    no longer need this configuration before proceeding.
  `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    }).afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;
      const req$ = row.branchType === BranchType.FLOAT
        ? this.branchesService.deleteFloatBranch(row.id)
        : this.branchesService.deleteReconBranch(row.id);

      req$.pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.snackbar.alertSuccess('Branch deleted successfully.');
          this.loadAllBranches();
        },
        error: () => this.snackbar.alertError('Failed to delete branch.'),
      });
    });
  }

  //  Pagination / Search 
  pageChangeEvent(event: any): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
  }

  searchEvent(event: any): void {
    this.searchTerm = event;
    this.page = 0;
    this.loadAllBranches();
  }

  onSortChange(_event: any): void { }
}
