import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { BehaviorSubject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { B2cExcelComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-excel/b2c-excel.component';
import { MatDialog } from '@angular/material/dialog';
import { B2cImtViewRecordsComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-imt-view-records/b2c-imt-view-records.component';
import { ServiceService } from '../../services/service.service';

interface Card {
  title: string;
  subTitle: string;
  count: number;
  icon: string;
  statusKey?: string;
}

export enum ReconType {
  MOBILE = 'Mobile',
  NOSTROS = 'Nostros',
  CARDS = 'Cards',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'Controlled'
}

interface ReconStatus {
  name: string;
  key: string;
}

interface DynamicCard extends Card {
  statusKey?: string;
}

@Component({
  selector: 'app-reconciliation-dashboard',
  standalone: false,
  templateUrl: './reconciliation-dashboard.component.html',
  styleUrl: './reconciliation-dashboard.component.scss'
})
export class ReconciliationDashboardComponent extends BaseComponent implements OnInit {
  dateForm: FormGroup = new FormGroup({
    moduleTypeId: new FormControl("", Validators.required),
    reconDate: new FormControl("", Validators.required),
    reconType: new FormControl("Mobile") // Add reconType with default value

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
  dateString: string;

  statuses: ReconStatus[] = [];
  dynamicStatusCards: DynamicCard[] = [];
  latestStatusBreakdown: any = {};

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
    'Pending': 0,
    'Manual': 0,
    'Auto Reversal': 0,
    'Charges': 0,
    'Spillovers': 0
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
  selectedStatus: string;
  parentContainers: DynamicCard[][] = [[], [], []];

  activeTab: string = 'All Records';
  tabs: string[] = [];
  tableData: any[] = [];

  displayedColumns: { label: string; field: string; type?: string }[] = [];
  maxDate = new Date().toISOString().split("T")[0];

  tabColumns: { [key: string]: string[] } = {
    'All Records': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Exceptions': ['select', 'rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId', 'ageInDays'],
    'Pending': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId', 'ageInDays'],
    'Matches': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Charges': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Auto Reversal': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Debit': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Paid In': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Spillovers': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'],
    'Manual': ['rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId']
  };

  cardList: Card[] = [];

  columnLabelMap: { [key: string]: string } = {
    rrn: 'RRN',
    tranAmount: 'Amount',
    details: 'Details',
    receiptNo: 'Receipt No',
    status: 'Status',
    action: 'Action',
    select: 'Select',
    tranId: 'Tran ID',
    reconDate: 'Recon Date',
    tranParticular: 'Transaction Particular',
    exceptionReason: 'Exception Reason',
    ageInDays: 'Aging',
    initiationTime: 'Initiation Time',
    completionTime: 'Completion Time',
  };

  columnTypes: { [key: string]: string } = {
    reconDate: 'date',
    tranAmount: 'amount',
    status: 'badge',
    select: 'checkbox'
  };

  private readonly moduleCards: Record<string, () => Card[]> = {
    default: () => [
      { title: 'Total Transactions', subTitle: 'Generate All Transactions Records Excel', count: this.allRecords, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
      { title: 'Manual Matches', subTitle: 'Generate Manual Match Transactions Records Excel', count: this.manualRecords, icon: 'accounts_icon.svg' }
    ],
  };

  private readonly moduleTabs: Record<string, string[]> = {
    default: [
      'All Records',
      'Matches',
      'Exceptions',
      'Pending',
      'Manual',
      'Auto Reversal',
      'Spillovers'
    ],

    B2C_IMT: [
      'All Records', 'Matches', 'Exceptions', 'Pending', 'Manual', 'Charges', 'Auto Reversal', 'Debit', 'Paid In', 'Spillovers'
    ],
  };

  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  currentTabData: any[] = [];
  checkedExists: boolean = false;
  checkExistsDate: string;



   // Define variables to hold data
  reconType: string | undefined;
  moduleName: string | undefined;
  reconDate: string | undefined;

  constructor(
    private configService: ConfigshandlerService,
    private router: Router,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private reconService: ServiceService,
    private _datePipe: DatePipe,
  ) {
    super();
  }

 ngOnInit(): void {
  this.getModules();
    this.setDefaultCards();
    // this.distributeCards();
    this.setTabs('default');
    this.updateColumns();
  
  const navigation = this.router.getCurrentNavigation();
  const state = navigation?.extras?.state || window.history.state;
  
  if (state?.reconDate && state?.moduleName && state?.navigationId) {
    console.log('Received navigation state:', state);
    
    // Set the values from state
    this.selectedProcessingDate = state.reconDate;
    this.currentSelectedDate = state.reconDate;

    
    // Find the moduleTypeId from the moduleName
    setTimeout(() => {
      const matchingModule = this.moduleTypes.find(
        m => m.name === state.moduleName
      );
      
      if (matchingModule) {
        this.selectedModuleTypeId = matchingModule.id;

        //patch form with proper date format
        this.dateForm.patchValue({
          reconDate:state.reconDate,
          moduleTypeId: matchingModule.id,
          reconType: state.reconType || 'Mobile'
        }, { emitEvent: false });
        
        // Load the data
        this.runPostReconLoad();
      }
    }, 500); // Small delay to ensure moduleTypes are loaded
  }
}

// ngOnInit(): void {
//   this.getModules();
//   this.setDefaultCards();
//   this.setTabs('default');
//   this.updateColumns();
  
//   // Get navigation state
//   const navigation = this.router.getCurrentNavigation();
//   const state = navigation?.extras?.state || window.history.state;
  
//   console.log('Navigation state received:', state);
  
//   // Check if we have valid state data (and it's not just the default history state)
//   if (state && state.reconDate && state.moduleName && state.navigationId) {
//     console.log('Processing navigation state with date:', state.reconDate);
    
//     // Store state values
//     this.reconType = state.reconType;
//     this.moduleName = state.moduleName;
//     this.reconDate = state.reconDate;
    
//     // Set the processing date from state
//     this.selectedProcessingDate = state.reconDate;
//     this.currentSelectedDate = state.reconDate;
    
//     // Wait for modules to load, then set values
//     this.waitForModulesAndSetState(state);
//   }
// }

// private waitForModulesAndSetState(state: any): void {
//   const maxAttempts = 50; // 5 seconds max wait
//   let attempts = 0;
  
//   const checkModules = setInterval(() => {
//     attempts++;
    
//     if (this.moduleTypes.length > 0) {
//       clearInterval(checkModules);
//       this.applyNavigationState(state);
//     } else if (attempts >= maxAttempts) {
//       clearInterval(checkModules);
//       console.error('Timeout waiting for module types to load');
//       this.snackbar.alertError('Failed to load module types');
//     }
//   }, 100);
// }

// private applyNavigationState(state: any): void {
//   console.log('Applying navigation state:', state);
//   console.log('Available module types:', this.moduleTypes);
  
//   // Find the matching module
//   const matchingModule = this.moduleTypes.find(
//     m => m.name === state.moduleName
//   );
  
//   if (!matchingModule) {
//     console.error('Module not found:', state.moduleName);
//     this.snackbar.alertError(`Module ${state.moduleName} not found`);
//     return;
//   }
  
//   console.log('Matched module:', matchingModule);
  
//   this.selectedModuleTypeId = matchingModule.id;
  
//   // Set the reconType first
//   if (state.reconType) {
//     this.selectedReconType = state.reconType;
//   }
  
//   // Set the tabs based on module name BEFORE setting form values
//   this.setTabs(this.getSelectedModuleName());
  
//   // Use setTimeout to ensure DOM is ready
//   setTimeout(() => {
//     console.log('Setting form values - Date:', state.reconDate, 'Module ID:', matchingModule.id);
    
//     // Set values directly on individual form controls with emitEvent: false
//     this.dateForm.get('reconDate')?.setValue(state.reconDate, { emitEvent: false });
//     this.dateForm.get('moduleTypeId')?.setValue(matchingModule.id, { emitEvent: false });
    
//     // Log the form values to verify
//     console.log('Form values after setting:', {
//       reconDate: this.dateForm.get('reconDate')?.value,
//       moduleTypeId: this.dateForm.get('moduleTypeId')?.value
//     });
    
//     // Mark form as touched to ensure values are displayed
//     this.dateForm.markAllAsTouched();
    
//     // Load the data after a small delay
//     setTimeout(() => {
//       console.log('Running post recon load with:', {
//         selectedProcessingDate: this.selectedProcessingDate,
//         selectedModuleTypeId: this.selectedModuleTypeId
//       });
//       this.runPostReconLoad();
//     }, 200);
//   }, 100);
// }



  private distributeCards(): void {
    // Reset
    this.parentContainers = [[], [], []];

    this.cardList.forEach((card, index) => {
      const columnIndex = index % 3; // round-robin
      this.parentContainers[columnIndex].push(card);
    });
  }

  private normalizeStatus(status: string): string {
    return status
      .replace(/S$/, '')
      .toLowerCase()
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  onTabChange(tab: string): void {
    this.activeTab = tab;
    this.currentPage = 0;
    this.updateColumns();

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
      case 'Pending':
        this.tableData = this.pending.value;
        break;
      case 'Auto Reversal':
        this.tableData = this.reversal.value;
        break;
      case 'Charges':
        this.tableData = this.charges.value;
        break;
      case 'Spillovers':
        this.tableData = this.spillovers.value;
        break;
      case 'Manual':
        this.tableData = this.manual.value;
        break;
      default:
        this.tableData = [];
    }
  }

  public runPostReconLoad(): void {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.getCheckedExists();
    this.getTransactionAnalytics();
    this.fetchAllTabData();
  }

  updateColumns(): void {
    const fields = this.tabColumns[this.activeTab] || [];

    this.displayedColumns = fields.map(field => ({
      field,
      label: this.columnLabelMap[field] || field,
      type: this.columnTypes[field] || 'text'
    }));
  }


//   //Update selectedReconType to be a getter
// get selectedReconType(): string {
//   return this.dateForm.get('reconType')?.value || 'Mobile';
// }

// // Update the setter
// set selectedReconType(value: string) {
//   this.dateForm.get('reconType')?.setValue(value);
// }

onReconTypeChange(value: string): void {
  this.dateForm.get('reconType')?.setValue(value);
}


  initReconDate(): void {
    this.isLoading = true;

    const rawDate = this.dateForm.get('reconDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;

    console.log('Initiating recon for date:', rawDate, 'and moduleTypeId:', moduleTypeId);

    if (!rawDate || !moduleTypeId) {
      this.isLoading = false;
      this.snackbar.alertError('Please select module type and processing date');
      return;
    }

    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd');
    this.currentSelectedDate = this.selectedProcessingDate;
    this.selectedModuleTypeId = Number(moduleTypeId);

    const body = {
      moduleTypeId: this.selectedModuleTypeId,
      reconDate: this.selectedProcessingDate
    };

    console.log('Reconciliation initiation body:', body);

    this.reconService.initReconDate(body).subscribe({
      next: (response) => {
        this.isLoading = false;

        console.log('Recon initiation response:', response);
        this.snackbar.showNotification(response?.message || 'Reconciliation initiated successfully', 'snackbar-success');
        this.runPostReconLoad();
      },

      error: (err) => {
        this.isLoading = false;

        console.error('Recon initiation error:', err);
        const message = err?.error?.message || err?.message;
        this.snackbar.alertError(message || 'Failed to initiate reconciliation');
      }
    });
  }

  getCheckedExists() {
    this.checkedExists = false; 

    const params = new HttpParams()
      .set('reconDate', this.selectedProcessingDate)
      .set('moduleTypeId', this.selectedModuleTypeId);
    console.log('params', params)
    this.reconService.checkExists(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log('checkExists response:', res);

          if (res && res.message && res.message.toLowerCase().includes("true")) {
            this.checkedExists = true; 
          } else {
            this.checkedExists = false; 
          }
        },
        error: (err) => {
          console.log("No data", err);
          this.checkedExists = false;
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

          this.allRecords = analytics.totalCount ?? 0;
          this.latestStatusBreakdown = analytics.statusBreakdown ?? {};
          
          const distinctStatuses = analytics.distinctStatuses || [];
          
          this.statuses = distinctStatuses.map((status: string) => {
            const normalized = this.normalizeStatus(status);
            return {
              name: normalized,
              key: normalized
            };
          });
          
          this.matchedRecords = analytics.statusBreakdown?.Match?.count || 0;
          this.mismatchRecords = analytics.statusBreakdown?.Exceptions?.count || analytics.statusBreakdown?.Exception?.count || 0;
          this.reversalRecords = analytics.statusBreakdown?.AUTOREVERSALS?.count || analytics.statusBreakdown?.AUTOREVERSAL?.count || analytics.statusBreakdown?.Autoreversal?.count || 0;
          this.manualRecords = analytics.statusBreakdown?.Manual?.count || 0;
          
          this.buildCards();
        },
        error: () => this.resetAnalytics()
      });
  }

  public resetAnalytics() {
    this.allRecords = 0;
    this.mismatchRecords = 0;
    this.pendingRecords = 0;
    this.debitRecords = 0;
    this.matchedRecords = 0;
    this.chargeRecords = 0;
    this.reversalRecords = 0;
    this.spillOverRecords = 0;

    this.latestStatusBreakdown = {};
    this.statuses = [];
  }

  public fetchAllTabData(): void {
    this.getAllTrans(0, this.pageSize);
    this.getAllMatched(0, this.pageSize);
    this.getAllMisMatched(0, this.pageSize);
    this.getAllPending(0, this.pageSize);
    this.getAllAutoreversal(0, this.pageSize);
    this.getAllSpillovers(0, this.pageSize);
    this.getAllCharges(0, this.pageSize);
    this.getAllManual(0, this.pageSize);
  }

  getStatus(page: number, size: number) {
    if (!this.selectedModuleTypeId) return;

    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', this.selectedModuleTypeId);

    this.reconService
      .fetchStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const data = res?.entity?.data || [];
          console.log("Fetched status data:", data);

          this.statuses = data.map((item: any) => {
            const normalized = this.normalizeStatus(item.statusName);
            return {
              name: normalized,
              key: normalized
            };
          });
          console.log("Fetched statuses:", this.statuses);

          this.buildCards();
        },
        error: () => {
          this.statuses = [];
          this.buildCards();
        }
      });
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

          if (this.activeTab === 'All Records') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading matched", err);
          this.isLoading = false;
        },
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
          this.tabTotals['Matches'] = res?.entity?.totalElements ?? 0;
          this.matchedRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Matches') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading matched", err);
          this.isLoading = false;
        },
      });
  }

  getAllMisMatched(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    let statusParam: string;
    switch (this.selectedStatus) {
      case 'Exception':
      case 'EXCEPTIONS':
      case 'EXCEPTION':
        statusParam = this.selectedStatus;
        break;
      default:
        statusParam = 'Exceptions';
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', statusParam)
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
          this.tabTotals['Exceptions'] = res?.entity?.totalElements ?? 0;
          this.mismatchRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Exceptions') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading mismatched", err);
          this.isLoading = false;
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
          this.tabTotals['Pending'] = res?.entity?.totalElements ?? 0;
          this.pendingRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Pending') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading mismatched", err);
          this.isLoading = false;
        },
      });
  }

  getAllAutoreversal(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    let statusParam: string;
    switch (this.selectedStatus) {
      case 'AUTOREVERSALS':
      case 'AUTOREVERSAL':
      case 'AutoReversal':
        statusParam = this.selectedStatus;
        break;
      default:
        statusParam = 'AUTOREVERSALS';
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', statusParam)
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
          this.tabTotals['Auto Reversal'] = res?.entity?.totalElements ?? 0;
          this.reversalRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Auto Reversal') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.isLoading = false;
        },
      });
  }

  getAllSpillovers(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    let statusParam: string;
    switch (this.selectedStatus) {
      case 'SPILLOVER':
      case 'SPILLOVERS':
      case 'SpillOvers':
      case 'SpillOver':
      case 'Spillover':
        statusParam = this.selectedStatus;
        break;
      default:
        statusParam = 'Spillovers';
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', statusParam)
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Spillovers response:", res);
          const rows = res?.entity?.content ?? [];
          this.spillovers.next(rows);
          this.tabTotals['Spillovers'] = res?.entity?.totalElements ?? 0;
          this.spillOverRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Spillovers') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading spillovers", err);
          this.isLoading = false;
        },
      });
  }

  getAllCharges(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    let statusParam: string;
    switch (this.selectedStatus) {
      case 'CHARGES':
      case 'Charges':
      case 'CHARGE':
        statusParam = this.selectedStatus;
        break;
      default:
        statusParam = 'Charge';
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', statusParam)
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Charge response:", res);
          const rows = res?.entity?.content ?? [];
          this.charges.next(rows);
          this.tabTotals['Charges'] = res?.entity?.totalElements ?? 0;
          this.chargeRecords = res?.entity?.totalElements ?? 0;

          if (this.activeTab === 'Charges') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading charge", err);
          this.isLoading = false;
        },
      });
  }

  getAllManual(page: number, size: number) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', 'Manual')
      .set('page', page.toString())
      .set('size', size.toString());
    console.log('Fetching all transactions with params:', params)
    this.reconService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          console.log("Manual response:", res);
          const rows = res?.entity?.content ?? [];
          this.manual.next(rows);
          this.tabTotals['Manual'] = res?.entity?.totalElements ?? 0;
          this.manualRecords = res?.entity?.totalElements ?? 0;
          if (this.activeTab === 'Manual') {
            this.tableData = rows;
            this.totalElements = res?.entity?.totalElements ?? 0;
          }
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.isLoading = false;
        },
      });
  }

  private buildCards(): void {
    if (this.latestStatusBreakdown && Object.keys(this.latestStatusBreakdown).length > 0) {
      this.buildCardsFromAnalytics();
    } else {
      this.buildCardsFromStatuses();
    }
    this.distributeCards();
  }

  private buildCardsFromAnalytics(): void {
    const breakdown = this.latestStatusBreakdown || {};

    const totalCard = {
      title: 'Total Transactions',
      subTitle: 'Generate All Transactions Records Excel',
      count: this.allRecords,
      icon: 'accounts_icon.svg',
      statusKey: 'All'
    };

    const matchCard = {
      title: 'Matched',
      subTitle: 'Generate Match Transactions Records Excel',
      count: this.matchedRecords,
      icon: 'accounts_icon.svg',
      statusKey: 'Match'
    };

    const manualCard = {
      title: 'Manual',
      subTitle: 'Generate Manual Transactions Records Excel',
      count: this.manualRecords,
      icon: 'accounts_icon.svg',
      statusKey: 'Manual'
    };

    const statusCards = Object.keys(breakdown)
      .filter(status => status !== 'Match' && status !== 'Manual')
      .map(statusKey => {
        const normalizedName = this.normalizeStatus(statusKey);

        return {
          title: normalizedName,
          subTitle: `Generate ${normalizedName} Transactions Records Excel`,
          count: breakdown[statusKey]?.count ?? 0,
          icon: 'accounts_icon.svg',
          statusKey
        };
      });

    this.cardList = [totalCard, matchCard, ...statusCards, manualCard];
  }

  private buildCardsFromStatuses(): void {
    const breakdown = this.latestStatusBreakdown || {};

    const totalCard = {
      title: 'Total Transactions',
      subTitle: 'Generate All Transactions Records Excel',
      count: this.allRecords,
      icon: 'accounts_icon.svg',
      statusKey: 'All'
    };

    const matchCard = {
      title: 'Matched',
      subTitle: 'Generate Match Transactions Records Excel',
      count: this.matchedRecords,
      icon: 'accounts_icon.svg',
      statusKey: 'Match'
    };

    const manualCard = {
      title: 'Manual',
      subTitle: 'Generate Manual Transactions Records Excel',
      count: this.manualRecords,
      icon: 'accounts_icon.svg',
      statusKey: 'Manual'
    };

    const statusCards = this.statuses
      .filter(status => status.name !== 'Matched' && status.name !== 'Manual')
      .map(status => ({
        title: status.name,
        subTitle: `Generate ${status.name} Transactions Records Excel`,
        count: breakdown[status.key]?.count ?? 0,
        icon: 'accounts_icon.svg',
        statusKey: status.key
      }));

    this.cardList = [totalCard, matchCard, ...statusCards, manualCard];
  }

  onPageChange(event: { pageIndex: number, pageSize: number }): void {
    console.log('Page changed:', event);
    this.currentPage = event.pageIndex;

    switch (this.activeTab) {
      case 'All Records':
        this.getAllTrans(event.pageIndex, event.pageSize);
        break;
      case 'Matches':
        this.getAllMatched(event.pageIndex, event.pageSize);
        break;
      case 'Exceptions':
        this.getAllMisMatched(event.pageIndex, event.pageSize);
        break;
      case 'Pending':
        this.getAllPending(event.pageIndex, event.pageSize);
        break;
      case 'Auto Reversal':
        this.getAllAutoreversal(event.pageIndex, event.pageSize);
        break;
      case 'Charges':
        this.getAllCharges(event.pageIndex, event.pageSize);
        break;
      case 'Manual':
        this.getAllManual(event.pageIndex, event.pageSize);
        break;
      case 'Spillovers':
        this.getAllSpillovers(event.pageIndex, event.pageSize);
        break;
      default:
        console.warn('Unhandled tab for pagination:', this.activeTab);
    }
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
        status: card.statusKey,
        moduleTypeId: this.selectedModuleTypeId,
        moduleName: this.getSelectedModuleName()
      },
    });
    console.log("Report generation dialog opened, for data:", {
      title: card.subTitle,
      date: requiredParams,
      status: card.statusKey,
      moduleTypeId: this.selectedModuleTypeId,
      moduleName : this.getSelectedModuleName()
    });
  }

  viewRecords(row: any) {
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
    this.distributeCards();
  }

  setTabs(moduleType: string): void {
    this.tabs = this.moduleTabs[moduleType] || this.moduleTabs.default;
    this.activeTab = this.tabs[0];
    this.updateColumns();
  }

  public resetUIForNewSelection(): void {
    this.all.next([]);
    this.matched.next([]);
    this.mismatch.next([]);
    this.pending.next([]);
    this.charges.next([]);
    this.reversal.next([]);
    this.spillovers.next([]);
    this.manual.next([]);

    this.tableData = [];
    this.totalElements = 0;

    this.resetAnalytics();
  }

  onDateChange(event: any): void {
    const rawDate = event.target?.value || event.value;
    if (!rawDate) return;

    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    this.resetUIForNewSelection();
    this.runPostReconLoad();
    this.getStatus(0, this.pageSize);
  }

  onModuleTypeChange(moduleTypeId: number): void {
    this.selectedModuleTypeId = +moduleTypeId;
    this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);

    this.setTabs(this.getSelectedModuleName());
    this.resetUIForNewSelection();
    this.runPostReconLoad();
    this.getStatus(0, this.pageSize);
  }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;
    const module = this.moduleTypes.find(m => m.id === selectedId);

    if (!module) return '';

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
      'Pending': 'transaction.svg',
    };
    return iconMap[tab] || 'records.svg';
  }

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
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.isLoading = false;
        }
      });
  }
}