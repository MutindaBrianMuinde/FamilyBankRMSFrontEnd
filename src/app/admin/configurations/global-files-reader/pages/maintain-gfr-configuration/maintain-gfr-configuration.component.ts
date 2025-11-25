import { DatePipe } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSort, Sort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { Subject, takeUntil } from 'rxjs';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { GfrService } from '../../gfr.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-maintain-gfr-configuration',
  standalone: false,
  templateUrl: './maintain-gfr-configuration.component.html',
  styleUrls: ['./maintain-gfr-configuration.component.scss']
})
export class MaintainGfrConfigurationComponent implements OnInit {

  constructor(
    private datePipe: DatePipe,
    private gfrService: GfrService,
    private dialog: MatDialog,
    private snackbar: SnackbarService,
    private router: Router

  ) {
  }

  subject = new Subject<void>();

  displayedColumns: string[] = [
    // "configName",
    "reconType",
    "fileType",
    "mgtType",
    "delimiter",
    "totalColumns",
    "skipLines",
    "amountFormat",
    "action"
  ];

  dataSource!: MatTableDataSource<any>;

  @ViewChild(MatPaginator) paginator!: MatPaginator;

  isLoading: boolean;
  totalRows = 0;
  pageSize = 10;
  currentPage = 0;
  pageSizeOptions: number[] = [10, 25, 50, 75];

  @ViewChild(MatSort) sort!: MatSort;

  ngOnInit(): void {
    this.findAllConfigurations(this.currentPage, this.pageSize);

    // Listen for sorting changes
    this.sort.sortChange.subscribe((sort: Sort) => {
      this.currentPage = 0; // reset to first page when sorting
      this.findAllConfigurations(this.currentPage, this.pageSize, sort);
    });
  }

  refresh() {
    this.findAllConfigurations(this.currentPage, this.pageSize);
  }

  findAllConfigurations(page: number, size: number, sort?: Sort) {
    this.isLoading = true;
    this.dataSource = new MatTableDataSource<any>([]);

    let sortParam = sort ? `${sort.active},${sort.direction}` : null;

    this.gfrService
      .fetchAllFileConfigurations(page, size, sortParam)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (result) => {
          this.isLoading = false;
          this.dataSource = new MatTableDataSource<any>(result.data);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
        },
        (err) => {
          this.isLoading = false;
          throw new UserError(err.message);
        }
      );
  }

  pageChanged(event: PageEvent) {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;

    // this.update.emit([this.currentPage, this.pageSize])
  }



  addFileConfig() {
    this.router.navigate(
      ['/admin/configurations/global-files-reader'],
      { queryParams: { action: 'add' } }
    );
  }

  editFileConfig(data) {
    this.router.navigate(
      ['/admin/configurations/global-files-reader'],
      { queryParams: { action: 'edit', id: data.gpcId } }
    );
  }

  viewFileConfig(data) {
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }


}
