// import { CommonModule } from '@angular/common';
import { Component, Input, ViewChild } from "@angular/core";
import { FormBuilder, FormGroup } from "@angular/forms";
import { MatDialog } from "@angular/material/dialog";
import { DateRangePickerComponent } from "../date-range-picker/date-range-picker.component";
import { SnackbarService } from "../../services/snackbar.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { MatTableDataSource } from "@angular/material/table";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { NotificationService } from "src/app/data/services/notification.service";

interface GLAccount {
  id?: number;
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  subsidiaryId: number;
  subsidiaryName: string;
  currencyId: number;
  currencyName: string;
  currencyCode: string;
  moduleTypeId: number;
  moduleTypeName: string;
  processType: "SETTLEMENT" | "RECONCILIATION";
  varianceCheck: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  tolerance: number;
  accessFee: number;
  reconType: string;
  status: boolean;
}

@Component({
  selector: "app-dashboard-filter",
  templateUrl: "./dashboard-filter.component.html",
  styleUrl: "./dashboard-filter.component.scss",
  standalone: false,
})
export class DashboardFilterComponent {
  @Input() filterConfig: any = {
    filterBySubsidiary: true,
    filterByModuleType: true,
    filterByGlAccount: true,
    filterByDate: true,
  };

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  subsidiaries: any[] = [];
  moduleTypes: any[] = [];
  glAccounts: GLAccount[] = [];
  totalElements: number = 0;
  placeholdername: string = "Select Subsidiary";
  filterForm!: FormGroup;
  isLoading = false;

  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private formBuilder: FormBuilder,
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService,
    private notificationService: NotificationService,
  ) {
    this.filterForm = this.formBuilder.group({
      subsidiary: [""],
      moduleType: [""],
      glAccount: [""],
      startDate: [""],
      endDate: [""],
    });
  }

  ngOnInit() {
    if (this.filterConfig.filterBySubsidiary) {
      this.loadSubsidiaries();
    }
    if (this.filterConfig.filterByModuleType) {
      this.getModules();
    }
    if (this.filterConfig.filterByGlAccount) {
      this.loadGLAccounts();
    }
  }

  openDatePicker() {
    const dialogRef = this.dialog.open(DateRangePickerComponent, {
      maxHeight: "85vh",
      data: { mode: "single-date" }, // or 'range' if needed
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (!result) return;

      if (result.date) {
        // Single-date mode
        this.filterForm.patchValue({ startDate: result.date, endDate: "" });
      } else if (result.start && result.end) {
        // Range mode
        this.filterForm.patchValue({
          startDate: result.start,
          endDate: result.end,
        });
      }
    });
  }

  loadSubsidiaries(
    page: number = 0,
    size: number = 50,
    sortBy: string = "",
    direction: string = "asc",
  ) {
    this.isLoading = true;

    this.configService
      .getAllSubsidiaries(page, size, sortBy, direction)
      .subscribe({
        next: (res: any) => {
          const data = res.result?.data || [];

          // Only keep active subsidiaries
          const activeSubsidiaries = data.filter((sub: any) => sub.status);

          // Map to consistent {id, name} format
          this.subsidiaries = activeSubsidiaries.map((sub: any) => ({
            id: sub.id,
            name: sub.subsidiaryName,
          }));

          // If only one active subsidiary, automatically fill the form and hide dropdown
          if (this.subsidiaries.length === 1) {
            this.filterForm.patchValue({
              subsidiary: this.subsidiaries[0].name,
            });
          }

          this.isLoading = false;
        },
        error: (err: any) => {
          console.error("Error fetching subsidiaries:", err);
          this.isLoading = false;
          this.snackbar.alertError(
            "Failed to load subsidiaries: " + err.message,
          );
        },
      });
  }

  getModules(): void {
    this.isLoading = true;
    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = res.result?.data || [];
          this.dataSource = new MatTableDataSource(this.moduleTypes);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError("Failed to load Module Types" + err.message);
          this.isLoading = false;
        },
      });
  }

  loadGLAccounts(): void {
    this.isLoading = true;

    this.configService.getAllGLAccounts().subscribe({
      next: (res) => {
        this.glAccounts = res.result?.data || res;
        this.totalElements = res.totalElements || this.glAccounts.length;

        this.dataSource.data = this.glAccounts;

        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
          if (this.sort) {
            this.dataSource.sort = this.sort;
          }
        });

        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching GL accounts:", err);
        this.isLoading = false;
        const errorMsg =
          err.error?.message || err.message || "Failed to load GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }
}
