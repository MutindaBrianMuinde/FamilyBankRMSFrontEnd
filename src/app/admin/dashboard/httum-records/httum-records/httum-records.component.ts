import { Component, OnInit } from '@angular/core';
import { HttpParams } from '@angular/common/http';
import { ServiceService } from 'src/app/users/services/service.service';
import { MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { ViewHttumRecordsComponent } from '../dialogs/view-httum-records/view-httum-records.component';
import { ExcelHttumRecordsComponent } from '../dialogs/excel-httum-records/excel-httum-records.component';
import { DatePipe } from '@angular/common';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

export type HttumStatus = 'PENDING' | 'VERIFIED' | 'POSTED' | 'FAILED';

@Component({
  selector: 'app-httum-records',
  standalone: false,
  templateUrl: './httum-records.component.html',
  styleUrl: './httum-records.component.sass',
})
export class HttumRecordsComponent implements OnInit {
  dateForm: FormGroup = new FormGroup({
    moduleName: new FormControl("", Validators.required),
    date: new FormControl("", Validators.required),
    status: new FormControl("", Validators.required)
  });

  statusOptions = [
    { label: 'Pending HTTUM', value: 'PENDING' },
    { label: 'Verified HTTUM', value: 'VERIFIED' },
    { label: 'Posted HTTUM', value: 'POSTED' },
    { label: 'Failed HTTUM', value: 'FAILED' },
  ];

  selectedStatus: string = '';

  httumDataMap: Record<HttumStatus, any[]> = {
    PENDING: [],
    VERIFIED: [],
    POSTED: [],
    FAILED: [],
  };

  pendingRecords: number = 0;
  verifiedRecords: number = 0;
  postedRecords: number = 0;
  failedRecords: number = 0;

  isLoading = true;
  selectedModuleTypeId!: number;
  destroy$: Subject<boolean> = new Subject<boolean>();
  moduleTypes: { id: number; name: string }[] = [];

  pendingColumns = [
    { label: "Select", field: "select" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  approvedColumns = [
    { label: "ID", field: "id" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  postedColumns = [
    { label: "ID", field: "id" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Debit", field: "forDebit" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  failedColumns = [
    { label: "ID", field: "id" },
    { label: "RRN", field: "rrn" },
    { label: "Narration", field: "narration"},
    { label: "Credit", field: "forAcid" },
    { label: "Error Descr", field: "errorDescription" },
    { label: "Amount", field: "amount" },
    { label: "Entered By", field: "enteredBy" },
  ];

  action = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewHTTUMConfig(row)
    },
  ];

  selectedTabIndex: number = 0;
  maxDate = new Date().toISOString().split("T")[0];

  columnsByStatus = {
    PENDING: this.pendingColumns,
    VERIFIED: this.approvedColumns,
    POSTED: this.postedColumns,
    FAILED: this.failedColumns,
  };

  defaultColumns = this.approvedColumns;

  constructor(
    private _datePipe: DatePipe,
    private dialog: MatDialog,
    private httumService: ServiceService,
    private configService: ConfigshandlerService,
  ) {}

  ngOnInit(): void {
    this.getModules();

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
      this.statusOptions.find(s => s.value === this.selectedStatus)?.label || 'HTTUM Records'
    );
  }

  get currentTableSubtitle(): string {
    switch (this.selectedStatus) {
      case 'PENDING': return 'List of pending httum in the system.';
      case 'VERIFIED': return 'List of approved httum in the system.';
      case 'POSTED': return 'List of posted httum in the system.';
      case 'FAILED': return 'List of failed httum in the system.';
      default: return 'List of HTTUM in the system';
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

  // Also update fetchRecords to handle status-specific fetch
  fetchRecords(): void {
    if (!this.dateForm.valid || !this.selectedStatus) {
      return;
    }

    this.loadHTTUMByStatus(this.selectedStatus);
  }

  // Update loadHTTUMByStatus to be more efficient
  loadHTTUMByStatus(status: string): void {
    // Check if required fields are filled
    if (!this.dateForm.value.date || !this.dateForm.value.moduleName) {
      console.warn('Date and Module Type are required to fetch data');
      this.httumDataMap[status as HttumStatus] = [];
      return;
    }
    
    this.isLoading = true;

    const params = new HttpParams()
      .set("page", 0)
      .set("size", 10)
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
      case 'PENDING':
        this.pendingRecords = count;
        break;
      case 'VERIFIED':
        this.verifiedRecords = count;
        break;
      case 'POSTED':
        this.postedRecords = count;
        break;
      case 'FAILED':
        this.failedRecords = count;
        break;
    }
  }

  // fetchRecords(): void {
  //   Object.keys(this.httumDataMap).forEach(status =>
  //     this.loadHTTUMByStatus(status)
  //   );    
  // }

  getModules(): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(0, 10, "id", 'desc')
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || []).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));

          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.isLoading = false;
        }
      });
  }

  // loadHTTUMByStatus(status: string): void {
  //   this.isLoading = true;

  //   const params = new HttpParams()
  //     .set("page", 0)
  //     .set("size", 10)
  //     .set('moduleName', this.dateForm.value.moduleName)
  //     .set('date', this.dateForm.value.date)
  //     .set('status', status);
  //   this.httumService.fetchAllHTTUM(params).subscribe({
  //     next: (res: any) => {
  //       console.log('response', res);
  //       this.httumDataMap[status as HttumStatus] = (res.data || []).map(record => {
  //         const debitParticular = record.particulars?.find(p => p.tranType === 'D');
  //         const creditParticular = record.particulars?.find(p => p.tranType === 'C');

  //         return {
  //           ...record,
  //           narration: debitParticular?.narration || creditParticular?.narration || '',
  //           forDebit: debitParticular?.forAcid || '',
  //           forAcid: creditParticular?.forAcid || '',
  //           amount: record.amount
  //         };
  //       });

  //       // Update totals
  //       switch (status) {
  //         case 'PENDING':
  //           this.pendingRecords = res.totalItems || this.httumDataMap[status].length;
  //           break;
  //         case 'VERIFIED':
  //           this.verifiedRecords = res.totalItems || this.httumDataMap[status].length;
  //           break;
  //         case 'POSTED':
  //           this.postedRecords = res.totalItems || this.httumDataMap[status].length;
  //           break;
  //         case 'FAILED':
  //           this.failedRecords = res.totalItems || this.httumDataMap[status].length;
  //           break;
  //       }
  //       this.isLoading = false;
  //     },
  //     error: (err) => {
  //       console.error(`Error loading ${status} httum:`, err);
  //       this.isLoading = false;
  //     }
  //   });
  // }

  updateTable(event: number) {
    this.fetchRecords();
  }

  viewHTTUMConfig(row: any) {
    let title = "";
  
    // Determine title based on selected tab
    switch (this.selectedTabIndex) {
      case 0:
        title = "Pending HTTUM";
        break;
      case 1:
        title = "Approved HTTUM";
        break;
      case 2:
        title = "Posted HTTUM";
        break;
      case 3:
        title = "Failed HTTUM";
        break;
      default:
        title = "HTTUM Details";
    }

    this.dialog.open(ViewHttumRecordsComponent, {
      width: '69%',
      data: { httum: row, title: title}
    });
    console.log('dialog', this.dialog)
    this.fetchRecords();
  }

  updateSearch(event:any[],status){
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

  generateExcelReport(data): void {
    const date = this._datePipe.transform(this.dateForm.value.date, "yyyy-MM-dd");
    const requiredParams = JSON.stringify(date);
    this.dialog.open(ExcelHttumRecordsComponent, {
      width: '650px',
      disableClose: true,
      data: {
        title: data,
        date: requiredParams,
        moduleName: this.dateForm.value.moduleName
      },
    });
    console.log("Report generation dialog opened, for data:", {
      title: data,
      date: requiredParams,
      moduleName: this.dateForm.value.moduleName
    });
  }
}