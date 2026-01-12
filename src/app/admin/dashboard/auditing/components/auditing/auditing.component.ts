import { Component, OnInit, ViewChild } from "@angular/core";
import { AuditService } from "../../services/audit.service";
import { MatTableDataSource } from "@angular/material/table";
import { AuditData } from "../../data/audit-data";
import { DatePipe } from "@angular/common";
import { MatPaginator, PageEvent } from "@angular/material/paginator";
import { pastDateOnly } from "../../../../../Validators/date-validators";
import {
  UntypedFormControl,
  UntypedFormGroup,
  Validators,
} from "@angular/forms";
import { UserError } from "../../../../../shared/data/error";

import { MatDialog } from "@angular/material/dialog";
import { ViewAuditDetailsComponent } from "../view-audit-details/view-audit-details.component";
import { MatSort } from "@angular/material/sort";
import { merge, tap } from "rxjs";
import { DateRangePickerComponent } from "src/app/shared/components/date-range-picker/date-range-picker.component";

@Component({
  selector: "app-auditing",
  templateUrl: "./auditing.component.html",
  styleUrls: ["./auditing.component.sass"],
  standalone: false,
})
export class AuditingComponent implements OnInit {
  tableHeaderButtons = [
    // { id: "refresh", label: "Refresh", icon: "refresh", variant: "primary" },
  ];

  columns = [
    { label: "ID", field: "id" },
    { label: "Timestamp", field: "timestamp" },
    { label: "Module", field: "moduleType" },
    { label: "Event Type", field: "eventType" },
    { label: "User", field: "userEmail" },
    { label: "Activity", field: "activity" },
    { label: "Status", field: "status" },
  ];

  onHeaderButton(id: string) {
    if (id === "refresh") this.fetchByDate();
  }

  date: Date = new Date();
  maxDate = new Date().toISOString().split("T")[0];
  readonly pastDateOnly = pastDateOnly;
  dataSource: MatTableDataSource<AuditData> = new MatTableDataSource<AuditData>(
    []
  );

  pages: number[] = [];
  totalRows = 0;
  pageSize = 10;
  currentPage = 0;
  pageSizeOptions = [10, 50, 100, 500, 1000, 10000];

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dateForm: UntypedFormGroup = new UntypedFormGroup({
    date: new UntypedFormControl("", Validators.required),
  });
  loading: boolean = false;
  selectedDate: string = "";

  constructor(
    private _auditService: AuditService,
    private _datePipe: DatePipe,
    public dialog: MatDialog
  ) {}

  ngOnInit(): void {}

  ngAfterViewInit(): void {
    // listen to paginator or sort changes
    merge(this.sort.sortChange, this.paginator.page)
      .pipe(tap(() => this.fetchByDate()))
      .subscribe();
  }

  applyFilter(event: any) {
    this.dataSource.filter = event.target.value;
  }

  refresh() {}

  fetchByDate() {
    this.loading = true;
    const dateString = this._datePipe.transform(
      this.dateForm.value.date,
      "yyyy/MM/dd"
    );

    const sortBy = this.sort?.active || "id";
    const direction = this.sort?.direction || "asc";

    this._auditService
      .getAllByDate(
        dateString,
        this.currentPage,
        this.pageSize,
        sortBy,
        direction
      )
      .subscribe({
        next: (res) => {
          this.dataSource = new MatTableDataSource<AuditData>(res.result.data);
          this.currentPage = res.result.currentPage;
          this.totalRows = res.result.totalItems;
          if (res.length == 0) {
            throw new UserError("No data found for the selected period");
          }
        },
        complete: () => (this.loading = false),
      });
  }

  pageChanged(event: PageEvent) {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.fetchByDate();
  }

  getCategoryClass(category: string): string {
    const map: Record<string, string> = {
      "USER ACCOUNTS":
        "bg-primary bg-opacity-10 text-primary border-primary border-opacity-25",
      AUTHENTICATION:
        "bg-blue bg-opacity-10 text-blue border-blue border-opacity-25",
      SYSTEM:
        "bg-secondary bg-opacity-10 text-secondary border-secondary border-opacity-25",
    };
    return map[category] || map["SYSTEM"];
  }

  getEventIcon(event: string): string {
    const map: Record<string, string> = {
      UPDATE: "activity",
      LOGIN: "person",
      LOGOUT: "box-arrow-right",
      READ: "eye",
    };
    return map[event] || "activity";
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

  openDatePicker(){
      this.dialog.open(DateRangePickerComponent, {
        // width: '800px',
        maxHeight: '85vh',
      });
    }

    onDateChange(event: Event): void {
  const input = event.target as HTMLInputElement;
  this.selectedDate = input.value;
}
}
