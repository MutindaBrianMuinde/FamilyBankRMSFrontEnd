import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { AddModuleTypesComponent } from './add-module-types/add-module-types.component';
import { ConfigshandlerService } from '../services/configshandler.service';
@Component({
  selector: 'app-module-types',
  standalone: false,
  templateUrl: './module-types.component.html',
  styleUrl: './module-types.component.scss'
})
export class ModuleTypesComponent implements OnInit {

  // displayedColumns: string[] = ['id', 'ModuleTypeCode', 'moduleName', 'symbol', 'actions'];
  displayedColumns: string[] = ['id', 'moduleName', 'status', 'actions'];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  currencies: any[] = [];

  // Pagination & Sorting
  page = 0;
  size = 10;
  sortField = '';
  sortDirection = 'asc';

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.getModules();
  }

  // loadCurrencies(): void {
  //   this.isLoading = true;
  //   this.configService.getAllCurrencies(this.page, this.pageSize, this.sortBy, this.sortDir)
  //     .subscribe({
  //       next: (res: any) => {
  //         this.currencies = res.content || res; // adjust based on API
  //         this.dataSource = new MatTableDataSource(this.currencies);
  //         this.dataSource.paginator = this.paginator;
  //         this.dataSource.sort = this.sort;
  //         this.isLoading = false;
  //       },
  //       error: (err) => {
  //         console.error('Error loading currencies:', err);
  //         this.snackbar.alertError('Failed to load currencies: ' + err.message);
  //         this.isLoading = false;
  //       }
  //     });
  // }
getModules(): void {
    this.isLoading = true;
    this.configService.getAllModuleTypes(this.page, this.size, this.sortField, this.sortDirection)
      .subscribe({
        next: (res: any) => {
          this.currencies = res.data.content || []; 
          // this.currencies = res.data?.content || []; 
          this.dataSource = new MatTableDataSource(this.currencies);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Error loading currencies:', err);
          this.snackbar.alertError('Failed to load currencies: ' + err.message);
          this.isLoading = false;
        }
      });
}
  pageSize(page: number, pageSize: any, sortBy: any, sortDir: any) {
    throw new Error('Method not implemented.');
  }
  sortBy(page: number, pageSize: any, sortBy: any, sortDir: any) {
    throw new Error('Method not implemented.');
  }
  sortDir(page: number, pageSize: any, sortBy: any, sortDir: any) {
    throw new Error('Method not implemented.');
  }
  refresh(): void {
    this.getModules();
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  // Open Add/Edit Dialog
  addModuleType(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';

    const dialogRef = this.dialog.open(AddModuleTypesComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  // Navigation with state
  viewModuleType(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/ModuleType/add'], {
      state: { function_type: 'VIEW', data }
    });
  }

  editModuleType(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/ModuleType/add'], {
      state: { function_type: 'UPDATE', data }
    });
  }

  deactivateModuleType(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/ModuleType/add'], {
      state: { function_type: 'DEACTIVATE', data }
    });
  }

  activateModuleType(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/ModuleType/add'], {
      state: { function_type: 'ACTIVATE', data }
    });
  }
}