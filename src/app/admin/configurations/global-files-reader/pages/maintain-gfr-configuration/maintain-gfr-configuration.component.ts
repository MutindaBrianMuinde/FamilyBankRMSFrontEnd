import { Component, OnInit } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';
import { Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { GfrService } from '../../gfr.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';

@Component({
  selector: 'app-maintain-gfr-configuration',
  templateUrl: './maintain-gfr-configuration.component.html',
  styleUrls: ['./maintain-gfr-configuration.component.scss'],
  standalone: false,
})
export class MaintainGfrConfigurationComponent implements OnInit {

  private destroy$ = new Subject<void>();

  reconConfigs: any[] = [];
  isLoading = false;

  // Pagination
  totalRows = 0;
  pageSize = 10;
  currentPage = 0;
  pageSizeOptions = [10, 25, 50, 75];

  // 🔹 TABLE COLUMNS
  columns = [
    { label: "#", field: "index"},
    { label: 'GL Maintenance', field: 'glConfig' }, 
    { label: 'File Type', field: 'fileType' },
    { label: 'Mgt Type', field: 'mgtType' },
    { label: 'Delimiter', field: 'delimiter' },
    { label: 'Total Columns', field: 'totalColumns' },
    { label: 'Skip Lines', field: 'skipLines' },
    {
      label: 'Amount Format',
      field: 'amountFormat',
      formatter: (value: string) =>
        value === 'split_columns'
          ? 'Split Columns (Debit & Credit)'
          : 'Single Column (Signed Amounts)',
    },
  ];

  // 🔹 ROW ACTIONS
  actions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.viewFileConfig(row),
    },
    {
      label: 'Edit',
      icon: 'edit',
      onClick: (row: any) => this.editFileConfig(row),
    },
  ];

  // 🔹 HEADER BUTTONS
  tableHeaderButtons = [
    { id: 'create', label: 'Add', icon: 'add', variant: 'gradient' },
    // { id: 'refresh', label: 'Refresh', icon: 'refresh', variant: 'danger' },
  ];

  constructor(
    private gfrService: GfrService,
    private router: Router,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.loadConfigurations();
  }

  loadConfigurations(): void {
    this.isLoading = true;

    this.gfrService
      .fetchAllFileConfigurations(this.currentPage, this.pageSize, null)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.reconConfigs = (res?.data || []).map((config: any) =>
            this.mapConfigurationRow(config)
          );
          this.totalRows = res?.totalElements || 0;
          this.isLoading = false;
        },
        error: (err) => {
          this.isLoading = false;
          this.snackbar.alertError(err.message || 'Failed to load configurations');
        },
      });
  }

  private mapConfigurationRow(config: any): any {
    const reconType = config?.reconTypes?.[0];
    const fileTypeConfig = reconType?.fileTypes?.[0];

    return {
      ...config,
      fileType: config?.fileType ?? fileTypeConfig?.fileType ?? 'N/A',
    };
  }

  refresh(): void {
    this.loadConfigurations();
  }

  pageChanged(event: PageEvent): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadConfigurations();
  }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    this.reconConfigs = this.reconConfigs.filter(item =>
      JSON.stringify(item).toLowerCase().includes(value)
    );
  }

  // 🔹 HEADER BUTTON HANDLER
  onHeaderButton(id: string): void {
    switch (id) {
      case 'create':
        this.addFileConfig();
        break;
      case 'refresh':
        this.refresh();
        break;
      default:
        console.warn('Unhandled header action:', id);
    }
  }

  addFileConfig(): void {
    this.router.navigate(['/admin/configurations/global-files-reader'], {
      queryParams: { action: 'add' },
    });
  }

  editFileConfig(row: any): void {
    this.router.navigate(['/admin/configurations/global-files-reader'], {
      queryParams: { action: 'edit', id: row.gpcId },
    });
  }

  viewFileConfig(row: any): void {
    this.router.navigate(['/admin/configurations/global-files-reader/view-details', row.gpcId], {
      state: { gfr: row }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
