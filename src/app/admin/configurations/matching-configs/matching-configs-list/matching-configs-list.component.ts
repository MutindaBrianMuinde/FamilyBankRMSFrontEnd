import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AddMatchingConfigsComponent } from '../add-matching-configs/add-matching-configs.component';
import { MatchingConfigsService } from '../services/matching-configs.service';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { ConfirmationDialogService } from 'src/app/shared/services/confirmation-dialog.service';

interface ModuleType {
  id: number;
  moduleName: string;
}

interface MatchingConfig {
  id: number;
  matchingConfigName: string;
  moduleTypeId: number;
  moduleName?: string;
  status: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-matching-configs-list',
  standalone: false,
  templateUrl: './matching-configs-list.component.html',
  styleUrls: ['./matching-configs-list.component.scss']
})
export class MatchingConfigsListComponent implements OnInit {
  displayedColumns: string[] = ['id', 'matchingConfigName', 'moduleName', 'status', 'actions'];
  dataSource!: MatTableDataSource<MatchingConfig>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  matchingConfigs: MatchingConfig[] = [];
  moduleTypes: ModuleType[] = [];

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
    private matchingConfigService: MatchingConfigsService,
    private snackbar: SnackbarService,
    private http: HttpClient,
    private confirmDialog: ConfirmationDialogService
  ) {}

  ngOnInit(): void {
    this.loadModuleTypes();
    this.getMatchingConfigs();
  }

  loadModuleTypes(): void {
    const apiUrl = `${environment.apiUrl}/api/v1/module-type/getAll`;
    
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
          this.moduleTypes = data.map((item: any) => ({
            id: item.id,
            moduleName: item.moduleName || item.name
          }));
        }
      },
      error: (err) => {
        console.error('Error loading module types:', err);
      }
    });
  }

  getMatchingConfigs(): void {
    this.isLoading = true;
    
    if (this.searchKeyword.trim()) {
      this.searchMatchingConfigs();
      return;
    }
    
    this.matchingConfigService.getAllMatchingConfigs(
      this.page, 
      this.size, 
      this.sortBy, 
      this.direction
    ).subscribe({
      next: (res: any) => {
        this.handleResponse(res);
      },
      error: (err) => {
        console.error('Error loading matching configs:', err);
        this.snackbar.alertError('Failed to load matching configurations: ' + err.message);
        this.isLoading = false;
      }
    });
  }

  searchMatchingConfigs(): void {
    this.isLoading = true;
    this.matchingConfigService.searchMatchingConfigs(
      this.searchKeyword, 
      this.page, 
      this.size, 
      this.sortBy, 
      this.direction
    ).subscribe({
      next: (res: any) => {
        this.handleResponse(res);
      },
      error: (err) => {
        console.error('Error searching matching configs:', err);
        this.snackbar.alertError('Search failed: ' + err.message);
        this.isLoading = false;
      }
    });
  }

  handleResponse(res: any): void {
    // Extract data based on your API response structure
    let content, totalElements, totalPages;
    
    if (res.result?.data) {
      // If response has result.data structure
      content = res.result.data;
      totalElements = res.result.totalElements || content.length;
      totalPages = res.result.totalPages || 1;
    } else if (res.data?.content) {
      // If response has data.content structure
      content = res.data.content;
      totalElements = res.data.totalElements || 0;
      totalPages = res.data.totalPages || 1;
    } else if (res.content) {
      // If response has direct content structure
      content = res.content;
      totalElements = res.totalElements || 0;
      totalPages = res.totalPages || 1;
    } else {
      // If response is just an array
      content = Array.isArray(res) ? res : [];
      totalElements = content.length;
      totalPages = 1;
    }
    
    this.matchingConfigs = content;
    this.totalElements = totalElements;
    this.processMatchingConfigs();
    this.dataSource = new MatTableDataSource(this.matchingConfigs);
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;
    this.isLoading = false;
  }

  processMatchingConfigs(): void {
    // Add module name to each config if not already present
    this.matchingConfigs.forEach(config => {
      if (!config.moduleName && config.moduleTypeId) {
        const moduleType = this.moduleTypes.find(mt => mt.id === config.moduleTypeId);
        config.moduleName = moduleType ? moduleType.moduleName : 'N/A';
      }
      
      // Ensure status is boolean
      if (typeof config.status === 'string') {
        config.status = config.status === 'true' || config.status === '1';
      }
    });
  }

  refresh(): void {
    this.searchKeyword = '';
    this.page = 0;
    this.getMatchingConfigs();
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value.trim();
    this.searchKeyword = filterValue;
    this.page = 0;
    this.getMatchingConfigs();
  }

  onPageChange(event: PageEvent): void {
    this.page = event.pageIndex;
    this.size = event.pageSize;
    this.getMatchingConfigs();
  }

  onSortChange(event: any): void {
    if (event.active && event.direction) {
      this.sortBy = event.active;
      this.direction = event.direction;
      this.page = 0;
      this.getMatchingConfigs();
    }
  }

  addMatchingConfig(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';
    dialogConfig.data = {
      mode: 'add',
      moduleTypes: this.moduleTypes
    };

    const dialogRef = this.dialog.open(AddMatchingConfigsComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  editMatchingConfig(data: MatchingConfig): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';
    dialogConfig.data = {
      config: data,
      mode: 'edit',
      moduleTypes: this.moduleTypes
    };

    const dialogRef = this.dialog.open(AddMatchingConfigsComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  viewMatchingConfig(data: MatchingConfig): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';
    dialogConfig.data = {
      config: data,
      mode: 'view',
      moduleTypes: this.moduleTypes
    };

    this.dialog.open(AddMatchingConfigsComponent, dialogConfig);
  }

  // deleteMatchingConfig(data: MatchingConfig): void {
  //   if (confirm(`Are you sure you want to delete "${data.matchingConfigName}"? This action cannot be undone.`)) {
  //     this.matchingConfigService.deleteMatchingConfig(data.id).subscribe({
  //       next: () => {
  //         this.snackbar.alertSuccess('Matching configuration deleted successfully');
  //         this.refresh();
  //       },
  //       error: (err) => {
  //         console.error('Error deleting:', err);
  //         this.snackbar.alertError('Failed to delete: ' + err.message);
  //       }
  //     });
  //   }
  // }

  async deleteMatchingConfig(data: MatchingConfig): Promise<void> {
  const confirmed = await this.confirmDialog.confirm({
    itemName: data.matchingConfigName,
    message: `Delete matching configuration "${data.matchingConfigName}"?`
  });

  if (!confirmed) return;

  this.matchingConfigService.deleteMatchingConfig(data.id).subscribe({
    next: () => {
      this.snackbar.alertSuccess('Matching configuration deleted successfully');
      this.refresh();
    },
    error: (err) => this.snackbar.alertError('Failed to delete: ' + err.message)
  });
}

  

  getStatusClass(status: boolean): string {
    return status ? 'badge-success' : 'badge-danger';
  }

  getStatusText(status: boolean): string {
    return status ? 'Active' : 'Inactive';
  }

  getModuleName(moduleTypeId: number): string {
    const moduleType = this.moduleTypes.find(mt => mt.id === moduleTypeId);
    return moduleType ? moduleType.moduleName : 'N/A';
  }
}