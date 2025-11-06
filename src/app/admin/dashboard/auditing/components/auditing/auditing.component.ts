import { Component, OnInit, ViewChild } from "@angular/core";
import { AuditService } from "../../services/audit.service";
import { MatTableDataSource } from "@angular/material/table";
import { AuditData } from "../../data/audit-data";
import { DatePipe } from "@angular/common";
import { MatPaginator } from "@angular/material/paginator";
import { pastDateOnly } from "../../../../../Validators/date-validators";
import { UntypedFormControl, UntypedFormGroup, Validators } from "@angular/forms";
import { UserError } from "../../../../../shared/data/error";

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

    getCategoryClass(category: string): string {
        const map: Record<string, string> = {
            'USER ACCOUNTS': 'bg-primary bg-opacity-10 text-primary border-primary border-opacity-25',
            'AUTHENTICATION': 'bg-blue bg-opacity-10 text-blue border-blue border-opacity-25',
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
