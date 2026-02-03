import { DatePipe } from '@angular/common';
import { NavigationExtras, Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, computed, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { BehaviorSubject, finalize, firstValueFrom, take, takeUntil } from 'rxjs';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { B2cExcelComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-excel/b2c-excel.component';
import { MatDialog } from '@angular/material/dialog';
import { B2cImtViewRecordsComponent } from 'src/app/admin/dashboard/b2c-imt/dialogs/b2c-imt-view-records/b2c-imt-view-records.component';
import { ServiceService } from '../../services/service.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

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

  glTableActions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewGLReconDetails(row),
    },
  ];

  displayedActions: any[] = [];


  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  selectedReconType: string = 'Mobile';
  filteredModuleTypes: string[] = [];
  moduleTypes: any[] = [];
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

  //Single-GL Module Settings
  defaultColumns: string[] = ['select', 'rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'];
  defaultTabs: string[] = ['All Records', 'Matches', 'Pending', 'Manual'];
  allStatusTabs: string[] = [...this.defaultTabs]

  //Multiple-GL Module Settings
  multiGLModuleTabs: string[] = ['Variance', 'Reconciliation']
  varianceTabColumns: string[] = ['glName', 'glNumber', 'moduleTypeName', 'currencyName', 'variance', 'status'];
  reconTabColumns: string[] = ['glName', 'glNumber', 'moduleTypeName']; //From this list, append reconstatuses + Actions

  defaultTabsStatus(defaultTabName: string): string {
    switch (defaultTabName) {
      case 'All Records': return '*';
      case 'Matches': return 'Match';
      case 'Pending': return 'Pending';
      case 'Manual': return 'Manual';
      default: return defaultTabName;
    }
  }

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

  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  currentTabData: any[] = [];
  columnPreferences: any[] = []
  moduleStatuses: any[] = []
  columnReference: Record<string, string[]> = {};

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
    private reconciliationService: ReconService,
    private tokenStorageService: TokenStorageService,
    private _datePipe: DatePipe,
    private changeDetector: ChangeDetectorRef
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

      this.selectedProcessingDate = state.reconDate;
      this.currentSelectedDate = state.reconDate;


      setTimeout(() => {
        const matchingModule = this.moduleTypes.find(
          m => m.moduleName === state.moduleName
        );

        if (matchingModule) {
          this.selectedModuleTypeId = matchingModule.id;

          this.dateForm.patchValue({
            reconDate: state.reconDate,
            moduleTypeId: matchingModule.id,
          }, { emitEvent: false });

          this.runPostReconLoad();
        }
      }, 500);
    }
  }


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
  columnPreferenceData: any;

  async onTabChange(tab: string) {
    console.log("Changing Tab")
    this.activeTab = tab;
    this.currentPage = 0;
    this.updateColumns();
    await this.getTransactionsByStatus(this.activeTab);
    this.buildColumnPreferenceData();
    console.log("columnPreferenceData", this.columnPreferenceData)
  }

  buildColumnPreferenceData(): any {
    console.log("ColumnReference", this.columnReference)
    console.log("Active Tab", this.activeTab)
    this.columnPreferenceData = {
      id: this.getCreatedStatusClassificationId(this.activeTab),
      email: this.tokenStorageService.getUser().email,
      moduleTypeId: this.selectedModuleTypeId,
      statusClassificationName: this.activeTab,
      allColumns: Object.keys(this.tableData[0]),  //From tableData[0], extract the keys into an array... A list of all columns
      columnPreference: this.columnReference[this.activeTab]  // A list of configured columns... mark this ones as checked
    }
  }

  public async runPostReconLoad() {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.getCheckedExists();
    this.getTransactionAnalytics();
    // this.getTransactionsByStatus('All Records');

    // Determine number of GLs in selected module
    this.selectedModule = this.moduleTypes.find(
      (module: any) => module.id === this.selectedModuleTypeId
    );
    console.log("Selected Module:", this.selectedModule);
    if (this.selectedModule && Array.isArray(this.selectedModule?.glMaintenances) && this.selectedModule?.glMaintenances?.length > 1) {
      console.log("Multi GL Mode")
      // Show Multi GL Tabs
      this.moduleMode = 'multi-gl';
      //Set Multi GL Mode Tabs and select the first Tab
      if (this.selectedModule.varianceCheck) {
        this.allStatusTabs = this.multiGLModuleTabs
      } else {
        //Remove Variance Tab
        this.allStatusTabs = this.multiGLModuleTabs.filter(tab => tab !== 'Variance')
      }
      console.log("TABS:", this.allStatusTabs);
      this.onMultiGLTabChange(this.allStatusTabs[0]);
    } else {
      console.log("Single GL Mode")
      //Single GL Module
      await this.getStatus(0, this.pageSize);
      this.displayedActions = this.actions
      // this.buildCards();
      await this.getTablePreferences();
      this.onTabChange(this.allStatusTabs[0]);
    }
  }

  selectedModuleFields: string[] = [];
  //In Multi GL Mode, parse the columns to the method
  updateColumns(selectedModuleFields?: string[]) {
    if (!selectedModuleFields) {
      this.selectedModuleFields = this.columnReference[this.activeTab] || [];

      if (this.selectedModuleFields.length === 0) { this.selectedModuleFields = this.defaultColumns }
    } else {
      //Multi GL Mode
      this.selectedModuleFields = selectedModuleFields
    }


    console.log('Fields:', this.selectedModuleFields);
    this.displayedColumns = this.selectedModuleFields.map(field => ({
      field,
      label: this.columnLabelMap[field] || this.toTitleCase(field),
      type: this.columnTypes[field] || 'text'
    }));

    console.log('Displayed columns:', this.displayedColumns);
  }


  toTitleCase(value: string): string {
    return value
      .replace(/([A-Z])/g, ' $1')      // split camelCase
      .replace(/^./, str => str.toUpperCase()) // capitalize first letter
      .trim();
  }

  onReconTypeChange(value: string): void {
    this.selectedReconType = value;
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
          this.manualRecords = analytics.statusBreakdown?.Manual?.count || 0;

          this.buildCards();
        },
        error: () => this.resetAnalytics()
      });
  }

  public resetAnalytics() {
    this.latestStatusBreakdown = {};
    this.statuses = [];
    // this.cardList = [];
  }

  async getTablePreferences() {
    //Synchronous work
    this.allStatusTabs = [
      ...this.defaultTabs,
      ...this.moduleStatuses.map((status: any) => status.statusName)
    ]
    this.changeDetector.detectChanges();
    console.log("allStatusTabs", this.allStatusTabs)
    try {
      //Do HTTP Request and await response
      const response = await firstValueFrom(
        this.reconciliationService
          .searchTablePreference({ email: this.tokenStorageService.getUser().email, moduleId: this.selectedModuleTypeId })
          .pipe(takeUntil(this.subject))
      )

      //Run on Success
      this.columnPreferences = response?.result?.content || [];
      this.columnReference = this.allStatusTabs.reduce(
        (acc: Record<string, string[]>, statusName: string) => {
          const pref = this.columnPreferences.find(
            (p: any) => p.statusClassificationName === statusName
          );
          acc[statusName] = pref?.columnPreference ?? this.defaultColumns;
          return acc;
        }, {});
      console.log(" builded  columnReference", this.columnReference)
    } catch (error) {
      //Catch Error
      console.error('Error fetching table preferences details', error);
      // fallback to defaults
      this.columnReference = this.allStatusTabs.reduce(
        (acc: Record<string, string[]>, statusName: string) => {
          acc[statusName] = this.defaultColumns;
          return acc;
        },
        {}
      );

      //Run regardless of HTTP success /error
    } finally {
      // this.activeTab = this.allStatusTabs[0]
      // this.updateColumns();
    }
  }

  onColumnsChanged(event: any) {
    const oldColumnRef = { ...this.columnReference }
    this.columnReference = { ...this.columnReference, [this.activeTab]: [...event] }
    this.updateColumns()
    this.buildColumnPreferenceData()
  }

  async getStatus(page: number, size: number) {
    if (!this.selectedModuleTypeId) return;

    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', this.selectedModuleTypeId);

    try {
      const response = await firstValueFrom(
        this.reconService.fetchStatus(params)
          .pipe()
      )

      this.moduleStatuses = response?.entity?.data || [];
      this.statuses = response?.entity?.data.map((item: any) => {
        const normalized = this.normalizeStatus(item.statusName);
        return {
          name: normalized,
          key: normalized
        };
      });
      console.log("mmm:", this.moduleStatuses);
      console.log("Fetched statuses:", this.statuses);
    } catch (error) {
      this.statuses = [];
    }
  }
  //Fetch Transaction for selected status
  async getTransactionsByStatus(status: string) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', this.defaultTabsStatus(status))
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());

    try {
      const response = await firstValueFrom(
        this.reconService.getByStatus(params)
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;

    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    } finally {

    }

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
    this.pageSize = event.pageSize;
    this.getTransactionsByStatus(this.activeTab);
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
      moduleName: this.getSelectedModuleName()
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
    this.activeTab = this.allStatusTabs[0];
    this.updateColumns();
  }

  public resetUIForNewSelection(): void {
    this.tableData = [];
    this.totalElements = 0;
    this.resetAnalytics()
  }

  onDateChange(event: any): void {
    const rawDate = event.target?.value || event.value;
    if (!rawDate) return;

    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    this.resetUIForNewSelection();
    this.runPostReconLoad();
    // this.getStatus(0, this.pageSize);
  }
  selectedModule: any;
  moduleMode: string = 'single-gl'
  async onModuleTypeChange(moduleTypeId: number) {
    console.log("Selected Module Type ID:", moduleTypeId);
    this.selectedModuleTypeId = +moduleTypeId;
    this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);

    //Regardless of Number of GLs in Module, check if Recon exists & Fetch Analytics
    this.resetUIForNewSelection();
    this.runPostReconLoad();

    // // Determine number of GLs in selected module
    // this.selectedModule = this.moduleTypes.find(
    //   (module: any) => module.id === this.selectedModuleTypeId
    // );
    // console.log("Selected Module:", this.selectedModule);
    // if (this.selectedModule && Array.isArray(this.selectedModule?.glMaintenances) && this.selectedModule?.glMaintenances?.length > 1) {
    //   console.log("Multi GL Mode")
    //   // Show Multi GL Tabs
    //   this.moduleMode = 'multi-gl';
    //   //Set Multi GL Mode Tabs and select the first Tab
    //   if (this.selectedModule.varianceCheck) {
    //     this.allStatusTabs = this.multiGLModuleTabs
    //   } else {
    //     //Remove Variance Tab
    //     this.allStatusTabs = this.multiGLModuleTabs.filter(tab => tab !== 'Variance')
    //   }
    //   console.log("TABS:", this.allStatusTabs);
    //   this.onMultiGLTabChange(this.allStatusTabs[0]);
    // } else {
    //   console.log("Single GL Mode")
    //   //Single GL Module
    //   await this.getStatus(0, this.pageSize);
    //   this.displayedActions = this.actions
    //   // this.buildCards();
    //   await this.getTablePreferences();
    //   this.onTabChange(this.allStatusTabs[0]);
    // }
  }

  getCreatedStatusClassificationId(statusName: string): number | null {
    const status = this.columnPreferences.find((status: any) => status.statusClassificationName === statusName)
    return status?.id ?? null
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
          this.moduleTypes = res.result?.data || []

          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.isLoading = false;
        }
      });
  }


  //MODULE WITH MULTIPLE GLs
  getMultiGLPageTitle(): string {
    if (this.selectedMultiGLTab === 'Variance') {
      return 'Variance Details';
    } else {
      const moduleName = this.getSelectedModuleName();
      return 'GL Reconciliation'
    }
  }

  getMultiGLTableSubtitle(): string {
    if (this.selectedMultiGLTab === 'Variance') {
      return `${this.selectedModule?.currency} ${this.selectedModule?.variance}`
    } else {
      return `"General Ledgers" (${this.tabTotals[this.activeTab] || 0})`;
    }
  }

  onMultiGLPageChange(event: { pageIndex: number, pageSize: number }): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.getMultiGLData();
  }

  getMultiGLData() {
    if (this.selectedMultiGLTab === 'Variance') {
      this.computeVariance();
    } else {
      this.getModuleGLs();
    }
  }


  selectedMultiGLTab: string = 'Variance';
  onMultiGLTabChange(tab: string) {
    this.selectedMultiGLTab = tab;
    console.log("selectedMultiGLTab", this.selectedMultiGLTab);
    if (this.selectedMultiGLTab === 'Variance') {
      this.computeVariance();
    } else {
      this.getModuleGLs();
    }
  }

  //Variance Details
  async computeVariance() {

    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    //Create Variance Table Columns
    this.updateColumns(this.varianceTabColumns)
    this.displayedActions = []
    const params = {
      moduleTypeId: this.selectedModuleTypeId,
      date: this.selectedProcessingDate,
    };

    try {
      const response = await firstValueFrom(
        this.reconService.computeVariance(params)
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;

    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    } finally {
    }

  }

  //Fetch List of GLs with recon summary
  async getModuleGLs() {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.updateColumns(this.reconTabColumns)
    this.displayedActions = this.glTableActions

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      // .set('status', this.defaultTabsStatus(status))
      .set('status', '*')
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());

    try {
      const response = await firstValueFrom(
        this.reconService.getByStatus(params)
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;

    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    } finally {

    }
  }

  //Route User to GL Recon Analytics Page
  viewGLReconDetails(row: any) {
    const navExtras: NavigationExtras = {
      queryParams: {
        moduleTypeId: this.selectedModule?.id,
        moduleTypeName: this.selectedModule?.name,
        glId: row?.glId,
        glName: row?.glName,
        date: this.selectedProcessingDate
      }
    }
    this.router.navigate(['users/gl-analytics', navExtras])
  }

  multiGLMode(): boolean {
    return this.selectedModule && Array.isArray(this.selectedModule?.glMaintenances) && this.selectedModule?.glMaintenances.length > 1
  }


}