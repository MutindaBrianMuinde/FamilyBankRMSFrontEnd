import { SelectionModel } from "@angular/cdk/collections";
import { Component, OnInit, ViewChild } from "@angular/core";
import { MatLegacyDialog as MatDialog } from "@angular/material/legacy-dialog";
import { MatLegacyMenuTrigger as MatMenuTrigger } from "@angular/material/legacy-menu";
import { MatLegacyPaginator as MatPaginator } from "@angular/material/legacy-paginator";
import { MatSort } from "@angular/material/sort";
import { MatLegacyTableDataSource as MatTableDataSource } from "@angular/material/legacy-table";
import { Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { AtmConfigService } from "src/app/data/services/atm-config.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { AddAtmConfigComponent } from "../../dialogs/add-atm-config/add-atm-config.component";
import { UpdateAtmConfigDetailsComponent } from "../../dialogs/update-atm-config-details/update-atm-config-details.component";
import { UpdateAtmConfigStatusComponent } from "../../dialogs/update-atm-config-status/update-atm-config-status.component";
import {UserError} from "../../../../shared/data/error";

@Component({
    selector: "app-configurations",
    templateUrl: "./configurations.component.html",
    styleUrls: ["./configurations.component.sass"],
    standalone: false
})
export class ConfigurationsComponent extends BaseComponent implements OnInit {
  records: any[] = [];
  displayedColumns: string[] = [
    "id",
    // "country",
    "terminalId",
    "atmname",
    "atmofficeGL",
    "solId",
    "status",
    "atmofficeGL",
    "updateATMConfig",
    "updateATMStatus"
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

  result: any;
  fileString: string;

  constructor(
    private atmConfigService: AtmConfigService,
    private router: Router,
    private dialog: MatDialog,
    private snackbar: SnackbarService,
    private tokenStorage: TokenStorageService
  ) {
    super();
  }

  ngOnInit(): void {
    this.currentUser = this.tokenStorage.getUser();

    this.username = this.currentUser.username;

    this.fetchAllATMConfigurations();
  }

  refresh() {
    this.fetchAllATMConfigurations();
  }

  fetchAllATMConfigurations() {
    this.records = [];

    this.atmConfigService
      .fetchAllATMConfigurations()
      .pipe(takeUntil(this.subject))
      .subscribe(
        (result) => {
          this.records = result.data;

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
          throw new UserError(err.message);;

        }
      );
  }

  addATMConfig(){
    const dialogRef = this.dialog.open(AddAtmConfigComponent, {
      width: "600px",
      data: {
        data: "",
        action: "Delete",
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      this.fetchAllATMConfigurations();
    });
  }

  updateATMConfigDetails(data){
    const dialogRef = this.dialog.open(UpdateAtmConfigDetailsComponent, {
      width: "600px",
      data: {
        data: data,
        action: "Delete",
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      this.fetchAllATMConfigurations();
    });
  }

  updateATMConfigDetailsStatus(data){
    const dialogRef = this.dialog.open(UpdateAtmConfigStatusComponent, {
      width: "600px",
      data: {
        data: data,
        action: "Delete",
      },
    });

    dialogRef.afterClosed().subscribe((result) => {
      this.fetchAllATMConfigurations();
    });
  } 

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }
}
