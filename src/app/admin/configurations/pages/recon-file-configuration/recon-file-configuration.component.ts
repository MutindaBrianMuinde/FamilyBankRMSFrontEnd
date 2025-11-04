import { SelectionModel } from '@angular/cdk/collections';
import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, OnInit, ViewChild } from '@angular/core';
import { MatLegacyDialog as MatDialog } from '@angular/material/legacy-dialog';
import { MatLegacyMenuTrigger as MatMenuTrigger } from '@angular/material/legacy-menu';
import { MatLegacyPaginator as MatPaginator } from '@angular/material/legacy-paginator';
import { MatSort } from '@angular/material/sort';
import { MatLegacyTableDataSource as MatTableDataSource } from '@angular/material/legacy-table';
import { takeUntil } from 'rxjs';
import { pastDateOnly } from 'src/app/Validators/date-validators';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { FileConfigService } from 'src/app/data/services/file-config.service';
import { AddReconFileConfigComponent } from '../../dialogs/add-recon-file-config/add-recon-file-config.component';
import { ReconFileConfigDetailsComponent } from '../../dialogs/recon-file-config-details/recon-file-config-details.component';
import { AddReconFileConfigurationComponent } from '../../dialogs/add-recon-file-configuration/add-recon-file-configuration.component';


@Component({
    selector: 'app-recon-file-configuration',
    templateUrl: './recon-file-configuration.component.html',
    styleUrls: ['./recon-file-configuration.component.sass'],
    standalone: false
})
export class ReconFileConfigurationComponent extends BaseComponent implements OnInit {
  public readonly pastDateOnly = pastDateOnly;

    constructor(private datePipe: DatePipe, private fileConfigService: FileConfigService, private dialog: MatDialog, private snackbar: SnackbarService) {
        super();
    }

    records: any[] = [];
    displayedColumns: string[] = [
        "id",
        "reconType",
        "fileType",
        "fileName",
        "fileExtension",
        "fileDateFormat",
        "action"
    ];
    dataSource!: MatTableDataSource<any>;
    @ViewChild(MatPaginator) paginator!: MatPaginator;
    @ViewChild(MatSort) sort!: MatSort;
    contextMenu: MatMenuTrigger;
    contextMenuPosition = {x: "0px", y: "0px"};

    selection = new SelectionModel<any>(true, []);
    data: any;
    error: any;
    isLoading: boolean;
    currentUserRole: any;
    noMeetingsAvailable: boolean = true;
    currentUser: any;
    username: string;

    result: any
    fileString: string
    reconTypes: any[] = []
    reconDate: string;
    reconType: string = "ALL";

    ngOnInit(): void {
        this.fetchReconTypes();

        this.findAllConfigurations();
    }

    refresh() {
        this.findAllConfigurations();
    }

    fetchReconTypes(){
        this.fileConfigService.fetchReconTypes().pipe(takeUntil(this.subject)).subscribe(res => {
            
            this.reconTypes = res;

            console.log("RECON TYPES", this.reconTypes)
        })
    }

    findAllConfigurations() {
        this.isLoading = true;
        this.records = [];
        this.dataSource = new MatTableDataSource<any>([]);
        const params = new HttpParams()
            .set("reconType", this.reconType)

        this.fileConfigService
            .fetchAllFileConfigurations(params)
            .pipe(takeUntil(this.subject))
            .subscribe(
                (result) => {
                    console.log("RESPONCE ", result)
                    this.records = result;
                    console.log("File Records", this.records);

                    if (this.records != null) {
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

    fetchFileConfigurationByReconType() {
        this.isLoading = true;
        this.records = [];
        this.dataSource = new MatTableDataSource<any>([]);
        const params = new HttpParams()
            // .set("date", this.reconDate)
            .set("reconType", this.reconType)

        this.fileConfigService.fetchFileConfigurationsByReconType(params)
            .pipe(takeUntil(this.subject))
            .subscribe(
                (result) => {
                    console.log("RESPONCE ", result)
                    this.records = result;
                    console.log("File Records", this.records);

                    if (this.records != null) {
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

    addFileConfig(){
        const dialogRef = this.dialog.open(AddReconFileConfigurationComponent, {
            width: "600px",
            data: {
                action: "Add File Config",
            },
        });

        dialogRef.afterClosed().subscribe((result) => {
            this.findAllConfigurations();
        });
    }

    editFileConfig(data){
        const dialogRef = this.dialog.open(AddReconFileConfigComponent, {
            width: "600px",
            data: {
                data,
                action: "Update File Config",
            },
        });

        dialogRef.afterClosed().subscribe((result) => {
            this.findAllConfigurations();
        });
    }

    viewFileConfig(data){
        const dialogRef = this.dialog.open(ReconFileConfigDetailsComponent, {
            width: "600px",
            data: {
                data,
                action: "View File Config",
            },
        });
    }

    applyFilter(event: Event) {
        const filterValue = (event.target as HTMLInputElement).value;
        this.dataSource.filter = filterValue.trim().toLowerCase();
        if (this.dataSource.paginator) {
            this.dataSource.paginator.firstPage();
        }
    }

    dateValueChanged(event) {
        console.log(this.datePipe.transform(event.value, "yyyy-MM-dd"));

        this.reconDate = this.datePipe.transform(event.value, "yyyy-MM-dd");

        this.findAllConfigurations();
    }

    reconTypeChange(event) {
        console.log("Type ", event.value)
        this.reconType = event.value;

        this.findAllConfigurations()
    }

}
