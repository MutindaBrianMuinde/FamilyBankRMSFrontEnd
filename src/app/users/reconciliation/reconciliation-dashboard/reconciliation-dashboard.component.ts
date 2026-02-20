import { DatePipe } from '@angular/common';
import { NavigationExtras, Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { BehaviorSubject, firstValueFrom, takeUntil } from 'rxjs';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatDialog } from '@angular/material/dialog';
import { ServiceService, SourceCategory } from '../../services/service.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { TransactionProfileComponent } from '../transaction-profile/transaction-profile.component';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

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
    reconType: new FormControl("", Validators.required)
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
  summary: any;

  selectedProcessingDate!: string;
  selectedModuleTypeId!: number;
  moduleTypeName: string = ''
  reconTypes: ReconType[] = Object.values(ReconType);
  ReconType = ReconType;
  displayedActions: { label: string; icon: string; onClick: (row: any) => void }[] = [];

  //Single-GL Module, display transaction profile
  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewRecords(row),
    },
  ];

  //Multi-GL Module,  display GL Recon Details
  glTableActions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewGLReconDetails(row),
    },
  ];

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  selectedReconType: string = '';
  filteredModuleTypes: string[] = [];
  moduleTypes: any[] = [];
  selectedModuleId!: number;
  selectedDate: string = '';
  sourceOptions = Object.values(SourceCategory).map((value, index) => ({
    id: index,
    name: value
  }));
  selectedModuleType = '';
  currentSearchValue: string = '';

  currentSelectedDate!: string;
  selectedStatus: string;
  parentContainers: DynamicCard[][] = [[], [], []];

  activeTab: string = 'All Records';
  tabs: string[] = [];
  tableData: any[] = [];

  displayedColumns: { label: string; field: string; type?: string }[] = [];
  maxDate = new Date().toISOString().split("T")[0];
  moduleCategory: string = 'single-gl';
  defaultTabs: string[] = ['All Records', 'Matches', 'Pending', 'Manual', 'Validate HTTUM', 'Verify HTTUM'];
  multiGLTabs: string[] = ['Recon Details'];
  allStatusTabs: string[] | null = [...this.defaultTabs]


  defaultColumns: string[] = ['select', 'rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'];
  reconTabColumns: string[] = ['select', 'moduleName', 'glAccount', 'tranAmount', 'reconDate', 'status'];
  varianceTabColumns: string[] = ['glName', 'glNumber', 'statementAccountNumber', 'currency', 'sourceVariance', 'destinationVariance', 'netComputedVariance'];


  defaultTabsStatus(defaultTabName: string): string {
    switch (defaultTabName) {
      case 'All Records': return '*';
      case 'Matches': return 'Match';
      case 'Pending': return 'Pending';
      case 'Manual': return 'Manual';
      case 'Validate HTTUM': return 'n';
      case 'Verify HTTUM': return 'y';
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
      { title: 'Manual Matches', subTitle: 'Generate Manual Match Transactions Records Excel', count: this.manualRecords, icon: 'accounts_icon.svg' },
      { title: 'Summary', subTitle: 'Generate Summary Transactions Records Excel', count: this.summary, icon: 'accounts_icon.svg' }
    ],
  };

  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  currentTabData: any[] = [];
  columnPreferences: any[] = []
  moduleStatuses: any[] = []
  columnReference: any = {};
  selectedSource: string | null = null;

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
    private cdr: ChangeDetectorRef
  ) {
    super();
  }

  // Add this property at the top of your component class
  isViewOnlyMode: boolean = false;

  ngOnInit(): void {
    this.displayedActions = this.actions
    this.getModules();
    this.setDefaultCards();
    this.setTabs('default');
    this.updateColumns();

      const navigation = this.router.getCurrentNavigation();
      const state = navigation?.extras?.state || window.history.state;

    // Check if navigated from recon management with state data
    if (state?.reconDate && state?.moduleName && state?.navigationId) {
      console.log('Received navigation state:', state);

      // Enable view-only mode
      this.isViewOnlyMode = true;

      this.selectedProcessingDate = state.reconDate;
      this.currentSelectedDate = state.reconDate;

      setTimeout(() => {
        const matchingModule = this.moduleTypes.find(
          (m: any) => m.moduleName === state.moduleName
        );

        if (matchingModule) {
          this.selectedModuleTypeId = matchingModule.id;

          this.dateForm.patchValue({
            reconDate: state.reconDate,
            moduleTypeId: matchingModule.id,
          }, { emitEvent: false });

          // Disable form controls in view-only mode
          if (this.isViewOnlyMode) {
            this.dateForm.disable();
          }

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
    console.log("Changing Tab", tab)
    this.activeTab = tab;
    this.currentPage = 0;
    if(tab === 'Variance') {
        await this.computeVariance();  
     } 
    if (this.moduleCategory === 'multi-gl') {
      if(tab === 'Recon Details') {
        await this.getModuleGLs();
      }
    } else {
      this.displayedActions = this.actions;
      await this.getTablePreferences(this.activeTab);
      await this.getTransactionsByStatus(this.activeTab);
      await this.getHTTUMByFlag(this.activeTab);
      this.buildColumnPreferenceData();
      console.log("columnPreferenceData", this.columnPreferenceData)
    }

  }

  buildColumnPreferenceData(): any {
    this.columnPreferenceData = {
      id: this.getCreatedStatusClassificationId(this.activeTab),
      moduleTypeId: this.selectedModuleTypeId,
      statusClassificationName: this.activeTab,
      allColumns: ['select', ...Object.keys(this.tableData[0])],  //From tableData[0], extract the keys into an array... A list of all columns
      columnPreference: this.selectedModuleFields // A list of configured columns... mark this ones as checked
    }
    console.log("Built columnPreferenceData", this.columnPreferenceData)
  }

  public async runPostReconLoad() {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.getCheckedExists();
    this.getTransactionAnalytics();
    console.log("Selected module after recon load:", this.selectedModule);
    if (this.selectedModule && Array.isArray(this.selectedModule?.glMaintenances) && this.selectedModule?.glMaintenances.length > 1) {
      this.moduleCategory = 'multi-gl';
      this.allStatusTabs = null
      this.onTabChange(this.multiGLTabs[0]);
      this.cdr.detectChanges();
      console.log("Running post recon load for MULTI -gl module", this.allStatusTabs);
    } else {
      this.moduleCategory = 'single-gl';
      console.log("Running post recon load for single-gl module");
      // // this.getTransactionsByStatus('All Records');
      await this.getStatus(0, this.pageSize);
      // // this.buildCards()
      await this.onTabChange(this.allStatusTabs[0]);
      // // this.getHTTUMByFlag('Validate HTTUM');
      // // this.getHTTUMByFlag('Verify HTTUM');
    }
  }

  tabsToRender: string[] = [];
  showCheckVariance: boolean = false;
  showCheckVarianceTransitioning: boolean = false;
  getTabsToRender(): string[]{
    this.tabsToRender = this.allStatusTabs ?? this.multiGLTabs;

  // Only apply extra rule when multiGLTabs is used
  if (
    this.selectedModule &&
    this.selectedModule.varianceCheck === true
  ) {
    this.showCheckVariance = true;
    this.showCheckVarianceTransitioning = true;
    //insert Variance tab before Recon Details
    this.tabsToRender = ['Variance',...this.tabsToRender]
  }else {
    this.showCheckVariance = false;
    this.showCheckVarianceTransitioning = false;
  }
  // this.onTabChange(this.tabsToRender[0]) // default to first tab
  return this.tabsToRender;
  }

  selectedModuleFields: string[] = [];
  updateColumns() {

    if (this.selectedModuleFields.length === 0) {
      this.selectedModuleFields = this.defaultColumns;
    }

    // Remove 'select' column in view-only mode
    if (this.isViewOnlyMode) {
      this.selectedModuleFields = this.selectedModuleFields.filter(field => field !== 'select');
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
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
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
            // this.buildCards(); // fallback cards
            return;
          }

          const distinctStatuses = analytics.distinctStatuses || [];

          this.statuses = distinctStatuses.map((status: string) => {
            const normalized = this.normalizeStatus(status);
            return {
              name: normalized,
              key: normalized
            };
          });

          this.allRecords = analytics.totalCount ?? 0;
          this.latestStatusBreakdown = analytics.statusBreakdown ?? {};

          this.matchedRecords = analytics.statusBreakdown?.Match?.count || 0;
          this.manualRecords = analytics.statusBreakdown?.Manual?.count || 0;

          // ✅ ALWAYS rebuild cards AFTER analytics arrives
          this.buildCards();
        },
        error: () => {
          this.resetAnalytics();
          this.buildCards();
        }
      });
  }

  public resetAnalytics() {
    this.latestStatusBreakdown = {};
    this.statuses = [];
    this.allRecords = 0;
    this.matchedRecords = 0;
    this.manualRecords = 0;
  }

  async getTablePreferences(selectedStatusClassificationName?: string) {
    if(selectedStatusClassificationName === 'Variance' || selectedStatusClassificationName === 'Recon Details') return
    try {
      //Do HTTP Request and await response
      const response = await firstValueFrom(
        this.reconciliationService
          .getStatusColumnPreference({ statusClassificationName: selectedStatusClassificationName, moduleTypeId: this.selectedModuleTypeId })
          .pipe(takeUntil(this.subject))
      )
      this.columnReference = response?.result
      this.selectedModuleFields = response?.result?.columnPreference || this.defaultColumns;

      console.log(" builded  columnReference", this.columnReference)
    } catch (error) {
      //Catch Error
      console.error('Error fetching table preferences details', error);
      this.selectedModuleFields = this.defaultColumns;
    } finally {
      this.updateColumns();
    }
  }

  onColumnsChanged(event: any) {
    this.selectedModuleFields = [...event]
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
    this.resetTableData();
    try {
      const response = await firstValueFrom(
        this.reconService.getByStatus(params)
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;
      console.log('Transactions for status', this.tableData, this.totalElements);

    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    } finally {

    }

  }

  async getHTTUMByFlag(status: string) {
    if (!status.includes('HTTUM')) return

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('verifiedFlag', this.defaultTabsStatus(status))
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());

    try {
      const response = await firstValueFrom(
        this.reconService.fetchHTTUMTransactions(params)
          .pipe(takeUntil(this.subject))
      )
      const rows = response?.entity?.content ?? [];
      console.log('httum', rows)
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;
      this.cdr.detectChanges();
    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    }
  }

  async getTransactionsBySource(status: string) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId || !this.selectedSource) {
      return;
    }

    const params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId)
      .set('status', this.defaultTabsStatus(status))
      .set('sourceType', this.selectedSource)
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());

    try {
      const response = await firstValueFrom(
        this.reconService.getBySource(params)
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      console.log('by source', rows)
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;

    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    } finally {

    }

  }

  updateTable(event: number) {
    this.getTransactionsByStatus(this.activeTab);
    this.getHTTUMByFlag(this.activeTab);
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

    const summary = {
      title: 'Summary',
      subTitle: 'Generate Summary Transactions Records Excel',
      count: this.summary,
      icon: 'accounts_icon.svg',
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

    this.cardList = [totalCard, matchCard, ...statusCards, manualCard, summary];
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

    const summary = {
      title: 'Summary',
      subTitle: 'Generate Summary Transactions Records Excel',
      count: this.summary,
      icon: 'accounts_icon.svg',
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

    this.cardList = [totalCard, matchCard, ...statusCards, manualCard, summary];
  }

  onPageChange(event: { pageIndex: number, pageSize: number }): void {
    console.log('Page changed:', event);
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    this.getTransactionsByStatus(this.activeTab);
    this.getHTTUMByFlag(this.activeTab);
  }

  handleCardClick(card: Card): void {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      this.snackbar.alertError('Please select module, recon and date first');
      return;
    }
    
    if (card.statusKey) {
      this.generateExcelReport(card);
    } else {
      this.generateSummaryExcelReport(card);
    }
  }

  generateExcelReport(card: Card): void {
    const status = card.statusKey;
    console.log("Selected status for verification:", status);
    console.log("Selected date for verification:", this.selectedProcessingDate);

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: `Generate ${status} Transaction Records Excel`,
        message: `Are you sure you want to generate excel report?`,
        confirmText: 'Generate',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const params = new HttpParams()
          .set("date", this.selectedProcessingDate)  
          .set("moduleId", this.selectedModuleTypeId)
          .set("status", status)
        console.log("Parameters for Excel report generation:", params);
        this.reconService.generateExcelReport(params).subscribe({
          next: (res) => {
            const a = document.createElement("a");
            document.body.appendChild(a);
            const blob: any = new Blob([res.data], {
              type: "octet/stream",
            });
            const url = window.URL.createObjectURL(blob);
            a.href = url;
            a.download = `${this.getSelectedModuleName()}_${status}_Report_${this.selectedProcessingDate}.xlsx`;
            a.click();
            window.URL.revokeObjectURL(url);
            this.snackbar.showNotification(
              "Report generated successfully",
              "snackbar-success"
            );
          },
          error: (err) => {
            console.error('Delete failed:', err);
            this.snackbar.showNotification(
              "Excel File could not be generated",
              "snackbar-danger"
            );
          }
        });
      }
    });
  }

  generateSummaryExcelReport(card: Card): void {
    console.log("Selected date for verification:", this.selectedProcessingDate);

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: `Generate Summary Transaction Records Excel`,
        message: `Are you sure you want to generate excel report?`,
        confirmText: 'Generate',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const params = new HttpParams()
          .set("reconDate", this.selectedProcessingDate)  
          .set("moduleTypeId", this.selectedModuleTypeId)
        console.log("Parameters for Excel report generation:", params);
        this.reconService.generateSummaryExcelReport(params).subscribe({
          next: (res) => {
            const a = document.createElement("a");
            document.body.appendChild(a);
            const blob: any = new Blob([res.data], {
              type: "octet/stream",
            });
            const url = window.URL.createObjectURL(blob);
            a.href = url;
            a.download = `${this.getSelectedModuleName()}_Summary_Report_${this.selectedProcessingDate}.xlsx`;
            a.click();
            window.URL.revokeObjectURL(url);
            this.snackbar.showNotification(
              "Report generated successfully",
              "snackbar-success"
            );
          },
          error: (err) => {
            console.error('Delete failed:', err);
            this.snackbar.showNotification(
              "Excel File could not be generated",
              "snackbar-danger"
            );
          }
        });
      }
    });
  }

  viewRecords(row: any) {
    const dialogRef = this.dialog.open(TransactionProfileComponent, {
      width: '30%',
      height: '100vh',
      position: {
        top: '0',
        right: '0',
      },
      panelClass: 'right-side-dialog',
      data: {
        ...row
      }
    })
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
  }
  selectedModule: any;
  onModuleTypeChange(moduleType: any) {
    this.selectedModule = this.moduleTypes.find((module: any) => module.moduleName === moduleType.moduleName);
    console.log("Selected module:", this.selectedModule);
    this.selectedModuleTypeId = +(this.selectedModule.id);
    this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);
    this.moduleTypeName = moduleType.moduleName;
    // this.setTabs(this.getSelectedModuleName());
    this.resetUIForNewSelection();
    this.runPostReconLoad();
  }

  getCreatedStatusClassificationId(statusName: string): any {
    if (this.columnReference === null || statusName !== this.columnReference?.statusClassificationName) {
      return null
    } else { return this.columnReference?.id }
  }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;
    const module = this.moduleTypes.find((module: any) => module.id === selectedId);

    if (!module) return '';

    return module?.moduleName.replace(/\s+/g, '_').toUpperCase();
  }

  getPageTitle(): string {
    const moduleName = this.getSelectedModuleName();
    return moduleName ? `${moduleName} Reconciliation` : 'Reconciliation Dashboard';
  }

  getTableSubtitle(): string {
    return `${this.activeTab}`;
  }

  getTabIcon(tab: string): string {
    const iconMap: { [key: string]: string } = {
      'All Records': 'records.svg',
      'Exceptions': 'exceptions.svg',
      'Matches': 'matched.svg',
      'Auto Reversal': 'reversals.svg',
      'Pending': 'transaction.svg',
    };
    return iconMap[tab] || 'exceptions.svg';
  }

  getModules(searchTerm?: string): void {
    //Reset ID if empty
    if (this.moduleTypeName === '') {
      this.dateForm.get('moduleTypeId')?.setValue(null);
    }
    // this.isLoading = true;
    const params = {
      page: this.page,
      size: this.size,
      sortBy: this.sortBy,
      direction: this.direction,
      keyword: searchTerm || '',
    }
    this.configService
      .searchAllModuleTypes(params)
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

  updateSearch(event: any[], status: string) {
    const [page, size, value] = event;
    this.currentSearchValue = value?.trim() || '';
    this.searchGen(page, size, this.currentSearchValue, status);
  }

  searchGen(page, size, value: string, status) {
    const params = new HttpParams()
      .set("date", this.selectedProcessingDate)
      .set("moduleId", this.selectedModuleTypeId)
      .set("status", this.defaultTabsStatus(status))
      .set('source', this.selectedSource)
      .set("search", value)
      .set("page", page)
      .set("size", size)
    this.reconService
      .globalSearch(params)
      .subscribe({
        next: (res) => {
          console.log("search data", res)
          this.isLoading = false;
          const rows = res?.entity?.data ?? [];
          console.log("search rows", rows)
          this.tableData = rows;
        },
      });
  }

  onSourceFilterChange(source: string | null) {
    this.selectedSource = source;

    // ✅ If cleared (All records selected)
    if (!source) {
      this.currentSearchValue = '';
      this.getTransactionsByStatus(this.activeTab);
      this.getHTTUMByFlag(this.activeTab);
      return;
    }

    // Required filters check
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const hasSearchValue = !!this.currentSearchValue?.trim();

    if (hasSearchValue) {
      this.searchGen(0, this.pageSize, this.currentSearchValue, this.activeTab);
    } else {
      this.getTransactionsBySource(this.activeTab);
    }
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
      // return `"General Ledgers" (${this.tabTotals[this.activeTab] || 0})`;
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
  async onMultiGLTabChange(tab: string) {
    this.selectedMultiGLTab = tab;
    console.log("selectedMultiGLTab", this.selectedMultiGLTab);
    if (this.selectedMultiGLTab === 'Variance') {
      await this.computeVariance();
    } else {
      await this.getModuleGLs();
    }
  }

  //Prevent UI Breakage when fetching Data returns error
  resetTableData(){
    this.tableData = [];
    this.totalElements = 0;
  }
  //Variance Details
  async computeVariance() {

    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.isLoading = true
    
    //Create Variance Table Columns
    this.selectedModuleFields = this.varianceTabColumns
    this.displayedActions = []
    console.log("computing variance with columns", this.selectedModuleFields);
    this.updateColumns()
    const params = {
      moduleTypeId: this.selectedModuleTypeId,
      date: this.selectedProcessingDate,
    };
    this.resetTableData()
    try {
      const response = await firstValueFrom(
        this.reconService.computeVariance(params)
          .pipe(takeUntil(this.subject)))

      if(response){
        console.log("Variance response", response);
        this.isLoading=false;
        this.showCheckVarianceTransitioning = false;
        this.showCheckVariance = false;
      }
      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;

    } catch (error) {
      console.log("Variance Error: Current Table Data", this.tableData); 
      console.error("Error", error);
      this.isLoading = false;
      this.tableData = [];
      this.totalElements = 0;
    } finally {
    }

  }

  //Fetch List of GLs with recon summary
  async getModuleGLs() {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.selectedModuleFields = this.reconTabColumns
    this.displayedActions = this.glTableActions
    this.updateColumns()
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