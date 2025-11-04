import {Component, OnInit, ViewChild} from '@angular/core';
import {pastDateOnly} from "src/app/Validators/date-validators";
import {DatePipe} from "@angular/common";
import {MatLegacyTableDataSource as MatTableDataSource} from "@angular/material/legacy-table";
import {MatLegacyPaginator as MatPaginator} from "@angular/material/legacy-paginator";
import {MatSort} from "@angular/material/sort";
import {MatLegacyMenuTrigger as MatMenuTrigger} from "@angular/material/legacy-menu";
import {SelectionModel} from "@angular/cdk/collections";
import {takeUntil} from "rxjs";
import {UserError} from "../../../../shared/data/error";
import {FileManagementServiceService} from "../../../../data/services/file-management-service.service";
import { HttpParams } from "@angular/common/http";
import {BaseComponent} from "../../../../shared/components/base/base.component";
import {MatLegacyDialog as MatDialog} from "@angular/material/legacy-dialog";
 import {SnackbarService} from "../../../../shared/services/snackbar.service";
import {FileConfigService} from "../../../../data/services/file-config.service";

@Component({
    selector: 'app-recon-files-management',
    templateUrl: './recon-files-management.component.html',
    styleUrls: ['./recon-files-management.component.sass'],
    standalone: false
})
export class ReconFilesManagementComponent extends BaseComponent implements OnInit {
    public readonly pastDateOnly = pastDateOnly;

    constructor(private datePipe: DatePipe, private fileManagement: FileManagementServiceService, private dialog: MatDialog, private snackbar: SnackbarService, private fileConfigService: FileConfigService) {
        super();
    }

    records: any[] = [];
    displayedColumns: string[] = [
        "select",
        "id",
        "reconType",
        "fileType",
        "fileName",
        "fileDate",
        "fileLoaded",
        "download"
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
    recons: any[] = [];
    reconDate: string;
    reconType: string;
    selectedReconType: string = "ALL";

    ngOnInit(): void {
        this.fetchReconTypes();
    }

    refresh() {
        this.fetchFileRecordsByDate();
    }

    fetchReconTypes(){
        this.fileConfigService.fetchReconTypes().pipe(takeUntil(this.subject)).subscribe(res => {

            this.recons = res;

            console.log("RECON TYPES", this.recons)
        })
    }

    fetchFileRecordsByDate() {
        this.isLoading = true;
        this.records = [];
        this.dataSource = new MatTableDataSource<any>([]);
        const params = new HttpParams()
            .set("date", this.reconDate)
            .set("reconType", this.selectedReconType)

        this.fileManagement
            .findAllByFileDate(params)
            .pipe(takeUntil(this.subject))
            .subscribe(
                (result) => {
                    console.log("RESPONCE ", result)
                    this.records = result.data;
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

    fetchFileRecordsByDateAndReconType() {
        this.isLoading = true;
        this.records = [];
        this.dataSource = new MatTableDataSource<any>([]);
        const params = new HttpParams()
            .set("date", this.reconDate)
            .set("recon-type", this.reconType)

        this.fileManagement
            .findAllByFileDateAndReconType(params)
            .pipe(takeUntil(this.subject))
            .subscribe(
                (result) => {
                    console.log("RESPONCE ", result)
                    this.records = result.data;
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

        this.fetchFileRecordsByDate();
    }

    reconTypeChange(event) {
        console.log("Type ", event.value)
        this.selectedReconType = event.value;

        // this.fetchFileRecordsByDateAndReconType()

        this.fetchFileRecordsByDate();
    }

    isAllSelected() {
        const numSelected = this.selection.selected.length;
        const numRows = this.dataSource.data.length;
        return numSelected === numRows;
    }

    masterToggle() {
        this.isAllSelected()
            ? this.selection.clear()
            : this.dataSource.data.forEach((row) => this.selection.select(row));
    }

}
