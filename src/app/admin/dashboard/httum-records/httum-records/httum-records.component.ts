import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import { MatDialog } from '@angular/material/dialog';
import { finalize, Subject, take, takeUntil } from 'rxjs';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { NavigationExtras, Router } from '@angular/router';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

export type HttumStatus = 'Pending' | 'Verified' | 'Posted' | 'Failed';

@Component({
  selector: 'app-httum-records',
  standalone: false,
  templateUrl: './httum-records.component.html',
  styleUrl: './httum-records.component.sass',
})
export class HttumRecordsComponent implements OnInit {
  protected readonly permissionsReference = PermissionsReference;
  dateForm: FormGroup = new FormGroup({
    moduleName: new FormControl("", Validators.required),
    date: new FormControl("", Validators.required),
    status: new FormControl("", Validators.required)
  });

  statusOptions = [
    { label: 'Pending Upload File', value: 'Pending' },
    { label: 'Verified Upload File', value: 'Verified' },
    { label: 'Posted Upload File', value: 'Posted' },
    { label: 'Failed Upload File', value: 'Failed' },
  ];

  selectedStatus: string = '';
  currentPage = 0;
  pageSize = 10;

  httumDataMap: Record<HttumStatus, any[]> = {
    Pending: [],
    Verified: [],
    Posted: [],
    Failed: [],
  };

  pendingRecords: number = 0;
  verifiedRecords: number = 0;
  postedRecords: number = 0;
  failedRecords: number = 0;

  isLoading = true;
  loadingModules = false;
  selectedModuleTypeId!: number;
  destroy$: Subject<boolean> = new Subject<boolean>();
  moduleTypes: { id: number; name: string }[] = [];

  pendingColumns = [
    { label: "Select", field: "select" },
    { label: "RRN", field: "rrn", width: "20ch" },
    { label: "Narration", field: "narration", width: "20ch" },
    { label: "Credit", field: "forAcid", width: "20ch" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy", width: "12ch" },
  ];

  approvedColumns = [
    { label: "#", field: "index" },
    { label: "RRN", field: "rrn", width: "20ch" },
    { label: "Narration", field: "narration", width: "20ch" },
    { label: "Credit", field: "forAcid", width: "20ch" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy", width: "12ch" },
  ];

  postedColumns = [
    { label: "#", field: "index" },
    { label: "RRN", field: "rrn", width: "20ch" },
    { label: "Narration", field: "narration", width: "20ch" },
    { label: "Credit", field: "forAcid", width: "20ch" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy", width: "12ch" },
  ];

  failedColumns = [
    { label: "#", field: "index" },
    { label: "RRN", field: "rrn", width: "20ch" },
    { label: "Narration", field: "narration" },
    { label: "Credit", field: "forAcid" },
    { label: "Error Descr", field: "errorDescription", width: "20ch" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy", width: "12ch" },
  ];

  action = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewHTTUMRecords(row)
    },
  ];

  selectedTabIndex: number = 0;
  maxDate = new Date().toISOString().split("T")[0];

  columnsByStatus = {
    Pending: this.pendingColumns,
    Verified: this.approvedColumns,
    Posted: this.postedColumns,
    Failed: this.failedColumns,
  };

  defaultColumns = this.approvedColumns;

  constructor(
    private _datePipe: DatePipe,
    private dialog: MatDialog,
    private router: Router,
    private snackbar: NotificationToastService,
    private httumService: ServiceService,
    private configService: ConfigshandlerService,
  ) {}

  ngOnInit(): void {
    this.searchModuleTypes();

    // Watch for form changes
    this.dateForm.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe(values => {
      if (values.date && values.moduleName && values.status) {
        this.selectedStatus = values.status;
        this.loadHTTUMByStatus(values.status);
      }
    });
  }

  get currentStatusLabel(): string {
    return (
      this.statusOptions.find(s => s.value === this.selectedStatus)?.label || 'Upload File Records'
    );
  }

  get currentTableSubtitle(): string {
    switch (this.selectedStatus) {
      case 'Pending': return 'List of pending upload file records in the system.';
      case 'Verified': return 'List of verified upload file records in the system.';
      case 'Posted': return 'List of posted upload file records in the system.';
      case 'Failed': return 'List of failed upload file records in the system.';
      default: return 'List of upload file records in the system';
    }
  }

  get currentColumns() {
    if (!this.selectedStatus) {
      return this.defaultColumns;
    }

    return this.columnsByStatus[this.selectedStatus];
  }

  get currentData() {
    if (!this.selectedStatus) {
      return [];
    }

    return this.httumDataMap[this.selectedStatus];
  }

  selectedDate: string = "";
  onDateChange(event) {
    const date = event.value;
    this.selectedDate = this._datePipe.transform(date, "MM/dd/yyyy")
  }

  async onModuleTypeChange(moduleTypeId: number) {
    console.log("Selected Module Type ID:", moduleTypeId);
    this.selectedModuleTypeId = +moduleTypeId;
    this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);
  }

  onStatusChange(status: HttumStatus): void {
    this.selectedStatus = status;
    this.dateForm.get('status')?.setValue(status, { emitEvent: false });

    if (this.dateForm.valid) {
      this.loadHTTUMByStatus(status);
    }
  }

  loadHTTUMByStatus(status: string): void {
    // Check if required fields are filled
    if (!this.dateForm.value.date || !this.dateForm.value.moduleName) {
      console.warn('Date and Module Type are required to fetch data');
      this.httumDataMap[status as HttumStatus] = [];
      return;
    }
    
    this.isLoading = true;

    const params = new HttpParams()
      .set("page", this.currentPage.toString())
      .set("size", this.pageSize.toString())
      .set('moduleName', this.dateForm.value.moduleName)
      .set('date', this.dateForm.value.date)
      .set('status', status);
    this.httumService.fetchAllHTTUM(params).subscribe({
      next: (res: any) => {
        console.log(`Loaded ${status} records:`, res);
        
        // Process and map the data
        this.httumDataMap[status as HttumStatus] = (res.data || []).map(record => {
          const debitParticular = record.particulars?.find(p => p.tranType === 'D');
          const creditParticular = record.particulars?.find(p => p.tranType === 'C');

          return {
            ...record,
            narration: debitParticular?.narration || creditParticular?.narration || '',
            forDebit: debitParticular?.forAcid || '',
            forAcid: creditParticular?.forAcid || '',
            amount: record.amount
          };
        });

        // Update the count for this specific status
        this.updateCountForStatus(status as HttumStatus, res.totalItems || 0);
        
        this.isLoading = false;
      },
      error: (err) => {
        console.error(`Error loading ${status} httum:`, err);
        this.httumDataMap[status as HttumStatus] = [];
        this.isLoading = false;
      }
    });
  }

  // Helper method to update specific status count
  private updateCountForStatus(status: HttumStatus, count: number): void {
    switch (status) {
      case 'Pending':
        this.pendingRecords = count;
        break;
      case 'Verified':
        this.verifiedRecords = count;
        break;
      case 'Posted':
        this.postedRecords = count;
        break;
      case 'Failed':
        this.failedRecords = count;
        break;
    }
  }

  onPageChange(event: { pageIndex: number, pageSize: number }): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadHTTUMByStatus(this.selectedStatus);
  }

