import { Component, ElementRef, ViewChild } from '@angular/core';
import { finalize, Subject, takeUntil } from 'rxjs';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconBranch } from '../recon-branch-service/recon-branch';


@Component({
  selector: 'app-recon-branch-profile',
  standalone: false,
  templateUrl: './recon-branch-profile.component.html',
  styleUrl: './recon-branch-profile.component.scss',
})
export class ReconBranchProfileComponent {

  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  private destroy$ = new Subject<void>();

  branch: any;
  subsidiary!: any;
  loading = true;

  page: number = 0;
  size: number = 10;
  sortBy: string = "";
  direction: string = "desc";

  subsidiaries: any[] = [];
  isLoading = true;
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator, { static: true }) paginator: MatPaginator;
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("filter", { static: true }) filter: ElementRef;

  headerTitle = 'Branch Details';
  headerSubtitle = 'View Branch Details';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private reconBranchService: ReconBranch,
    private snackbarService: SnackbarService

  ) {

  }

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('id')
    if (id) this.loadBranchById(+id)
  }

  loadBranchById(id: number): void {
    this.loading = true;
    this.reconBranchService.getReconBranchById(id).pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response: any) => {
        this.branch = response?.data ?? response;
        this.buildView(this.branch)
        console.log("Patched Branch Form", this.branch)
      },
      error: (err: any) => this.snackbarService.alertError(err?.error?.message || 'Failed to load branch')
    });
  }



  buildView(branch: any): void {
    this.leftColumnFields = [
      { label: 'Branch Name', value: branch.name },
      { label: 'Branch Code', value: branch?.branchCode },
    ];

    this.rightColumnFields = [
    { label: 'Branch Code', value: branch?.branchCode },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.UPDATE_RECON_BRANCH,
        onClick: () => this.editReconBranch()
      }
    ];

  
    this.tabs = [
      {
        label: 'GL Accounts',
        icon: 'audit_icon.svg',
        data: branch.glMaintenances ?? [],
        columns: [
          { label: 'GL Name', field: 'glNumber' },
          { label: 'GL Number', field: 'glNumber' },
          { label: 'Status', field: 'status', type: 'badge' },
        ],
        actions: [
           {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.READ_RECON_BRANCH,
            onClick: (row: any) => this.viewGLAccount(row)
          }
        ]
      }
    ];
  }

  editReconBranch() {
    this.router.navigate([`/admin/configurations/recon-branch-maintenance/edit/${this.branch?.id}`])
  }

  viewGLAccount(row: any) {
    //First get GL by ID to get the moduleType id
    this.router.navigate([`/admin/configurations/gl-maintenance/view/${row?.id}`])
  }

  back(): void {
    this.router.navigate(['/admin/configurations/recon-branch-maintenance']);
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
