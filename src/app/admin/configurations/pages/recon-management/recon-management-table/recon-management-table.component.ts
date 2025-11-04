import { SelectionModel } from '@angular/cdk/collections';
import { Component, OnInit, ViewChild } from '@angular/core';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { MatLegacyMenuTrigger as MatMenuTrigger } from '@angular/material/legacy-menu';
import { MatLegacyPaginator as MatPaginator } from '@angular/material/legacy-paginator';
import { MatSort } from '@angular/material/sort';
import { MatLegacyTableDataSource as MatTableDataSource } from '@angular/material/legacy-table';
import { Router } from '@angular/router';
import { takeUntil } from 'rxjs';
 import { DashboardService } from 'src/app/admin/dashboard/dashboard.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { FileConfigService } from 'src/app/data/services/file-config.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';

@Component({
    selector: 'app-recon-management-table',
    templateUrl: './recon-management-table.component.html',
    styleUrls: ['./recon-management-table.component.sass'],
    standalone: false
})
export class ReconManagementTableComponent extends BaseComponent implements OnInit {
  records: any[] = [];
  displayedColumns: string[] = [
    "id",
    "type",
    "reconDate",
    "status",
    "airtimeMatchedRecords",
    "airtimeMpesaRecords",
    "airtimeExceptionsRecords",
    "updateReconStatus"
  ];
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  contextMenu: MatMenuTrigger;
  contextMenuPosition = { x: "0px", y: "0px" };

  selection = new SelectionModel<any>(true, []);
  data: any;
  error: any;
  isLoading: boolean = true;
  currentUserRole: any;
  noMeetingsAvailable: boolean = false;
  currentUser: any;
  username: string;

  result: any
  fileString: string
  recons: any[] = [];
  recordsByDateSelected: boolean = false;
  title: string;

  constructor(
    private dashboardService: DashboardService,
    private router: Router,
    private dialog: MatDialog,
    private snackbar: SnackbarService,
    private fileConfigService: FileConfigService,
    private tokenStorage: TokenStorageService
  ) {
    super();
    this.fetchReconTypes();
  }

  ngOnInit(): void {
    this.currentUser = this.tokenStorage.getUser();

    this.username = this.currentUser.username;

    this.fetchAirtimeReconRecords();
  }

  refresh() {
    this.fetchAirtimeReconRecords();
  }

  fetchAirtimeReconRecords() {
   
    this.records = [];

    this.dashboardService
      .findAirtimeReconRecords()
      .pipe(takeUntil(this.subject))
      .subscribe(
        (result) => {
          console.log("RESPONCE ", result)
          this.records = result.data;
          console.log("records In Progress", this.records);

          if (this.records.length > 0) {
            this.isLoading = false;

            this.dataSource = new MatTableDataSource<any>(this.records);
            this.dataSource.paginator = this.paginator;
            this.dataSource.sort = this.sort;

            this.noMeetingsAvailable = false;
          } else {
            this.isLoading = false;

            this.noMeetingsAvailable = true;
          }
        },
        (err) => {
          this.isLoading = false;
          this.noMeetingsAvailable = true;

          throw new UserError(err.message);
        }
      );
  }

  fetchReconTypes(){
    this.fileConfigService.fetchReconTypes().pipe(takeUntil(this.subject)).subscribe(res => {

        this.recons = res;

        console.log("RECON TYPES", this.recons)
    })
} 

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }
}
