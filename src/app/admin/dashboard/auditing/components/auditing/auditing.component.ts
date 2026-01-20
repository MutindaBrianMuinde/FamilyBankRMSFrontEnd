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

@Component({
  selector: "app-auditing",
  templateUrl: "./auditing.component.html",
  styleUrls: ["./auditing.component.sass"],
  standalone: false,
})
export class AuditingComponent implements OnInit {
  auditData: AuditData[] = [];

  columns = [
    { label: "ID", field: "index" },

    { label: "Module", field: "moduleType" },
    { label: "Event Type", field: "eventType" },
    { label: "User", field: "userEmail" },
    { label: "Timestamp", field: "timestamp" },
    { label: "Status", field: "status" },
    { label: "Activity", field: "activity" },
  ];

  date: Date = new Date();
  maxDate = new Date().toISOString().split("T")[0];
  readonly pastDateOnly = pastDateOnly;
  dataSource: MatTableDataSource<AuditData> = new MatTableDataSource<AuditData>(
    [],
  );

  // pages: number[] = [];
  totalRows = 0;
  pageSize = 10;
  currentPage = 0;
  pageSizeOptions = [10, 50, 100, 500, 1000, 10000];

  page = 1;
  audit: any;

  get startRecord(): number {
    return this.auditData.length === 0
      ? 0
      : (this.page - 1) * this.pageSize + 1;
  }

  get endRecord(): number {
    return Math.min(this.page * this.pageSize, this.totalRows);
  }

  get totalPages(): number {
    return Math.ceil(this.totalRows / this.pageSize);
  }

  get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  prevPage() {
    if (this.page > 1) {
      this.page--;
      this.currentPage = this.page - 1; // API is 0-indexed
      this.fetchByDate();
    }
  }

  nextPage() {
    if (this.page < this.totalPages) {
      this.page++;
      this.currentPage = this.page - 1;
      this.fetchByDate();
    }
  }

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  dateForm: UntypedFormGroup = new UntypedFormGroup({
    date: new UntypedFormControl(new Date(), Validators.required),
  });
  loading: boolean = false;

  constructor(
    private _auditService: AuditService,
    private _datePipe: DatePipe,
    public dialog: MatDialog,
  ) {}

  ngOnInit(): void {
    this.fetchByDate();
  }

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
      "yyyy/MM/dd",
    );

    const sortBy = this.sort?.active || "id";
    const direction = this.sort?.direction || "asc";

    this._auditService
      .getAllByDate(
        dateString,
        this.currentPage,
        this.pageSize,
        sortBy,
        direction,
      )
      .subscribe({
        next: (res) => {
          // map timestamp to human-readable string
          this.auditData = res.result.data.map((item) => ({
            ...item,
            timestamp: new Date(item.timestamp).toLocaleString(), // readable timestamp
          }));

          this.currentPage = res.result.currentPage;
          this.totalRows = res.result.totalItems;

          if (this.auditData.length === 0) {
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
}
