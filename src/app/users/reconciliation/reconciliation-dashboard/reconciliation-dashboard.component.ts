import { Component, OnInit } from '@angular/core';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconService } from '../services/recon.service';
import { B2cExcelComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-excel/b2c-excel.component';
import { MatDialog } from '@angular/material/dialog';
import { B2cImtViewRecordsComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-imt-view-records/b2c-imt-view-records.component';
import { BehaviorSubject, takeUntil } from 'rxjs';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/module.d-CnjH8Dlt';
import { UserError } from 'src/app/shared/data/error';

interface Card {
  title: string;
  subTitle: string;
  count: number;
  icon: string;
}

export enum ReconType {
  MOBILE = 'MOBILE',
  NOSTROS = 'NOSTROS',
  CARDS = 'CARDS',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'CONTROLLED'
}

@Component({
  selector: 'app-reconciliation-dashboard',
  standalone: false,
  templateUrl: './reconciliation-dashboard.component.html',
  styleUrl: './reconciliation-dashboard.component.scss'
})
export class ReconciliationDashboardComponent extends BaseComponent implements OnInit{
  dateForm: FormGroup = new FormGroup({
    processingDate: new FormControl("", Validators.required),
    moduleTypeId: new FormControl("", Validators.required)
  });
  
  all: BehaviorSubject<any> = new BehaviorSubject([]);
  matched: BehaviorSubject<any> = new BehaviorSubject([]);
  mismatch: BehaviorSubject<any> = new BehaviorSubject([]);
  manual: BehaviorSubject<any> = new BehaviorSubject([]);
  debit: BehaviorSubject<any> = new BehaviorSubject([]);
  charges: BehaviorSubject<any> = new BehaviorSubject([]);
  reversal: BehaviorSubject<any> = new BehaviorSubject([]);
  spillovers: BehaviorSubject<any> = new BehaviorSubject([]);
  paidin: BehaviorSubject<any> = new BehaviorSubject([]);

  isDataFetched: boolean = false;
  isLoading: boolean = false;
  isReconInitiating: boolean = false;
  dateString: string;

  allRecords = 0;
  matchedRecords = 0;
  mismatchRecords = 0;
  pendingRecords: number = 0;
  manualRecords: number = 0;
  spillOverRecords: number = 0;
  paidInRecords: number = 0;
  debitRecords: number = 0;
  reversalRecords: number = 0;
  chargeRecords: number = 0;
  finChargesRecords: number = 0;

  reconTypes: ReconType[] = Object.values(ReconType);
  ReconType = ReconType;

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewRecords(row),
    },
  ];

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  selectedReconType: string = 'Mobile';
  filteredModuleTypes: string[] = [];
  moduleTypes: any[] = []; 
  selectedDate: string = '';
  selectedModuleType = '';

  // Tabs
  activeTab: string = 'All Records';
  tabs: string[] = [];

  // Table data
  tableData: any[] = [];
  displayedColumns: { label: string; field: string; type?: string }[] = [];

  tabColumns: { [key: string]: string[] } = {
    'All Records': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Exceptions': ['select', 'rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'ageInDays', 'action'],
    'Matches': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Charges': ['details', 'receiptNo', 'tranAmount', 'initiationTime', 'completionTime', 'exceptionReason', 'action'],
    'Reversal': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Debit': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Paid In': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],    
    'Spillovers': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Verified Transactions': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action']
  };

  cardList: Card[] = [
    { title: 'Total Transactions', subTitle: 'Generate All Records Excel', count: 11191, icon: 'accounts_icon.svg' },
    { title: 'Matched', subTitle: 'Generate Match Transactions Excel', count: 10342, icon: 'accounts_icon.svg' },
    { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: 621, icon: 'accounts_icon.svg' },
    { title: 'Manual Matches', subTitle: 'Generate Manual Match Records Excel', count: 228, icon: 'accounts_icon.svg' }
  ];

  columnLabelMap: { [key: string]: string } = {
    rrn: 'RRN',
    tranAmount: 'Amount',
    details: 'Details',
    receiptNo: 'Receipt No',
    status: 'Status',
    action: 'Action',
    select: 'Select',
    valueDate: 'Value Date',
    tranParticular: 'Transaction Particular',
    exceptionReason: 'Exception Reason',
    ageInDays: 'Aging',
    initiationTime: 'Initiation Time',
    completionTime: 'Completion Time',
  };

  // Column type configurations
  columnTypes: { [key: string]: string } = {
    valueDate: 'date',
    tranAmount: 'amount',
    status: 'badge',
    select: 'checkbox'
  };

  private readonly moduleCards: Record<string, () => Card[]> = {
    default: () => [
      { title: 'Total Transactions', subTitle: 'Generate All Records Excel', count: 0, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Excel', count: 0, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: 0, icon: 'accounts_icon.svg' },
      { title: 'Manual Matches', subTitle: 'Generate Manual Match Records Excel', count: 0, icon: 'accounts_icon.svg' }
    ],

    B2C_IMT: () => [
      { title: 'Total Transactions', subTitle: 'Generate All Records Excel', count: this.allRecords, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
      { title: 'Pending', subTitle: 'Generate Pending Records Excel', count: this.pendingRecords, icon: 'accounts_icon.svg' },
      { title: 'Debit', subTitle: 'Generate Debit Records Excel', count: this.debitRecords, icon: 'accounts_icon.svg' },
      { title: 'Reversal', subTitle: 'Generate Reversal Records Excel', count: this.reversalRecords, icon: 'accounts_icon.svg' }
    ]
  };

  private readonly moduleTabs: Record<string, string[]> = {
    default: [
      'All Records',
      'Exceptions',
      'Matches',
      'Reversal',
      'Pending Transactions',
      'Verified Transactions',
    ],

    Airtime: [
      'Records',
      'Matches',
      'Exceptions',
      'Verified Transactions',
      'Reversal',
      'Spillovers'
    ],

    B2W: [
      'Records',
      'Matches',
      'Exceptions',
      'Verified Transactions',
      'Charges',
      'Reversal',
      'Debit',
      'Paid In',
      'Spillovers'
    ],

    B2C_IMT: [
      'All Records', 'Matches', 'Exceptions', 'Verified Transactions', 'Charges', 'Reversal', 'Debit', 'Paid In', 'Spillovers'
    ]
  };

  // Pagination properties
  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  currentTabData: any[] = [];

  constructor(
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private reconService: ReconService,
    private _datePipe: DatePipe,
  ) {
    super();
  }

  ngOnInit(): void {
    this.getModules();
    this.setDefaultCards();
    this.setTabs('default');
    this.updateColumns();
    
    // Subscribe to data changes
    this.all.subscribe(data => {
      if (this.activeTab === 'All Records') {
        this.currentTabData = data;
        this.updateTableData();
      }
    });
    
    this.matched.subscribe(data => {
      if (this.activeTab === 'Matches') {
        this.currentTabData = data;
        this.updateTableData();
      }
    });
    
    this.mismatch.subscribe(data => {
      if (this.activeTab === 'Exceptions') {
        this.currentTabData = data;
        this.updateTableData();
      }
    });
  }

  onTabChange(tab: string): void {
    this.activeTab = tab;
    this.currentPage = 0;
    this.updateColumns();
    this.loadTabData();
  }

  private loadTabData(): void {
    switch (this.activeTab) {
      case 'All Records':
        this.getAllTrans(this.currentPage, this.pageSize);
        break;
      case 'Matches':
        this.getAllMatched(this.currentPage, this.pageSize);
        break;
      case 'Exceptions':
        this.getAllMisMatched(this.currentPage, this.pageSize);
        break;
      case 'Verified Transactions':
        // Load manual records
        break;
      default:
        this.tableData = [];
    }
  }

  private updateCards(): void {
    const moduleName = this.getSelectedModuleName();
    const cardFactory = this.moduleCards[moduleName] || this.moduleCards.default;
    this.cardList = cardFactory();
  }

  updateColumns(): void {
    const fields = this.tabColumns[this.activeTab] || [];
    
    this.displayedColumns = fields.map(field => ({
      field,
      label: this.columnLabelMap[field] || field,
      type: this.columnTypes[field] || 'text'
    }));
  }

  private updateTableData(): void {
    this.tableData = this.currentTabData || [];
  }

  onReconTypeChange(value: string): void {
    this.selectedReconType = value;
  }

  initReconDate() {
    this.isLoading = true;

    const rawDate = this.dateForm.get('processingDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    if (!rawDate || !moduleTypeId) {
      this.isLoading = false;
      this.snackbar.alertError('Please select module type and processing date');
      return;
    }

    this.dateString = this._datePipe.transform(rawDate, 'yyyy-MM-dd');

    const body = {
      processingDate: this.dateString,
      moduleTypeId: moduleTypeId
    };

    console.log('Initiating reconciliation with body:', body);

    this.reconService.initReconDate(body).subscribe({
      next: (response) => {
        this.isLoading = false;

        if (response.statusCode !== 200) {
          throw new UserError(response.message);
        } else {
          this.snackbar.showNotification(response.message, 'snackbar-success');
          this.getTransactionAnalytics();
          this.getAllTrans(0, 10);
          this.getAllMatched(0, 10);
          this.getAllMisMatched(0, 10);
        }
      },
      error: (error) => {
        this.isLoading = false;
        this.snackbar.alertError(error);
      }
    });
  }

  getTransactionAnalytics() {
    this.isLoading = true;
    this.isDataFetched = false;

    const rawDate = this.dateForm.get('processingDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    if (!rawDate || !moduleTypeId) {
      this.isLoading = false;
      this.snackbar.alertError('Please select module type and processing date');
      return;
    }

    this.dateString = this._datePipe.transform(rawDate, 'yyyy-MM-dd');

    const params = new HttpParams()
      .set('date', this.dateString ?? '')
      .set('moduleId', moduleTypeId ?? '');

    this.reconService
      .getTransactionAnalytics(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          console.log('analytics response', res);

          if (
            res?.message === 'Analytics summary retrieved successfully' &&
            res?.entity?.length
          ) {
            const analytics = res.entity[0];
            const statusBreakdown = analytics.statusBreakdown ?? {};

            this.isDataFetched = true;

            this.allRecords = Number(analytics.totalCount ?? 0);
            this.matchedRecords = Number(statusBreakdown.Match?.count ?? 0);
            this.mismatchRecords = Number(statusBreakdown.Exception?.count ?? 0);
            this.pendingRecords = Number(statusBreakdown.Pending?.count ?? 0);

            // Update cards with actual counts
            this.updateCards();
            
            // Load initial data for active tab
            this.loadTabData();
          } else {
            this.resetAnalytics();
          }
        },
        error: (err) => {
          this.isLoading = false;
          console.error('No data', err);
          this.resetAnalytics();
        }
      });
  }

  /** Utility reset method */
  private resetAnalytics() {
    this.isDataFetched = false;
    this.allRecords = 0;
    this.mismatchRecords = 0;
    this.pendingRecords = 0;
    this.debitRecords = 0;
    this.matchedRecords = 0;
    this.chargeRecords = 0;
    this.reversalRecords = 0;
    this.spillOverRecords = 0;
    this.updateCards();
  }

  getAllTrans(page: number, size: number) {
    const rawDate = this.dateForm.get('processingDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    if (!rawDate || !moduleTypeId) {
      return;
    }

    this.dateString = this._datePipe.transform(rawDate, 'yyyy-MM-dd');
    const params = new HttpParams()
      .set("date", this.dateString)
      .set("moduleId", moduleTypeId)
      .set("status", "*")
      .set("page", page.toString())
      .set("size", size.toString())
      
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const rows = res?.entity?.content ?? [];
          this.all.next(rows);
          this.totalElements = res?.entity?.totalElements ?? 0;
          
          if (this.activeTab === 'All Records') {
            this.currentTabData = rows;
            this.updateTableData();
          }
        },
        error: (err) => {
          console.log("fetch all failed", err);
          this.snackbar.alertError('Failed to load transactions');
        },
      });
  }

  getAllMatched(page: number, size: number) {
    const rawDate = this.dateForm.get('processingDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    if (!rawDate || !moduleTypeId) {
      return;
    }

    this.dateString = this._datePipe.transform(rawDate, 'yyyy-MM-dd');
    const params = new HttpParams()
      .set("date", this.dateString)
      .set("moduleId", moduleTypeId)
      .set("status", "Match")
      .set("page", page.toString())
      .set("size", size.toString())
      
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const rows = res?.entity?.content ?? [];
          this.matched.next(rows);
          
          if (this.activeTab === 'Matches') {
            this.currentTabData = rows;
            this.updateTableData();
          }
        },
        error: (err) => {
          console.log("error loading matched", err);
          this.snackbar.alertError('Failed to load matched transactions');
        },
      });
  }

  getAllMisMatched(page: number, size: number) {
    const rawDate = this.dateForm.get('processingDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    if (!rawDate || !moduleTypeId) {
      return;
    }

    this.dateString = this._datePipe.transform(rawDate, 'yyyy-MM-dd');
    const params = new HttpParams()
      .set("date", this.dateString)
      .set("moduleId", moduleTypeId)
      .set("status", "Exception")
      .set("page", page.toString())
      .set("size", size.toString())
      
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const rows = res?.entity?.content ?? [];
          this.mismatch.next(rows);
          
          if (this.activeTab === 'Exceptions') {
            this.currentTabData = rows;
            this.updateTableData();
          }
        },
        error: (err) => {
          console.log("error loading mismatched", err);
          this.snackbar.alertError('Failed to load exception transactions');
        },
      });
  }

  // Handle pagination from table component
  onPageChange(event: { pageIndex: number, pageSize: number }): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    
    switch (this.activeTab) {
      case 'All Records':
        this.getAllTrans(this.currentPage, this.pageSize);
        break;
      case 'Matches':
        this.getAllMatched(this.currentPage, this.pageSize);
        break;
      case 'Exceptions':
        this.getAllMisMatched(this.currentPage, this.pageSize);
        break;
      // Add other cases as needed
    }
  }

  generateExcelReport(card: Card): void {
    console.log("Generating report for card:", this.dateString);
    const requiredParams = JSON.stringify(this.dateString);
    this.dialog.open(B2cExcelComponent, {
      width: '650px',
      disableClose: true,
      data: {
        title: card.subTitle,
        date: requiredParams,
        moduleTypeId: this.dateForm.get('moduleTypeId')?.value
      }
    });
  }

  viewRecords(row: any) {
    // Create the columns array from the displayedColumns
    const columns = this.displayedColumns
      .map(col => col.field)
      .filter(field => field !== 'action' && field !== 'select');
    
    const dialogRef = this.dialog.open(B2cImtViewRecordsComponent, {
      width: '60%',
      autoFocus: false,
      disableClose: false,
      data: {
        rowData: row,
        columns: columns
      }
    });
  }

  setDefaultCards(): void {
    this.cardList = this.moduleCards['default']();
  }

  setTabs(moduleType: string): void {
    this.tabs = this.moduleTabs[moduleType] || this.moduleTabs.default;
    this.activeTab = this.tabs[0];
    this.updateColumns();
  }

  onModuleTypeChange(moduleTypeId: number): void {
    this.dateForm.get('moduleTypeId')?.setValue(+moduleTypeId);

    // Update tabs based on selected module
    this.setTabs(this.getSelectedModuleName());

    // Update cards
    this.updateCards();
    
    // Reset pagination
    this.currentPage = 0;
  }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;
    const module = this.moduleTypes.find(m => m.id === selectedId);
    return module ? module.name : '';
  }

  getPageTitle(): string {
    const moduleName = this.getSelectedModuleName();
    return moduleName ? `${moduleName} Reconciliation` : 'Reconciliation Dashboard';
  }

  getTableSubtitle(): string {
    return `${this.activeTab} - ${this.dateString || 'Select Date'}`;
  }

  getTabIcon(tab: string): string {
    const iconMap: { [key: string]: string } = {
      'All Records': 'records.svg',
      'Exceptions': 'exceptions.svg',
      'Matches': 'matched.svg',
      'Reversal': 'reversals.svg',
      'Charges': 'transactions.svg',
      'Debit': 'transactions.svg',
      'Paid In': 'transactions.svg',
      'Manual': 'transaction.svg',
      'Spillovers': 'transactions.svg',
      'Pending Transactions': 'transaction.svg',
      'Verified Transactions': 'transaction.svg'
    };
    return iconMap[tab] || 'records.svg';
  }

  /** Fetch modules */
  getModules(): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || []);
          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load module types');
          this.isLoading = false;
        }
      });
  }
}