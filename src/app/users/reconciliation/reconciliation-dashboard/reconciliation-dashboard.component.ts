import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { BehaviorSubject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconService } from '../services/recon.service';
import { B2cExcelComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-excel/b2c-excel.component';
import { MatDialog } from '@angular/material/dialog';
import { B2cImtViewRecordsComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-imt-view-records/b2c-imt-view-records.component';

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
  pending: BehaviorSubject<any> = new BehaviorSubject([]);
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

  tabTotals: Record<string, number> = {
    'All Records': 0,
    'Matches': 0,
    'Exceptions': 0,
    'Pending Transactions': 0,
    'Auto Reversal': 0
  };

  selectedProcessingDate!: string;
  selectedModuleTypeId!: number;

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
  moduleTypes: { id: number; name: string }[] = [];
  selectedModuleId!: number; 
  selectedDate: string = '';
  selectedModuleType = '';
  currentSelectedDate!: string;

  // Tabs
  activeTab: string = 'All Records';
  tabs: string[] = [];
  tableData: any[] = [];

  // Table data
  displayedColumns: { label: string; field: string; type?: string }[] = [];

  tabColumns: { [key: string]: string[] } = {
    'All Records': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Exceptions': ['select', 'rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'ageInDays', 'action'],
    'Pending Transactions': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'ageInDays', 'action'],
    'Matches': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Charges': ['details', 'receiptNo', 'tranAmount', 'initiationTime', 'completionTime', 'exceptionReason', 'action'],
    'Auto Reversal': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Debit': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Paid In': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],    
    'Spillovers': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Verified Transactions': ['rrn', 'tranAmount', 'valueDate', 'tranParticular', 'status', 'tranId', 'exceptionReason', 'action']
  };

  cardList: Card[] = [
    { title: 'Total Transactions', subTitle: 'Generate All Transactions Records Excel', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Manual Matches', subTitle: 'Generate Manual Match Transactions Records Excel', count: 0, icon: 'accounts_icon.svg' }
  ];

  columnLabelMap: { [key: string]: string } = {
    rrn: 'RRN',
    tranAmount: 'Amount',
    details: 'Details',
    receiptNo: 'Receipt No',
    status: 'Status',
    action: 'Action',
    select: 'Select',
    tranId: 'Tran ID',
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
      { title: 'Total Transactions', subTitle: 'Generate All Transactions Records Excel', count: 0, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: 0, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: 0, icon: 'accounts_icon.svg' },
      { title: 'Manual Matches', subTitle: 'Generate Manual Match Transactions Records Excel', count: 0, icon: 'accounts_icon.svg' }
    ],

    B2C_IMT: () => [
      { title: 'Total Transactions', subTitle: 'Generate All Transactions Records Excel', count: this.allRecords, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
      { title: 'Pending', subTitle: 'Generate Pending Transactions Records Excel', count: this.pendingRecords, icon: 'accounts_icon.svg' },
      { title: 'Auto Reversal', subTitle: 'Generate Auto Reversal Transactions Records Excel', count: this.reversalRecords, icon: 'accounts_icon.svg' },
      { title: 'Charges', subTitle: 'Generate Charges Transactions Records Excel', count: this.chargeRecords, icon: 'accounts_icon.svg' },
      { title: 'Debit', subTitle: 'Generate Debit Transactions Records Excel', count: this.debitRecords, icon: 'accounts_icon.svg' },
      { title: 'Paid In', subTitle: 'Generate PaidIn Transactions Records Excel', count: this.paidInRecords, icon: 'accounts_icon.svg' },
      { title: 'Spillovers', subTitle: 'Generate Spillover Transactions Records Excel', count: this.spillOverRecords, icon: 'accounts_icon.svg' }
    ],
    C2B: () => [
      { title: 'Total Transactions', subTitle: 'Generate All Transactions Records Excel', count: this.allRecords, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
      { title: 'Pending', subTitle: 'Generate Pending Transactions Records Excel', count: this.pendingRecords, icon: 'accounts_icon.svg' },
      { title: 'Auto Reversal', subTitle: 'Generate Auto Reversal Transactions Records Excel', count: this.reversalRecords, icon: 'accounts_icon.svg' }
    ]
  };

  private readonly moduleTabs: Record<string, string[]> = {
    default: [
      'All Records',
      'Exceptions',
      'Matches',
      'Auto Reversal',
      'Pending Transactions',
      'Verified Transactions',
    ],

    B2C_IMT: [
      'All Records', 'Matches', 'Exceptions', 'Pending Transactions', 'Verified Transactions', 'Charges', 'Auto Reversal', 'Debit', 'Paid In', 'Spillovers'
    ],

    C2B: [
      'All Records', 'Matches', 'Exceptions', 'Pending Transactions', 'Verified Transactions', 'Auto Reversal'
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
    // this.setDefaultCards();
    this.setTabs('default');
    this.updateColumns();
  }

  public initiatedContexts = new Set<string>();

  public getContextKey(date: string, moduleId: number): string {
    return `${date}__${moduleId}`;
  }

  onTabChange(tab: string): void {
    this.activeTab = tab;
    this.currentPage = 0;
    this.updateColumns();

    // ✅ Just switch data, don't refetch
    switch (tab) {
      case 'All Records':
        this.tableData = this.all.value;
        break;
      case 'Matches':
        this.tableData = this.matched.value;
        break;
      case 'Exceptions':
        this.tableData = this.mismatch.value;
        break;
      case 'Pending Transactions':
        this.tableData = this.pending.value;
        break;
      case 'Auto Reversal':
        this.tableData = this.reversal.value;
        break;
      default:
        this.tableData = [];
    }
  }

  public runPostReconLoad(): void {
    this.getTransactionAnalytics();

    // Load ALL tabs data once
    this.fetchAllTabData();
  }

  public updateCards(): void {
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

  initReconDate(): void {
    this.isLoading = true;

    const rawDate = this.dateForm.get('processingDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    console.log('Initiating recon for date:', rawDate, 'and moduleTypeId:', moduleTypeId);

    if (!rawDate || !moduleTypeId) {
      this.isLoading = false;
      this.snackbar.alertError('Please select module type and processing date');
      return;
    }

    // ✅ Persist values ONCE
    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    this.currentSelectedDate = this.selectedProcessingDate;
    this.selectedModuleTypeId = Number(moduleTypeId);

    const body = {
      processingDate: this.selectedProcessingDate,
      moduleTypeId: this.selectedModuleTypeId
    };

    console.log('Reconciliation initiation body:', body);

    this.reconService.initReconDate(body).subscribe({
      next: (response) => {
        // ✅ Any 2xx response lands here
        this.isLoading = false;

        const key = this.getContextKey(
          this.selectedProcessingDate,
          this.selectedModuleTypeId
        );

        // ✅ Mark this date+module as initiated
        this.initiatedContexts.add(key);

        console.log('Recon initiation response:', response);

        this.snackbar.showNotification(
          response?.message || 'Reconciliation initiated successfully',
          'snackbar-success'
        );

        // ✅ Always load analytics AFTER recon initiation
        this.runPostReconLoad();
      },

      error: (err) => {
        this.isLoading = false;

        console.error('Recon initiation error:', err);

        /**
         * 🚨 Backend may return 400 / 409 even when recon starts.
         * Treat those as success IF message indicates initiation.
         */
        const message = err?.error?.message || err?.message;

        if (
          [400, 409].includes(err.status) &&
          message?.toLowerCase().includes('recon')
        ) {
          this.snackbar.showNotification(message, 'snackbar-success');
          const key = this.getContextKey(
            this.selectedProcessingDate,
            this.selectedModuleTypeId
          );

          this.initiatedContexts.add(key);

          this.runPostReconLoad();
          return;
        }

        // ❌ Genuine failure
        this.snackbar.alertError(message || 'Failed to initiate reconciliation');
      }
    });
  }

  getTransactionAnalytics() {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) return;

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId);

    this.reconService.getTransactionAnalytics(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const analytics = res?.entity?.[0];
          if (!analytics) {
            this.resetAnalytics();
            return;
          }

          const breakdown = analytics.statusBreakdown || {};

          this.allRecords = analytics.totalCount ?? 0;
          this.matchedRecords = breakdown.Match?.count ?? 0;
          this.mismatchRecords = breakdown.Exception?.count ?? 0;
          this.pendingRecords = breakdown.Pending?.count ?? 0;
          this.reversalRecords = breakdown.Reversal?.count ?? 0;

          console.log('Analytics applied:', {
            all: this.allRecords,
            matched: this.matchedRecords,
            exceptions: this.mismatchRecords
          });

          // ✅ CRITICAL: refresh cards AFTER values set
          this.updateCards();
        },
        error: () => this.resetAnalytics()
      });
  }

  /** Utility reset method */
  public resetAnalytics() {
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

  public fetchAllTabData(): void {
    this.getAllTrans(0, this.pageSize);
    this.getAllMatched(0, this.pageSize);
    this.getAllMisMatched(0, this.pageSize);
    this.getAllPending(0, this.pageSize);
    this.getAllAutoreversal(0, this.pageSize);
  }

  getAllTrans(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', '*')
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("All transactions response:", res);
          const rows = res?.entity?.content ?? [];
          this.all.next(rows);
          this.tabTotals['All Records'] = res?.entity?.totalElements ?? 0;
          this.allRecords = res?.entity?.totalElements ?? 0;
          this.totalElements = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'All Records') {
            this.tableData = rows;
          }
        }
      });
  }

  getAllMatched(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', 'Match')
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Matched response:", res);
          const rows = res?.entity?.content ?? [];
          this.matched.next(rows);
          this.totalElements = res?.entity?.totalElements ?? 0;
          this.tabTotals['Matches'] = res?.entity?.totalElements ?? 0;
          this.matchedRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Matches') {
            this.tableData = rows;
          }
        },
        error: (err) => {
          console.log("error loading matched", err);
          this.snackbar.alertError('Failed to load matched transactions');
        },
      });
  }

  getAllMisMatched(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', 'Exception')
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Mismatched response:", res);
          const rows = res?.entity?.content ?? [];
          this.mismatch.next(rows);
          this.totalElements = res?.entity?.totalElements ?? 0;
          this.tabTotals['Exceptions'] = res?.entity?.totalElements ?? 0;
          this.mismatchRecords = res?.entity?.totalElements ?? 0;
          
          if (this.activeTab === 'Exceptions') {
            this.tableData = rows;
          }
        },
        error: (err) => {
          console.log("error loading mismatched", err);
          this.snackbar.alertError('Failed to load exception transactions');
        },
      });
  }

  getAllPending(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', 'Pending')
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Pending response:", res);
          const rows = res?.entity?.content ?? [];
          this.pending.next(rows);
          this.totalElements = res?.entity?.totalElements ?? 0;
          this.tabTotals['Pending Transactions'] = res?.entity?.totalElements ?? 0;
          this.pendingRecords = res?.entity?.totalElements ?? 0;
          
          if (this.activeTab === 'Pending Transactions') {
            this.tableData = rows;
          }
        },
        error: (err) => {
          console.log("error loading mismatched", err);
          this.snackbar.alertError('Failed to load exception transactions');
        },
      });
  }

  getAllAutoreversal(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', 'AUTOREVERSAL')
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Auto Reversal response:", res);
          const rows = res?.entity?.content ?? [];
          this.reversal.next(rows);
          this.totalElements = res?.entity?.totalElements ?? 0;
          this.tabTotals['Auto Reversal'] = res?.entity?.totalElements ?? 0;
          this.reversalRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Auto Reversal') {
            this.tableData = rows;
          }
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.snackbar.alertError('Failed to load auto reversal transactions');
        },
      });
  }

  // Handle pagination from table component
  onPageChange(event: { pageIndex: number, pageSize: number }): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.fetchAllTabData();
  }

  generateExcelReport(card: Card): void {
    console.log("Generating report for card:", this.selectedProcessingDate);
    const requiredParams = JSON.stringify(this.selectedProcessingDate);
    this.dialog.open(B2cExcelComponent, {
      width: '650px',
      disableClose: true,
      data: {
        title: card.subTitle,
        date: requiredParams,
        moduleTypeId: this.selectedModuleTypeId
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

  public resetUIForNewSelection(): void {
    // Clear table data
    this.all.next([]);
    this.matched.next([]);
    this.mismatch.next([]);
    this.pending.next([]);
    this.reversal.next([]);

    this.tableData = [];
    this.totalElements = 0;

    // Reset analytics/cards
    this.resetAnalytics();
  }

  onDateChange(event: any): void {
    const rawDate = event.target?.value || event.value;
    this.currentSelectedDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;

    // Always reset UI when date changes
    this.resetUIForNewSelection();

    if (!this.currentSelectedDate || !this.selectedModuleTypeId) {
      return;
    }

    const key = this.getContextKey(
      this.currentSelectedDate,
      this.selectedModuleTypeId
    );

    // 🔥 If this date+module was already initiated → load it
    if (this.initiatedContexts.has(key)) {
      this.selectedProcessingDate = this.currentSelectedDate;
      this.runPostReconLoad();
    }
  }

  onModuleTypeChange(moduleTypeId: number): void {
    this.selectedModuleTypeId = +moduleTypeId;
    this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);

    this.setTabs(this.getSelectedModuleName());
    this.resetUIForNewSelection();

    if (!this.currentSelectedDate) {
      return;
    }

    const key = this.getContextKey(
      this.currentSelectedDate,
      this.selectedModuleTypeId
    );

    if (this.initiatedContexts.has(key)) {
      this.selectedProcessingDate = this.currentSelectedDate;
      this.runPostReconLoad();
    }
  }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;
    const module = this.moduleTypes.find(m => m.id === selectedId);
    
    if (!module) return '';

    // 🔥 Normalize backend name → frontend key
    return module.name.replace(/\s+/g, '_').toUpperCase();
  }

  getPageTitle(): string {
    const moduleName = this.getSelectedModuleName();
    return moduleName ? `${moduleName} Reconciliation` : 'Reconciliation Dashboard';
  }

  getTableSubtitle(): string {
    return `${this.activeTab} (${this.tabTotals[this.activeTab] || 0})`;
  }

  getTabIcon(tab: string): string {
    const iconMap: { [key: string]: string } = {
      'All Records': 'records.svg',
      'Exceptions': 'exceptions.svg',
      'Matches': 'matched.svg',
      'Auto Reversal': 'reversals.svg',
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
          this.moduleTypes = (res.result?.data || []).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));

          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load module types');
          this.isLoading = false;
        }
      });
  }
}