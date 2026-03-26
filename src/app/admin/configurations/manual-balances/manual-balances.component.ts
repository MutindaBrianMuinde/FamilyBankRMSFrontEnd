import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { NotificationService } from 'src/app/data/services/notification.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import {
  ManualBalancePagedResult,
  ManualBalanceRecord,
  ManualBalancesService,
} from '../manual-balances.service';

@Component({
  selector: 'app-manual-balances',
  standalone: false,
  templateUrl: './manual-balances.component.html',
  styleUrls: ['./manual-balances.component.sass'],
})
export class ManualBalancesComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;

  balances: ManualBalanceRecord[] = [];
  isLoading = true;

  pageIndex = 0;
  pageSize = 10;
  sortBy = 'id';
  direction = 'desc';
  totalItems = 0;

  columns = [
    { label: '#', field: 'id', width: '5ch' },
    { label: 'GL Account', field: 'glAccount', width: '10ch' },
    { label: 'GL Name', field: 'glName', width: '14ch' },
    { label: 'Module', field: 'moduleName', width: '12ch' },
    {
      label: 'Source Type',
      field: 'sourceType',
      formatter: (row: ManualBalanceRecord) =>
        String(row.sourceType === 'OTHER' ? row.customSource || 'OTHER' : row.sourceType).toUpperCase(),
      width: '12ch',
    },
    { label: 'Recon Date', field: 'reconDate', type: 'date', width: '10ch' },
    { label: 'Opening Balance', field: 'openingBalance', width: '10ch' },
    { label: 'Closing Balance', field: 'closingBalance', width: '10ch' },
    {
      label: 'Session',
      field: 'sessionName',
      formatter: (row: ManualBalanceRecord) => row.sessionName || 'N/A',
      width: '8ch',
    },
  ];

  actions = [
    {
      label: 'Edit',
      icon: 'edit',
      permission: this.PermissionsReference.EDIT_MANUAL_BALANCE,
      onClick: (row: ManualBalanceRecord) => this.editBalance(row),
    },
    {
      label: 'Delete',
      icon: 'delete',
      color: 'warn',
      permission: this.PermissionsReference.DELETE_MANUAL_BALANCE,
      onClick: (row: ManualBalanceRecord) => this.deleteBalance(row),
    },
  ];

  constructor(
    private manualBalancesService: ManualBalancesService,
    private notificationService: NotificationService,
    private dialog: MatDialog,
    private router: Router,
    private route: ActivatedRoute,
  ) {}

  ngOnInit(): void {
    this.loadBalances();
  }

  loadBalances(): void {
    this.isLoading = true;
    this.manualBalancesService
      .getManualBalances(this.pageIndex, this.pageSize, this.sortBy, this.direction)
      .subscribe({
        next: (response: ManualBalancePagedResult) => {
          this.balances = response.data;
          this.totalItems = response.totalItems;
          this.isLoading = false;
        },
        error: (error) => {
          this.notificationService.alertError(error?.error?.message || 'Failed to load manual balances');
          this.isLoading = false;
        },
      });
  }

  onPaginationChange(event: { pageNumber: number; pageSize: number }): void {
    this.pageIndex = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadBalances();
  }

  addManualBalance(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  editBalance(row: ManualBalanceRecord): void {
    this.router.navigate(['edit', row.id], { relativeTo: this.route });
  }

  deleteBalance(row: ManualBalanceRecord): void {
    const sourceLabel =
      row.sourceType === 'OTHER' ? row.customSource || 'OTHER' : row.sourceType;

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Delete Manual Balance',
        message: `Are you sure you want to delete the manual balance for "${row.glName}" with source "${String(sourceLabel).toUpperCase()}"?`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
      },
    });

    dialogRef.afterClosed().subscribe((confirmed) => {
      if (!confirmed) {
        return;
      }

      this.manualBalancesService.deleteManualBalance(row.id).subscribe({
        next: () => {
          this.notificationService.alertSuccess('Manual balance deleted successfully');
          this.loadBalances();
        },
        error: (error) => {
          this.notificationService.alertError(error?.error?.message || 'Failed to delete manual balance');
        },
      });
    });
  }
}
