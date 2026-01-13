import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { BehaviorSubject, Subject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { B2cService } from 'src/app/admin/dashboard/b2c-imt/services/b2c-imt.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconService } from '../services/recon.service';
import { B2cExcelComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-excel/b2c-excel.component';
import { MatDialog } from '@angular/material/dialog';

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
      // onClick: (row: any) => this.viewsubsidiary(row),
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

  // Tabs
  activeTab: string = 'Records';
  tabs: string[] = [];
  tableData: any[] = [];

  // Table data
  displayedColumns: { label: string; field: string }[] = [];

  tabColumns: { [key: string]: string[] } = {
    'Records': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Exceptions': ['select', 'rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'aging', 'action'],
    'Matches': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Charges': ['details', 'receiptNo', 'amount', 'initiationTime', 'completionTime', 'exceptionReason', 'action'],
    'Reversal': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Debit': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Paid In': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action'],    
    'Spillovers': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action'],
    'Verified Transactions': ['rrn', 'amount', 'valueDate', 'transParticular', 'status', 'tranId', 'exceptionReason', 'action']
  };

  cardList: Card[] = [
    { title: 'Total Transactions', subTitle: 'Generate All Records Excel', count: 11191, icon: 'accounts_icon.svg' },
    { title: 'Matched', subTitle: 'Generate Match Transactions Excel', count: 10342, icon: 'accounts_icon.svg' },
    { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: 621, icon: 'accounts_icon.svg' },
    { title: 'Manual Matches', subTitle: 'Generate Manual Match Records Excel', count: 228, icon: 'accounts_icon.svg' }
  ];

  columnLabelMap: { [key: string]: string } = {
    rrn: 'RRN',
    amount: 'Amount',
    details: 'Details',
    receiptNo: 'Receipt No',
    status: 'Status',
    action: 'Action',
    select: 'Select',
    tranId: 'Tran ID',
    valueDate: 'Value Date',
    transParticular: 'Transaction Particular',
    exceptionReason: 'Exception Reason',
    aging: 'Aging',
    initiationTime: 'Initiation Time',
    completionTime: 'Completion Time',
  };

  private readonly moduleCards: Record<string, Card[]> = {
    'default': [
      { title: 'Total Transactions', subTitle: 'Generate All Records Excel', count: 11191, icon: 'accounts_icon.svg'},
      { title: 'Matched', subTitle: 'Generate Match Transactions Excel', count: 10342, icon: 'accounts_icon.svg'},
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: 621, icon: 'accounts_icon.svg' },
      { title: 'Manual Matches', subTitle: 'Generate Manual Match Records Excel', count: 228, icon: 'accounts_icon.svg' }
    ],
    'B2C_IMT': [
      { title: 'Total Transactions', subTitle: 'Generate All Records Excel', count: this.allRecords, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
      { title: 'Web Charges', subTitle: 'Generate Charges Records Excel', count: this.chargeRecords, icon: 'accounts_icon.svg' },
      { title: 'Finacle Charges', subTitle: 'Generate Finacle Charges Records Excel', count: this.finChargesRecords, icon: 'accounts_icon.svg' },
      { title: 'Debit', subTitle: 'Generate Debit Records Excel', count: this.debitRecords, icon: 'accounts_icon.svg' },
      { title: 'Auto Reversal', subTitle: 'Generate Reversals Records Excel', count: this.reversalRecords, icon: 'accounts_icon.svg' },
      { title: 'Paid In', subTitle: 'Generate PaidIn Records Excel', count: this.paidInRecords, icon: 'accounts_icon.svg' }
    ]
  };

  private readonly moduleTabs: Record<string, string[]> = {
    default: [
      'Records',
      'Exceptions',
      'Matches',
      'Reversal',
      'Pending Transactions',
      'Verified Transactions',
    ],

    B2C_IMT: [
      'Records', 'Matches', 'Exceptions', 'Verified Transactions', 'Charges', 'Reversal', 'Debit', 'Paid In', 'Spillovers'
    ]
  };
status: any;
data: any;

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
    this.updateColumns();
    this.setTabs('default');
  }

  onTabChange(tab: string): void {
    this.activeTab = tab;
    this.updateColumns();
    this.updateTableData();
  }

  updateColumns(): void {
    const fields = this.tabColumns[this.activeTab] || [];

    this.displayedColumns = fields.map(field => ({
      field,
      label: this.columnLabelMap[field] || field,
      type: field === 'select' ? 'checkbox' : 'text'
    }));
  }

  private updateTableData(): void {
    switch (this.activeTab) {
      case 'Records':
        this.tableData = this.all.value || [];
        break;

      case 'Matches':
        this.tableData = this.matched.value || [];
        break;

      case 'Exceptions':
        this.tableData = this.mismatch.value || [];
        break;

      case 'Verified Transactions':
        this.tableData = this.manual.value || [];
        break;

      case 'Charges':
        this.tableData = this.charges.value || [];
        break;

      case 'Reversal':
        this.tableData = this.reversal.value || [];
        break;

      case 'Paid In':
        this.tableData = this.paidin.value || [];
        break;

      case 'Spillovers':
        this.tableData = this.spillovers.value || [];
        break;

      case 'Debit':
        this.tableData = this.debit.value || [];
        break;

      default:
        this.tableData = [];
    }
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
        }
      },
      error: (error) => {
        this.isLoading = false;
        this.snackbar.alertError(error);
      }
    });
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

  generateExcelReport(card: Card): void {
    this.dialog.open(B2cExcelComponent, {
      width: '650px',
      disableClose: true,
      data: {
        title: card.subTitle,
        date: this.dateString,
        moduleTypeId: this.dateForm.get('moduleTypeId')?.value
      }
    });
  }

  setDefaultCards(): void {
    this.cardList = this.moduleCards['default'];
  }

  setTabs(moduleType: string): void {
    this.tabs = this.moduleTabs[moduleType] || this.moduleTabs.default;
    this.activeTab = this.tabs[0]; // always reset to first tab
    this.updateColumns();
  }

  onModuleTypeChange(moduleTypeId: number): void {
    this.dateForm.get('moduleTypeId')?.setValue(+moduleTypeId);

    const moduleName = this.getSelectedModuleName();

    // Cards
    this.cardList = this.moduleCards[moduleName] || this.moduleCards['default'];

    // Tabs
    this.setTabs(moduleName);
  }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;

    const module = this.moduleTypes.find(m => m.id === selectedId);

    return module ? module.name : '';
  }

  getPageTitle(): string {
    const moduleName = this.getSelectedModuleName();
    return moduleName ? `${moduleName} Recon` : 'Reconciliation';
  }

  getTableSubtitle(): string {
    return this.activeTab || '';
  }

  getTabIcon(tab: string): string {
    const iconMap: { [key: string]: string } = {
      'Records': 'records.svg',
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
}