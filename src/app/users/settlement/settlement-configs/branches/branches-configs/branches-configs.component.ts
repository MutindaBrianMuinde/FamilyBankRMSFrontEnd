import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, tap } from 'rxjs/operators';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { MatDialog } from '@angular/material/dialog';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { SettlementService } from '../../../services/settlement-service';

@Component({
  selector: 'app-branches-configs',
  standalone: false,
  templateUrl: './branches-configs.component.html',
  styleUrl: './branches-configs.component.sass',
})
export class BranchesConfigsComponent implements OnInit, OnDestroy {

  protected readonly permissionsReference = PermissionsReference;

  columns = [
    { label: '#',               field: 'index',          width: '5ch'  },
    { label: 'Branch Name',     field: 'branchName',     width: '15ch' },
    { label: 'Branch Code',     field: 'branchCode',     width: '12ch' },
    { label: 'Agent Code',      field: 'agentCode',      width: '12ch' },
    { label: 'Type',            field: 'type',           width: '10ch' },
    { label: 'Subsidiary',      field: 'subsidiaryName', width: '12ch' },
    { label: 'Module Type',     field: 'moduleTypeName', width: '12ch' },
    { label: 'Status',          field: 'status',         type: 'badge' },
  ];

  dataSource!: MatTableDataSource<any>;

  private searchSubject = new Subject<string>();
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  branches: any[] = [];

  page = 0;
  size = 100;
  sortBy = 'id';
  direction = 'desc';

  actions = [
    {
      label: 'View',
      icon: 'visibility',
      permission: this.permissionsReference.VIEW_MODULE_TYPE,
      onClick: (row: any) =>
        this.router.navigate([
          '/admin/configurations/settlement/branches/configure/view',
          row.id,
        ], { state: { branch: row } }),
    },
    {
      label: 'Edit',
      icon: 'edit',
      permission: this.permissionsReference.EDIT_MODULE_TYPE,
      onClick: (row: any) =>
        this.router.navigate([
          '/admin/configurations/settlement/branches/configure/edit',
          row.id,
        ], { state: { branch: row } }),
    },
    {
      label: 'Delete',
      icon: 'delete',
      permission: this.permissionsReference.DELETE_MODULE_TYPE,
      onClick: (row: any) => this.confirmDelete(row),
    },
  ];

  tableHeaderButtons = [
    { id: 'create', label: 'Add', icon: 'add', variant: 'gradient' },
  ];

  constructor(
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.getBranches();
    this.onSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  getBranches(): void {
    this.isLoading = true;
    this.branches = [];

    this.settlementService
      .getAllBranches(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          const data = res?.content || res || [];
          this.branches = data.map((item: any, index: number) => ({
            ...item,
            index: index + 1,
          }));
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Failed to load branches:', err);
          this.branches = [];
          this.isLoading = false;
          this.snackbar.alertError(
            'Failed to load branches: ' + (err?.message || 'Unknown error')
          );
        },
      });
  }

  onSearch(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.page = 0;

        if (!term?.trim()) {
          return of(null).pipe(tap(() => this.getBranches()));
        }

        // Replace with a branch-specific search endpoint if available
        return this.settlementService.getAllBranches(this.page, this.size, this.sortBy, this.direction);
      })
    ).subscribe({
      next: (res: any) => {
        if (!res) return;
        const data = res?.content || res || [];
        this.branches = data.map((item: any, index: number) => ({
          ...item,
          index: index + 1,
        }));
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Search failed:', err);
        this.isLoading = false;
        this.snackbar.alertError(err.error?.message || 'Search failed');
      },
    });
  }

  refresh(): void {
    this.getBranches();
  }

  applyFilter(event: Event | string): void {
    const filterValue = typeof event === 'string'
      ? event
      : (event.target as HTMLInputElement).value;
    this.onSearch(filterValue);
  }

  addBranch(): void {
    this.router.navigate(['/admin/configurations/settlement/branches/configure']);
  }

  onHeaderButton(id: string): void {
    if (id === 'create') this.addBranch();
  }

  confirmDelete(row: any): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Delete Branch',
        message: `Are you sure you want to delete the branch "${row.branchName}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
      },
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.settlementService.deleteBranch(row.id).subscribe({
          next: () => {
            this.snackbar.alertSuccess(`Branch "${row.branchName}" deleted successfully!`);
            this.refresh();
          },
          error: (err) => {
            console.error('Delete failed:', err);
            this.snackbar.alertError(`Failed to delete branch: ${err?.error?.message || err.message}`);
          },
        });
      }
    });
  }
}