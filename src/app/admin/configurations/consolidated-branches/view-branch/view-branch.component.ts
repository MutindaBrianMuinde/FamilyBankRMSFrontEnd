import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, Subject, takeUntil } from 'rxjs';

import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { BranchType, ConsolidatedBranchesService } from '../consolidated-branches.service';

@Component({
  selector: 'app-view-branch',
  templateUrl: './view-branch.component.html',
  styleUrls: ['./view-branch.component.scss'],
  standalone: false,
})
export class ViewBranchComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  readonly BranchType = BranchType;

  activeBranchType: BranchType = BranchType.FLOAT;
  branchId: number | null = null;
  branch: any = null;
  loading = true;

  headerTitle = 'Branch Details';
  headerSubtitle = 'View branch configuration.';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsRef!: ViewDetailsComponent;

  private destroy$ = new Subject<void>();

  constructor(
    private branchesService: ConsolidatedBranchesService,
    private route: ActivatedRoute,
    private router: Router,
    private snackbar: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.route.queryParams.pipe(takeUntil(this.destroy$)).subscribe((qp) => {
      const t = qp['type'] as BranchType;
      this.activeBranchType = Object.values(BranchType).includes(t) ? t : BranchType.FLOAT;
    });

    this.route.params.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      if (params['id']) {
        this.branchId = +params['id'];
        this.loadBranch();
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadBranch(): void {
    if (!this.branchId) return;
    this.loading = true;

    if (this.activeBranchType === BranchType.FLOAT) {
      this.loadFloatBranch();
    } else {
      this.loadReconBranch();
    }
  }

  // ─── Float ────────────────────────────────────────────────────────────────

  private loadFloatBranch(): void {
    this.branchesService
      .getFloatModule()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (module) => {
          this.branchesService
            .getFloatBranchById(this.branchId!)
            .pipe(
              finalize(() => (this.loading = false)),
              takeUntil(this.destroy$),
            )
            .subscribe({
              next: (data: any) => {
                this.branch = { ...data, moduleTypeName: module?.moduleName ?? '' };
                this.buildFloatView(this.branch);
              },
              error: () => {
                this.snackbar.alertError('Failed to load float branch details.');
                this.back();
              },
            });
        },
        error: () => {
          // Still try to load the branch even if module fetch fails
          this.branchesService
            .getFloatBranchById(this.branchId!)
            .pipe(
              finalize(() => (this.loading = false)),
              takeUntil(this.destroy$),
            )
            .subscribe({
              next: (data: any) => {
                this.branch = data;
                this.buildFloatView(this.branch);
              },
              error: () => {
                this.snackbar.alertError('Failed to load float branch details.');
                this.back();
              },
            });
        },
      });
  }

  private buildFloatView(data: any): void {
    this.headerTitle = 'Float Branch Details';
    this.headerSubtitle = 'View float branch configuration.';

    this.leftColumnFields = [
      { label: 'Branch Code', value: data.branchCode ?? '-' },
      { label: 'Branch Name', value: data.branchName || '-' },
      { label: 'Module Type', value: data.moduleTypeName || '-' },
      { label: 'Float Code', value: data.floatCode || '-' },
      { label: 'Float Mpesa Name', value: data.floatMpesaName || '-' },
      { label: 'Created By', value: data.createdBy || 'N/A' },
    ];

    this.rightColumnFields = [
      { label: 'Super Agency Code', value: data.superAgencyCode || '-' },
      { label: 'Super Agency Mpesa Name', value: data.superAgencyMpesaName || '-' },
      { label: 'Created At', value: data.createdAt ? new Date(data.createdAt).toLocaleDateString() : 'N/A' },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: PermissionsReference.EDIT_FLOAT_BRANCH_CONFIG,
        onClick: () => this.editBranch(),
      },
    ];

    this.tabs = [
      {
        label: 'Float EXT Entries',
        icon: 'files_icon.svg',
        data: data.floatExtEntries || [],
        columns: [
          { label: 'EXT Code', field: 'extCode' },
          { label: 'EXT Mpesa Name', field: 'extMpesaName' },
        ],
        actions: [],
      },
      {
        label: 'Super Agency EXT Entries',
        icon: 'files_icon.svg',
        data: data.superAgencyExtEntries || [],
        columns: [
          { label: 'EXT Code', field: 'extCode' },
          { label: 'EXT Mpesa Name', field: 'extMpesaName' },
        ],
        actions: [],
      },
    ];
  }

  // ─── Recon ────────────────────────────────────────────────────────────────

  private loadReconBranch(): void {
    this.branchesService
      .getReconBranchById(this.branchId!)
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (res: any) => {
          this.branch = res?.data ?? res;
          this.buildReconView(this.branch);
        },
        error: (err: any) => {
          this.snackbar.alertError(err?.error?.message ?? 'Failed to load recon branch details.');
          this.back();
        },
      });
  }

  private buildReconView(data: any): void {
    this.headerTitle = 'Recon Branch Details';
    this.headerSubtitle = 'View reconciliation branch configuration.';

    this.leftColumnFields = [
      { label: 'Branch Name', value: data.name || '-' },
      { label: 'Branch Code', value: data.branchCode || '-' },
      { label: 'First Name', value: data.firstName || '-' },
      { label: 'Last Name', value: data.lastName || '-' },
    ];

    this.rightColumnFields = [
      { label: 'Branch Email', value: data.branchEmail || '-' },
      { label: 'GL Count', value: data.glCount ?? (data.glMaintenances?.length ?? 0) },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: PermissionsReference.UPDATE_RECON_BRANCH,
        onClick: () => this.editBranch(),
      },
    ];

    this.tabs = [
      {
        label: 'GL Accounts',
        icon: 'gl_icon.svg',
        data: data.glMaintenances ?? [],
        columns: [
          { label: 'GL Name', field: 'glName' },
          { label: 'GL Number', field: 'glNumber' },
          { label: 'Status', field: 'status', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: PermissionsReference.READ_RECON_BRANCH,
            onClick: (row: any) =>
              this.router.navigate([`/admin/configurations/gl-maintenance/view/${row?.id}`]),
          },
        ],
      },
    ];
  }

  // ─── Navigation ───────────────────────────────────────────────────────────

  back(): void {
    this.router.navigate(['../../'], {
      relativeTo: this.route,
      queryParams: { type: this.activeBranchType },
    });
  }

  editBranch(): void {
    if (!this.branchId) return;
    this.router.navigate(['../../edit', this.branchId], {
      relativeTo: this.route,
      queryParams: { type: this.activeBranchType },
    });
  }
}
