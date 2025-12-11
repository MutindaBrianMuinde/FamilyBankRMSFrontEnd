import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AddMatchingRulesConfigComponent } from '../add-matching-rules-config/add-matching-rules-config.component';
import { MatchingRuleConfigsService } from '../services/matching-rules-configs.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';

interface MatchingConfig {
  id: number;
  matchingConfigName: string;
}

interface MatchingRuleConfig {
  id: number;
  matchingRuleName: string;
  matchingConfigId: number;
  matchingConfigName?: string;
  sourceColumns?: string[];
  destinationColumns?: string[];
  sourceColumnsTranType?: string[];
  destinationColumnsTranType?: string[];
  priority: number;
  tolerance: number;
  status: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;

  // Display fields
  sourceColumnsDisplay?: string;
  destinationColumnsDisplay?: string;
  sourceColumnsTranTypeDisplay?: string;
  destinationColumnsTranTypeDisplay?: string;
}

@Component({
  selector: 'app-matching-rules-list',
  standalone: false,
  templateUrl: './matching-rules-configs-list.component.html',
  styleUrls: ['./matching-rules-configs-list.component.scss']
})
export class MatchingRulesConfigListComponent implements OnInit {
  displayedColumns: string[] = [
    'id',
    'matchingRuleName',
    'matchingConfigName',
    'sourceColumns',
    'destinationColumns',
    'sourceColumnsTranType',
    'destinationColumnsTranType',
    'priority',
    'tolerance',
    'status',
    'actions'
  ];
  dataSource!: MatTableDataSource<MatchingRuleConfig>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  matchingRuleConfigs: MatchingRuleConfig[] = [];
  matchingConfigs: MatchingConfig[] = [];

