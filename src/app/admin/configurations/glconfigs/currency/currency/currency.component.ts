import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog, MatDialogConfig } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { AddCurrencyComponent } from '../add-currency/add-currency.component';

@Component({
  selector: 'app-currency',
  templateUrl: './currency.component.html',
  styleUrl: './currency.component.scss',
  standalone: false
})
export class CurrencyComponent implements OnInit {

  // displayedColumns: string[] = ['id', 'currencyCode', 'currencyName', 'symbol', 'actions'];
  displayedColumns: string[] = ['id', 'currencyName', 'status', 'actions'];
  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  isLoading = true;
  currencies: any[] = [];

  // Pagination & Sorting
  page = 0;
  pageSize = 10;
  sortBy = '';
  sortDir = 'asc';

  constructor(
    private dialog: MatDialog,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.loadCurrencies();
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
loadCurrencies(): void {
    this.isLoading = true;
    this.configService.getAllCurrencies(this.page, this.pageSize, this.sortBy, this.sortDir)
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
  refresh(): void {
    this.loadCurrencies();
  }

  applyFilter(event: Event): void {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  // Open Add/Edit Dialog
  addCurrency(): void {
    const dialogConfig = new MatDialogConfig();
    dialogConfig.disableClose = false;
    dialogConfig.autoFocus = true;
    dialogConfig.width = '600px';

    const dialogRef = this.dialog.open(AddCurrencyComponent, dialogConfig);

    dialogRef.afterClosed().subscribe(result => {
      if (result === 'success') {
        this.refresh();
      }
    });
  }

  // Navigation with state
  viewCurrency(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/currency/add'], {
      state: { function_type: 'VIEW', data }
    });
  }

  editCurrency(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/currency/add'], {
      state: { function_type: 'UPDATE', data }
    });
  }

  deactivateCurrency(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/currency/add'], {
      state: { function_type: 'DEACTIVATE', data }
    });
  }

  activateCurrency(data: any): void {
    this.router.navigate(['/admin/configurations/glconfigs/currency/add'], {
      state: { function_type: 'ACTIVATE', data }
    });
  }
}