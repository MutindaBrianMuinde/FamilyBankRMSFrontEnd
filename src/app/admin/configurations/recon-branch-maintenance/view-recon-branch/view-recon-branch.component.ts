import { Component } from '@angular/core';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ReconBranch } from '../recon-branch-service/recon-branch';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, exhaustMap, finalize, of, switchMap } from 'rxjs';
import { ManageReconBranchComponent } from '../manage-recon-branch/manage-recon-branch.component';

@Component({
  selector: 'app-view-recon-branch',
  standalone: false,
  templateUrl: './view-recon-branch.component.html',
  styleUrl: './view-recon-branch.component.scss',
})
export class ViewReconBranchComponent {

  constructor(
    private reconBranchService: ReconBranch,
    private dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
  ) {

  }

  protected readonly PermissionsReference = PermissionsReference;
  // Pagination
  totalDataCount: number = 0;
  page: number = 0;
  size: number = 10;
  sortBy: string = 'id';
  sortDirection: string = 'desc';
  searchTerm: string = '';
  isLoading: boolean = false;

  branches: any[] = [];
  columns: any[] = [
    { label: "#", field: "index" },
    { label: "Branch Name", field: "name" },
    { label: "Branch Code", field: "branchCode" },
    { label: "GL Count", field: "glCount" }
  ];
  actions: any[] = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.CREATE_RECON_BRANCH,
      onClick: (row: any) => this.viewReconBranch(row),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.UPDATE_RECON_BRANCH,
      onClick: (row: any) => this.editReconBranch(row),
    },
    {
      label: "Delete",
      icon: "delete",
      color: "warn",
      permission: this.PermissionsReference.DELETE_RECON_BRANCH,
      onClick: (row: any) => this.deleteReconBranch(row),
    },
  ];




  ngOnInit() {
    this.searchReconBranches()
  }


  searchReconBranches() {
    let params: any = {
      page: this.page,
      size: this.size,
      sort: `${this.sortBy},${this.sortDirection}`,
      // search: this.searchTerm === '' ? null : this.searchTerm
    };
    if (this.searchTerm !== '') params = { ...params, search: this.searchTerm };

    this.isLoading = true;
    of(params).pipe(
      switchMap(p => this.reconBranchService.searchReconBranches(p)),
      finalize(() => this.isLoading = false)
    ).subscribe({
      next: (response: any) => {
        this.branches = response?.content ?? [];
        this.totalDataCount = response?.totalElements ?? 0;
      }
    });
  }

  viewReconBranch(row: any) {
    this.router.navigate([`view/${row?.id}`], {relativeTo: this.route})
  }

  editReconBranch(row: any) {
    this.router.navigate([`edit/${row?.id}`], { relativeTo: this.route })
  }

  deleteReconBranch(row: any) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Confirm Delete',
        message: `Are you sure you want to delete the recon branch "${row.name}"?`
      }
    });

    dialogRef.afterClosed().pipe(
      exhaustMap(result => {
        console.log("REstul",result)
        if (result !== true) return EMPTY;
        return this.reconBranchService.deleteReconBranch(row.id);
      })
    ).subscribe(() => {
      this.searchReconBranches();
    });
  }

  pageChangeEvent(event: any) {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    this.searchReconBranches();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }): void {
    this.sortBy = event.field || 'id';
    this.sortDirection = event.direction || 'desc';
    this.page = 0; // Reset to first page when sorting
    this.searchReconBranches();
  }

  createBranchConfig() {
    this.router.navigate(['create'], { relativeTo: this.route })
  }

  searchEvent(event: any) {
    this.searchTerm = event;
    this.page = 0; // Reset to first page on search
    this.searchReconBranches();
  }

  onImportButtonClick() {

  }


}