  // Pagination & Sorting
  page = 0;
  size = 10;
  sortBy = 'id';
  direction = 'asc';
  totalElements = 0;
  searchKeyword = '';

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private matchingRuleConfigsService: MatchingRuleConfigsService,
    private snackbar: SnackbarService,
    private http: HttpClient
  ) {}

  ngOnInit(): void {
    this.loadMatchingConfigs();
    this.getMatchingRuleConfigs();
  }

  loadMatchingConfigs(): void {
    const apiUrl = `${environment.apiUrl}/api/v1/matching-configs`;

    this.http.get<any>(apiUrl, {
      params: {
        page: '0',
        size: '1000',
        sortBy: 'id',
        direction: 'asc'
      }
    }).subscribe({
      next: (response) => {
        const data = response.result?.data || response.data?.content || response.content || response;

        if (Array.isArray(data)) {
          this.matchingConfigs = data.map((item: any) => ({
            id: item.id,
            matchingConfigName: item.matchingConfigName || item.name
          }));
        }
      },
      error: (err) => {
        console.error('Error loading matching configs:', err);
      }
    });
  }

  getMatchingRuleConfigs(): void {
    this.isLoading = true;

    if (this.searchKeyword.trim()) {
      this.searchMatchingRuleConfigs();
      return;
    }

    this.matchingRuleConfigsService.getAllMatchingRuleConfigs(
      this.page,
      this.size,
      this.sortBy,
      this.direction
    ).subscribe({
      next: (res: any) => this.handleResponse(res),
      error: (err) => {
        console.error('Error loading matching rule configs:', err);
        this.snackbar.alertError('Failed to load matching rule configurations: ' + err.message);
        this.isLoading = false;
      }
    });
  }

  searchMatchingRuleConfigs(): void {
    this.isLoading = true;
    this.matchingRuleConfigsService.searchMatchingRuleConfigs(
      this.searchKeyword,
      this.page,
      this.size,
      this.sortBy,
      this.direction
    ).subscribe({
      next: (res: any) => this.handleResponse(res),
      error: (err) => {
        console.error('Error searching matching rule configs:', err);
        this.snackbar.alertError('Search failed: ' + err.message);
        this.isLoading = false;
      }
    });
  }

  handleResponse(res: any): void {
    let content, totalElements;

    if (res.result?.data) {
      content = res.result.data;
      totalElements = res.result.totalElements || content.length;
    } else if (res.data?.content) {
      content = res.data.content;
      totalElements = res.data.totalElements || 0;
    } else if (res.content) {
      content = res.content;
      totalElements = res.totalElements || 0;
    } else {
      content = Array.isArray(res) ? res : [];
      totalElements = content.length;
    }

    this.matchingRuleConfigs = content;
    this.totalElements = totalElements;
    this.processMatchingRuleConfigs();
    this.dataSource = new MatTableDataSource(this.matchingRuleConfigs);
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.isLoading = false;
  }

  // processMatchingRuleConfigs(): void {
  //   this.matchingRuleConfigs.forEach(config => {
  //     if (!config.matchingConfigName && config.matchingConfigId) {
  //       const matchingConfig = this.matchingConfigs.find(mc => mc.id === config.matchingConfigId);
  //       config.matchingConfigName = matchingConfig ? matchingConfig.matchingConfigName : 'N/A';
  //     }

  //     if (typeof config.status === 'string') {
  //       config.status = config.status === 'true' || config.status === '1';
  //     }
      

  //     // Generate display fields for arrays
  //     config.sourceColumnsDisplay = config.sourceColumns?.join(', ') || '';
  //     config.destinationColumnsDisplay = config.destinationColumns?.join(', ') || '';
  //     config.sourceColumnsTranTypeDisplay = config.sourceColumnsTranType?.join(', ') || '';
  //     config.destinationColumnsTranTypeDisplay = config.destinationColumnsTranType?.join(', ') || '';
  //   });
  // }
  processMatchingRuleConfigs(): void {
    this.matchingRuleConfigs.forEach(config => {
      // Fix matching config name
      if (!config.matchingConfigName && config.matchingConfigId) {
        const found = this.matchingConfigs.find(mc => mc.id === config.matchingConfigId);
        config.matchingConfigName = found ? found.matchingConfigName : 'N/A';
      }

      // CRITICAL FIX: Convert status if it's string or number
      if (typeof config.status === 'string') {
        config.status = config.status === 'true' || config.status === '1';
      } else if (typeof config.status === 'number') {
        config.status = config.status === 1;
      }
      // If it's null/undefined → default to false
      if (config.status === null || config.status === undefined) {
        config.status = false;
      }

      // Generate display fields
      config.sourceColumnsDisplay = Array.isArray(config.sourceColumns)
        ? config.sourceColumns.join(', ')
        : '';
      config.destinationColumnsDisplay = Array.isArray(config.destinationColumns)
        ? config.destinationColumns.join(', ')
        : '';
      config.sourceColumnsTranTypeDisplay = Array.isArray(config.sourceColumnsTranType)
        ? config.sourceColumnsTranType.join(', ')
        : '';
      config.destinationColumnsTranTypeDisplay = Array.isArray(config.destinationColumnsTranType)
        ? config.destinationColumnsTranType.join(', ')
        : '';
    });
  }

  refresh(): void {
    this.searchKeyword = '';
    this.page = 0;
    this.getMatchingRuleConfigs();
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value.trim();
    this.searchKeyword = filterValue;
    this.page = 0;
    this.getMatchingRuleConfigs();
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex;
    this.size = event.pageSize;
    this.getMatchingRuleConfigs();
  }

  onSortChange(event: any): void {
    if (event.active && event.direction) {
      this.sortBy = event.active;
      this.direction = event.direction;
      this.page = 0;
      this.getMatchingRuleConfigs();
    }
  }

  addMatchingRuleConfig(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';
    dialogConfig.data = {
      mode: 'add',
      matchingConfigs: this.matchingConfigs
    };

    const dialogRef = this.dialog.open(AddMatchingRulesConfigComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  editMatchingRuleConfig(data: MatchingRuleConfig): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';
    dialogConfig.data = {
      config: data,
      mode: 'edit',
      matchingConfigs: this.matchingConfigs
    };

    const dialogRef = this.dialog.open(AddMatchingRulesConfigComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  viewMatchingRuleConfig(data: MatchingRuleConfig): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';
    dialogConfig.data = {
      config: data,
      mode: 'view',
      matchingConfigs: this.matchingConfigs
    };

    this.dialog.open(AddMatchingRulesConfigComponent, dialogConfig);
  }

  deleteMatchingRuleConfig(data: MatchingRuleConfig): void {
    if (confirm(`Are you sure you want to delete "${data.matchingRuleName}"? This action cannot be undone.`)) {
      this.matchingRuleConfigsService.deleteMatchingRuleConfig(data.id).subscribe({
        next: () => {
          this.snackbar.alertSuccess('Matching rule configuration deleted successfully');
          this.refresh();
        },
        error: (err) => {
          console.error('Error deleting:', err);
          this.snackbar.alertError('Failed to delete: ' + err.message);
        }
      });
    }
  }

  getStatusClass(status: boolean): string {
    return status ? 'badge-success' : 'badge-danger';
  }

  getStatusText(status: boolean): string {
    return status ? 'Active' : 'Inactive';
  }

  getMatchingConfigName(matchingConfigId: number): string {
    const matchingConfig = this.matchingConfigs.find(mc => mc.id === matchingConfigId);
    return matchingConfig ? matchingConfig.matchingConfigName : 'N/A';
  }
}
