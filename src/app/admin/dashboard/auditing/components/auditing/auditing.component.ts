import { AfterViewInit, Component, OnInit, ViewChild } from "@angular/core";
import { AuditService } from "../../services/audit.service";
import { MatTableDataSource } from "@angular/material/table";
import { AuditData } from "../../data/audit-data";
import { DatePipe } from "@angular/common";
import { MatPaginator } from "@angular/material/paginator";
import { pastDateOnly } from "../../../../../Validators/date-validators";
import { UntypedFormControl, UntypedFormGroup, Validators } from "@angular/forms";
import { UserError } from "../../../../../shared/data/error";

import { UAParser } from 'ua-parser-js';
import { MatDialog } from "@angular/material/dialog";
import { ViewAuditDetailsComponent } from "../view-audit-details/view-audit-details.component";

@Component({
    selector: "app-auditing",
    templateUrl: "./auditing.component.html",
    styleUrls: ["./auditing.component.sass"],
    standalone: false
})
export class AuditingComponent implements OnInit {
    columns = ["time", "module", "eventType", "user", "action", "status", "actions"];
    pageSizeOptions = [10, 50, 100, 500, 1000, 10000];
    date: Date = new Date();
    readonly pastDateOnly = pastDateOnly;
    dataSource: MatTableDataSource<AuditData> = new MatTableDataSource<AuditData>(
        []
    );
    @ViewChild(MatPaginator) paginator: MatPaginator;

    dateForm: UntypedFormGroup = new UntypedFormGroup({
        date: new UntypedFormControl("", Validators.required)
    })
    loading: boolean = false;

    constructor(
        private _auditService: AuditService,
        private _datePipe: DatePipe,
        public dialog: MatDialog,
    ) {
    }

    ngOnInit(): void {

    }

    applyFilter(event: any) {
        this.dataSource.filter = event.target.value
    }

    refresh() {
    }

    fetchByDate() {
        this.loading = true;
        const dateString = this._datePipe.transform(this.dateForm.value.date, "yyyy/MM/dd");
        this._auditService.getAllByDate(dateString).subscribe({
            next: (res) => {
                this.dataSource = new MatTableDataSource<AuditData>(res);
                this.dataSource.paginator = this.paginator;
                if (res.length == 0) {
                    throw new UserError("No data found for the selected period");
                }
            },
            complete: () => this.loading = false
        });
    }

    getEventTypeClass(type: string): string {
        const eventType = type?.toUpperCase();
        switch (eventType) {
            case 'CREATE':
            case 'APPROVE':
            case 'ACTIVATE':
            case 'LOGIN':
            case 'COMPLETE':
            case 'VERIFY':
                return 'badge badge-pill badge-primary col-blue';
            case 'UPDATE':
            case 'READ':
            case 'INITIATE':
            case 'EXPORT':
            case 'IMPORT':
                return 'badge badge-pill badge-primary col-purple';
            case 'DELETE':
            case 'DEACTIVATE':
            case 'FAILED':
            case 'REJECT':
            case 'LOCK':
                return 'badge badge-pill badge-primary col-red';
            case 'LOGOUT':
            case 'DOWNLOAD':
                return 'badge badge-pill badge-primary col-brown';
            default:
                return 'badge badge-pill badge-primary col-gray';
        }
    }

    getCategoryClass(category: string): string {
        const map: Record<string, string> = {
            'USERS ACCOUNTS': 'bg-primary bg-opacity-10 text-primary border-primary border-opacity-25',
            'AUTHENTICATION': 'bg-purple bg-opacity-10 text-purple border-purple border-opacity-25',
            'SYSTEM': 'bg-secondary bg-opacity-10 text-secondary border-secondary border-opacity-25'
        };
        return map[category] || map['SYSTEM'];
    }

    getEventIcon(event: string): string {
        const map: Record<string, string> = {
            'UPDATE': 'activity',
            'LOGIN': 'person',
            'LOGOUT': 'box-arrow-right',
            'READ': 'eye'
        };
        return map[event] || 'activity';
    }

    parseUserAgent(userAgent: string) {
        if (!userAgent) {
            return {
                browser: 'Unknown Browser',
                browserVersion: '',
                os: 'Unknown OS',
                osVersion: '',
                device: 'Unknown Device'
            };
        }

        const parser = new UAParser(userAgent);
        const result = parser.getResult();

        return {
            browser: result.browser.name || 'Unknown Browser',
            browserVersion: result.browser.version || '',
            os: result.os.name || 'Unknown OS',
            osVersion: result.os.version || '',
            device: result.device.type || 'Desktop'
        };
    }

    detailsCall(data) {
        this.dialog.open(ViewAuditDetailsComponent, {
            data: {
                record: data,
                action: "details",
            },
            width: "700px",
        });
    }

}