  searchModuleTypes(searchTerm?: string) {
    this.loadingModules = true;

    const params = {
      page: 0,
      size: 1000,
      direction: 'asc',
      sortBy: 'moduleName',
      keyword: searchTerm ? searchTerm : ''
    };

    this.configService.searchAllModuleTypes(params).pipe(
      finalize(() => {
        this.loadingModules = false;
      }),
      takeUntil(this.destroy$))
    .subscribe({
      next: (res: any) => {
        this.moduleTypes = (res?.data || []).filter((m: any) => m.status === true).map((m: any) => ({
          id: m.id,
          name: m.moduleName,
          processType: m.processType,
          hasSessions: m.hasSessions,
          sessions: m.sessions || [],
          glMaintenances: m.glMaintenances
        }));

        this.isLoading = false;
      },
      error: () => (this.isLoading = false)
    });
  }

  checkModulesOnClick() {
    if (this.moduleTypes.length === 0 && !this.loadingModules) {
      this.snackbar.alertError('No modules found');
    }
  }

  viewHTTUMRecords(row: any) {
    console.log('Navigating to view HTTUM records...', row);
    const navigationExtras: NavigationExtras = {
      queryParams: {
        status: row.status,
        moduleName: this.dateForm.value.moduleName,
        date: this.dateForm.value.date
      }
    };
    console.log('view', navigationExtras)

    this.router.navigate(['/admin/dashboard/upload-file-records/view', row.id], navigationExtras);
  }

  updateSearch(event:any[],status){
    this.currentPage = event[0];
    this.pageSize = event[1];
    this.searchGen(event[0], event[1], event[2], status)
  }

  searchGen(page, size, value: string, status) {
    const params = new HttpParams()
      .set("page", page)
      .set("size", size)
      .set("status", status)
      .set('reconType', this.dateForm.value.moduleName)
      .set("searchValue", value)
    this.httumService
      .globalHTTUMSearch(params)
      .subscribe({
        next: (res) => {
          console.log("search data", res)
          this.isLoading = false;
          this.httumDataMap[status] = res.entity.data || [];
        },
      });
  }

  generateExcelReport(cardStatus: HttumStatus) {
    if (!this.dateForm.value.date || !this.dateForm.value.moduleName || !this.selectedStatus) {
      this.snackbar.alertError('Please select module, date and status first');
      return;
    }

    const status = cardStatus.toLowerCase();
    const date = this._datePipe.transform(this.dateForm.value.date, "yyyy-MM-dd");

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '700px',
      disableClose: true,
      data: {
        title: `Generate ${status} upload file records excel`,
        message: `Are you sure you want to generate excel report?`,
        confirmText: 'Generate',
        cancelText: 'Cancel',
      }
    });

    dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(() => {
      this.isLoading = true;
      const params = new HttpParams()
        .set("reconType", this.dateForm.value.moduleName)
        .set("postStatus", status)
        .set("date", date);
      this.httumService.generateHTTUMExcelReport(params).subscribe({
        next: (res) => {
          const a = document.createElement("a");
          document.body.appendChild(a);
          const blob: any = new Blob([res.data], {
            type: "octet/stream",
          });
          const url = window.URL.createObjectURL(blob);
          a.href = url;
          a.download = `UPLOAD_FILE_${this.dateForm.value.moduleName}_${status}_${date}.xlsx`;
          a.click();
          window.URL.revokeObjectURL(url);
          this.isLoading = false;
          dialogRef.close(true);
          this.snackbar.alertSuccess("Report generated successfully");
        },
        error: (err) => {
          console.log("Error generating excel report", err);
          this.isLoading = false;
          dialogRef.close(true);
          this.snackbar.alertError("Excel File could not be generated");
        }
      });
    });
  }
}