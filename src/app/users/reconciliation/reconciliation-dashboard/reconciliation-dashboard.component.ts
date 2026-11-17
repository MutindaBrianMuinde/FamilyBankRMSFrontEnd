import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { finalize, firstValueFrom, Subject, take, takeUntil } from 'rxjs';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { ServiceService, SourceCategory } from '../../services/service.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { TransactionProfileComponent } from '../transaction-profile/transaction-profile.component';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { SummaryPreviewDialogComponent } from '../summary-preview-dialog/summary-preview-dialog.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ReconDashboardTableComponent } from '../recon-dashboard-table/recon-dashboard-table.component';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { VarianceProfileComponent } from '../variance-profile/variance-profile.component';
import { AccessControlService } from 'src/app/data/services/_AccessControlService.service';
import { NotificationDialogComponent } from 'src/app/shared/components/notification-dialog/notification-dialog.component';
import { GenerateExcelConfirmDialogComponent } from 'src/app/shared/components/generate-excel-confirm-dialog/generate-excel-confirm-dialog.component';
import { MissingFilesDialogComponent } from '../missing-files-dialog/missing-files-dialog.component';
import { MissingFilesSftpComponent } from '../missing-files-sftp/missing-files-sftp.component';
import { DateMismatchDialogComponent } from '../date-mismatch-dialog/date-mismatch-dialog.component';

const Permissions = PermissionsReference;

interface Card {
  title: string;
  subTitle: string;
  count: number;
  icon: string;
  statusKey?: string;
}


interface FileSourceMatch {
  id: number;
  sourceType: string;
  localPath: string;
  remotePath: string;
  fileName: string;
  glMaintenanceId: number;
  glNumber: string;
  glName: string;
  reconFileConfigId: number;
  username?: string;
  hasDateFormat?: boolean;
  configSourceType: string;
}

export enum ReconType {
  MOBILE = 'Mobile',
  NOSTROS = 'Nostros',
  CARDS = 'Cards',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'Controlled',
  PESALINK = 'PesaLink',
  FLOAT = 'Mpesa Float',
  BRANCH = 'Branch',
  FINANCE = 'Finance',
  UTILITIES = 'Utilities',
  CLEARING = 'Clearing',
  VISASETTLEMENTS="Visa Settlement",
  HR = 'HR',
  CREDIT = 'Credit',
  DEAL_MATCHING = 'DEAL_MATCHING'
}

interface Session {
  id: number;
  sessionName: string;
  sessionOrder?: number;
}

interface ModuleType {
  id: number;
  name: string;
  reconType?: string;
  currency: string;
  statementAccountNumber: string | null;
  glNumberMatchWithStatementAccount: boolean;
  glMaintenances: any[],
  varianceCheck: boolean,
  postVarianceCheck: boolean;
  hasSessions: boolean;
  sessions: Session[];
  creditAmortizationEnabled?: boolean;
}

interface BranchOption {
  id: number;
  name: string;
  branchCode: string;
}

interface InitReconPayload {
  moduleTypeId: number;
  reconDate?: string;
  startDate?: string;
  endDate?: string;
  sessionId?: number;
}

interface ReconStatus {
  name: string;
  key: string;
}

interface ReconNavigationState {
  isManagementView: boolean;
  isGlReconView: boolean;
  reconType?: string;
  reconDate?: string;
  moduleName?: string;
  moduleTypeId?: number;
  sessionId?: number;
  navigationId?: number;
  glMaintenanceId?: number;
  glName?: number;
  glNumber?: string;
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
export class ReconciliationDashboardComponent extends BaseComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  dateForm: FormGroup = new FormGroup({
    moduleTypeId: new FormControl("", Validators.required),
    reconDate: new FormControl("", Validators.required),
    reconType: new FormControl("", Validators.required),
    sessionId: new FormControl(""),
    branchCode: new FormControl("")
  });

  useDateRange = false;

  isLoading: boolean = true;
  loadingRecon = false;
  initiatingRecon = false;
  initiationProgress: { stage: string; percentage: number; message: string; status: string; updatedAt?: string | null } | null = null;
  displayedProgressPercentage = 0;
  private progressClient?: Client;
  private progressAnimationTimer?: ReturnType<typeof setInterval>;
  private trackingOwnedLocally = false;
  private awaitingFreshProgress = false;
  loadingModules = false;
  matchingSources: any[] = []
  glAccount: any[] = []
  allowMissingFile: any;

  statuses: ReconStatus[] = [];
  latestStatusBreakdown: any = {};

  allRecords = 0;
  matchedRecords = 0;
  mismatchRecords = 0;
  manualRecords: number = 0;

  summary: any;

  selectedProcessingDate!: string;
  selectedGlMaintenance!: any;
  selectedModuleTypeId!: number;
  selectedSessionId!: number;
  moduleTypeName: string = ''
  reconTypes: ReconType[] = Object.values(ReconType);
  actions: any[] = [];
  fileSources: any[] = [];
  transactionActions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewTransactionProfile(row),
    },
  ];

  varianceActions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.viewVarianceProfile(row),
    },
  ]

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
  direction = "desc";

  selectedReconType: string = '';
  moduleTypes: ModuleType[] = [];
  filteredModuleTypes: ModuleType[] = [];
  sessions: any[] = [];
  sourceOptions = Object.values(SourceCategory).map((value, index) => ({
    id: index,
    name: value
  }));
  selectedModuleType: ModuleType | null = null;
  moduleMode: string = 'single-gl';
  selectedModuleHasSessions: boolean = false;
  currentSearchValue: string = '';

  currentSelectedDate!: string;
  parentContainers: DynamicCard[][] = [[], [], []];
  @ViewChild('reconTable') reconTable!: ReconDashboardTableComponent;

  activeTab: string = 'All Records';
  tabs: string[] = [];
  tableData: any[] = [];

  displayedColumns: { label: string; field: string; type?: string }[] = [];
  maxDate = new Date().toISOString().split("T")[0];

  //Single-GL Module Settings
  defaultColumns: string[] = ['select', 'rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'];
  defaultTabs: string[] = ['All Records', 'Matches', 'Pending', 'Manual', 'Validate Upload File', 'Verify Upload File'];
  allStatusTabs: string[] = [...this.defaultTabs];
  exceptionsStatusKey: string = 'Exception';

  //Multiple-GL Module Settings
  multiGLModuleTabs: string[] = ['Reconciliation']
  varianceTabColumns: string[] = ['glName', 'glNumber', 'hasMTs', 'currency', 'currentSourceClosingBal', 'currentDestinationClosingBal', 'netComputedVariance'];
  reconTabColumns: string[] = ['glName', 'glNumber']; //From this list, append reconstatuses + Actions
  isSelecting: boolean;
  branchVarianceBreakdown: any[] = [];

  defaultTabsStatus(defaultTabName: string): string {
    switch (defaultTabName) {
      case 'All Records': return '*';
      case 'Matches': return 'Match';
      case 'Pending': return 'Pending';
      case 'Manual': return 'Manual';
      case 'Validate Upload File': return 'n';
      case 'Verify Upload File': return 'y';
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
    hasMTs: 'Has Stmt Files',
    statementAccountNumber: 'Stmt Acc No',
    stmtAcctNumber: 'Stmt Acc No',
    currentSourceClosingBal: 'Src. Closing Bal',
    sourceClosingBal: 'Src. Closing Bal',
    destinationClosingBal: 'Dest. Closing Bal',
    currentDestinationClosingBal: 'Dest. Closing Bal',
    netComputedVariance: 'Net Variance',
    netVariance: 'Net Variance',
    currency: 'Currency',
    branch: 'Branch'
  };


  columnTypes: { [key: string]: string } = {
    reconDate: 'date',
    tranAmount: 'amount',
    totalAmount: 'amount',
    status: 'badge',
    hasMTs: 'bool-badge',
    select: 'checkbox',
    currentSourceClosingBal: 'amount',
    currentDestinationClosingBal: 'amount',
    netComputedVariance: 'amount',
    sourceClosingBal: 'amount',
    destinationClosingBal: 'amount',
    netVariance: 'amount',
  };

  private readonly moduleCards: Record<string, () => Card[]> = {
    default: () => [
      { ...this.getTotalCardDefinition(), count: this.allRecords, icon: 'accounts_icon.svg' },
      { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
      { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
      { title: 'Manual Matches', subTitle: 'Generate Manual Match Transactions Records Excel', count: this.manualRecords, icon: 'accounts_icon.svg' },
      { title: 'Summary', subTitle: 'Generate Summary Transactions Records Excel', count: this.summary, icon: 'accounts_icon.svg' }
    ],
  };

  currentPage = 0;
  pageSize = 10;
  totalElements = 0;
  columnPreferences: any[] = []
  moduleStatuses: any[] = []
  columnReference: Record<string, string[]> = {};
  selectedSource: string | null = null;
  branches: BranchOption[] = [];
  filteredBranches: BranchOption[] = [];
  loadingBranches = false;
  selectedBranchCode: string | null = null;
  branchSearchControl = new FormControl<BranchOption | string | null>(null);
  private readonly allBranchesOption: BranchOption = { id: 0, name: 'All Branches', branchCode: '' };

  checkedExists: boolean = false;
  checkExistsDate: string;

  // Define variables to hold data
  reconType: string | undefined;
  moduleName: string | undefined;
  reconDate: string | undefined;

  private destroy$ = new Subject<void>();

  constructor(
    private router: Router,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
    private reconService: ServiceService,
    private reconciliationService: ReconService,
    private configService: ConfigshandlerService,
    private tokenStorageService: TokenStorageService,
    private _datePipe: DatePipe,
    private changeDetector: ChangeDetectorRef,
    private accessControlService: AccessControlService,
  ) {
    super();
  }

  // Add this property at the top of your component class
  isViewOnlyMode: boolean = false;
  isManagementView: boolean = false;
  private pendingViewState: ReconNavigationState | null = null;

  //Single GL Recon View for Modules containing multiple GLs
  isGlReconView: boolean = false;

  override ngOnDestroy(): void {
    super.ngOnDestroy();
    this.stopProgressTracking();
  }

  ngOnInit(): void {
    const navigation = this.router.getCurrentNavigation();
    const state = (navigation?.extras?.state || window.history.state) as ReconNavigationState;
    console.log("State", state)
    this.isManagementView = state?.isManagementView ?? false
    this.isGlReconView = state?.isGlReconView ?? false
    this.pendingViewState = state;

    this.dateForm = new FormGroup({
      moduleTypeId: new FormControl("", Validators.required),
      reconDate: new FormControl("", Validators.required),
      reconType: new FormControl("", Validators.required),
      startDate: new FormControl(""),
      endDate: new FormControl(""),
      useDateRange: new FormControl(false),
      sessionId: new FormControl(""), // optional by default
      branchCode: new FormControl("")
    });

    this.getModules();
    this.getGLs('')
    this.setDefaultCards();
    this.setTabs('default');
    this.updateColumns();

    //Set View Only Mode in Management View
    if (this.isManagementView) {
      this.isViewOnlyMode = true
    }

    //Pre-Load Recon Data if in GL-Recon View, Management View or there is data in the state ie(back nav from GL-Recon View to Module Recon View)
    if (this.isGlReconView || this.isManagementView || (this.pendingViewState.reconType)) {
      this.applyViewOnlyState();
    }

    // Watch for module changes to update session validator dynamically
    this.dateForm.get('moduleTypeId')?.valueChanges.subscribe((moduleId) => {
      const selectedModule = this.moduleTypes.find(m => m.id === moduleId);
      this.selectedModuleType = selectedModule || null;

      if (selectedModule?.hasSessions) {
        // Add required validator for sessionId
        this.dateForm.get('sessionId')?.setValidators([Validators.required]);
      } else {
        // Remove validator for sessionId
        this.dateForm.get('sessionId')?.clearValidators();
        this.dateForm.get('sessionId')?.setValue(null);
      }
      this.dateForm.get('sessionId')?.updateValueAndValidity();
    });
  }

  get placeholder(): string {
    if (this.isGlReconView) {
      return `Search ${this.selectedModuleType.name} GLs...`
    }
  }

  get viewOnlyModuleName(): string {
    if (this.isGlReconView) {
      return `${this.selectedModuleType?.name} | ${this.pendingViewState?.glName}`
    } else {
      return this.selectedModuleType?.name || '-'
    }
  }

  get viewOnlySessionName(): string {
    const sessionId = this.dateForm.get('sessionId')?.value;

    if (sessionId) {
      const sessionName = this.sessions.find(session => session.id === sessionId)?.sessionName;
      return ` | ${sessionName} Session`;
    } else return ''
  }

  get formattedViewOnlyDate(): string {
    const rawDate = this.dateForm.get('reconDate')?.value || this.selectedProcessingDate;
    return rawDate ? this._datePipe.transform(rawDate, 'dd MMM yyyy') || '-' : '-';
  }

  private applyViewOnlyState(): void {
    if (!this.pendingViewState?.reconDate || !this.pendingViewState?.moduleName || !this.moduleTypes.length) {
      return;
    }
    const matchingModule = this.moduleTypes.find(module => module.name === this.pendingViewState?.moduleName);
    if (!matchingModule) {
      return;
    }

    this.selectedModuleType = matchingModule;
    this.selectedModuleTypeId = matchingModule.id;
    this.moduleTypeName = matchingModule.name;
    this.selectedProcessingDate = this.pendingViewState.reconDate;
    this.currentSelectedDate = this.pendingViewState.reconDate;
    this.sessions = matchingModule.hasSessions ? matchingModule.sessions : [];
    this.selectedReconType = this.normalizeReconTypeValue(this.pendingViewState.reconType);

    const resolvedSessionId = this.pendingViewState.sessionId || matchingModule.sessions[0]?.id;
    if (resolvedSessionId) {
      this.selectedSessionId = resolvedSessionId;
    }

    this.dateForm.patchValue({
      reconType: this.selectedReconType,
      reconDate: this.pendingViewState.reconDate,
      moduleTypeId: matchingModule.id,
      sessionId: this.pendingViewState.sessionId || (matchingModule.sessions[0]?.id ?? null)
    }, { emitEvent: false });

    if (this.isBranchReconType(this.selectedReconType)) {
      this.loadBranchesForModule(matchingModule.id);
    }

    this.runPostReconLoad();
  }

  private applyModulePrefillState(): void {
    if (this.pendingViewState?.reconDate) {
      return;
    }

    const moduleTypeId = this.pendingViewState?.moduleTypeId;
    const reconType = this.pendingViewState?.reconType;
    if (!moduleTypeId && !reconType) {
      return;
    }

    const patch: { reconType?: string; moduleTypeId?: number } = {};
    if (reconType) {
      patch.reconType = this.normalizeReconTypeValue(reconType);
    }
    if (moduleTypeId) {
      patch.moduleTypeId = moduleTypeId;
    }
    this.dateForm.patchValue(patch);
  }

  private readonly rangeReconSupportedTypes = ['HR', 'FINANCE'];

  get supportsDateRange(): boolean {
    const reconType = (this.selectedModuleType?.reconType || '').toUpperCase();
    return this.rangeReconSupportedTypes.includes(reconType);
  }

  toggleDateMode(): void {
    this.useDateRange = !this.useDateRange;

    this.dateForm.patchValue({
      reconDate: '',
      startDate: '',
      endDate: ''
    });

    const reconDate = this.dateForm.get('reconDate');
    const startDate = this.dateForm.get('startDate');
    const endDate = this.dateForm.get('endDate');

    if (this.useDateRange) {
      reconDate?.clearValidators();
      startDate?.setValidators([Validators.required]);
      endDate?.setValidators([Validators.required]);
    } else {
      reconDate?.setValidators([Validators.required]);
      startDate?.clearValidators();
      endDate?.clearValidators();
    }

    reconDate?.updateValueAndValidity();
    startDate?.updateValueAndValidity();
    endDate?.updateValueAndValidity();

    if (this.selectedModuleTypeId && !this.isViewOnlyMode) {
      this.prefillNextReconDate(
        this.selectedModuleTypeId,
        this.selectedModuleType?.hasSessions ? this.selectedSessionId : undefined
      );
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

  private getActiveSessionId(): number | null {
    if (!this.selectedModuleType?.hasSessions) return null;
    const fromForm = this.dateForm.get('sessionId')?.value;
    return fromForm ? Number(fromForm) : (this.selectedSessionId || null);
  }

  private appendSessionParam(params: HttpParams): HttpParams {
    const sessionId = this.getActiveSessionId();
    if (sessionId) {
      return params.set('sessionId', sessionId.toString());
    }
    return params;
  }

  private appendSourceParam(params: HttpParams): HttpParams {
    if (this.selectedSource) {
      return params.set('source', this.selectedSource);
    }
    return params;
  }

  private appendBranchCodeParam(params: HttpParams): HttpParams {
    if (this.selectedBranchCode) {
      return params.set('branchCode', this.selectedBranchCode);
    }
    return params;
  }

  get shouldShowBranchFilter(): boolean {
    return this.isBranchReconType(this.selectedReconType) && !!this.selectedModuleTypeId
    && (this.checkedExists || this.isViewOnlyMode);
  }

  private isBranchFilterApplied(): boolean {
    return this.shouldShowBranchFilter && !!this.selectedBranchCode;
  }

  appendglMaintenanceId(params: HttpParams): HttpParams {
    if (this.isGlReconView) {
      return params.set('glMaintenanceId', this.pendingViewState?.glMaintenanceId);
    }
    return params
  }

  // In range mode selectedProcessingDate holds the range END date (see initReconDate),
  // so the analytics 'date' param must be overridden to the range START date here,
  // with 'endDate' set alongside it for the backend's date..endDate query.
  private appendDateRangeParam(params: HttpParams): HttpParams {
    if (this.useDateRange && this.supportsDateRange) {
      const startDate = this._datePipe.transform(this.dateForm.get('startDate')?.value, 'yyyy-MM-dd');
      const endDate = this._datePipe.transform(this.dateForm.get('endDate')?.value, 'yyyy-MM-dd');
      if (startDate && endDate) {
        return params.set('date', startDate).set('endDate', endDate);
      }
    }
    return params;
  }

  private getReconTypeEnumKey(value: string): string | null {
    const entry = Object.entries(ReconType).find(([, v]) => v === value);
    return entry ? entry[0] : null;
  }

  private normalizeReconTypeValue(value: string | null | undefined): string {
    if (!value) {
      return '';
    }

    const normalized = value.trim().toLowerCase();
    const matched = Object.values(ReconType).find(reconType => reconType.toLowerCase() === normalized);
    return matched ?? value;
  }

  private isBranchReconType(value: string | null | undefined): boolean {
    return this.normalizeReconTypeValue(value) === ReconType.BRANCH;
  }

  async onTabChange(tab: string) {
    this.activeTab = tab;
    this.tableData = [];
    this.reconTable?.selection.clear();
    this.currentPage = 0;

    //If Variance or Post Variance is selected while in single-gl Mode
    if (tab === 'Variance' || tab === 'Post Variance') {
      // For Post Variance on Branch modules, call the branch-specific variance loader
      if (tab === 'Post Variance' && this.isBranchReconType(this.selectedReconType)) {
        await this.computeBranchVariance();
      } else {
        await this.computeVariance();
      }
      return;
    }
    this.actions = this.transactionActions
    this.updateColumns();

    const hasSource = !!this.selectedSource;
    const hasSearchValue = !!this.currentSearchValue?.trim();

    // If source selected
    if (hasSource) {
      // If search value also exists → use global search
      if (hasSearchValue) {
        this.searchGen(0, this.pageSize, this.currentSearchValue, this.activeTab);
        return;
      }

      // If only source exists → filter by source
      await this.getTransactionsBySource(this.activeTab);
      return;
    }

    // If no source selected → normal behavior
    if (tab.includes('Upload File')) {
      // Only call getHTTUMByFlag for HTTUM-related tabs
      await this.getHTTUMByFlag(this.activeTab);
    } else {
      await this.getTransactionsByStatus(this.activeTab);
    }

    this.buildColumnPreferenceData();
  }

  buildColumnPreferenceData(): any {
    console.log("ColumnReference", this.columnReference)
    console.log("Active Tab", this.activeTab)
    this.columnPreferenceData = {
      id: this.getCreatedStatusClassificationId(this.activeTab),
      email: this.tokenStorageService.getUser().email,
      moduleTypeId: this.selectedModuleTypeId,
      statusClassificationName: this.activeTab,
      // If tableData has at least one row use its keys, otherwise fall back to selectedModuleFields or defaults
      allColumns: ['select', ...(this.tableData && this.tableData[0] ? Object.keys(this.tableData[0]) : (this.selectedModuleFields && this.selectedModuleFields.length ? this.selectedModuleFields : this.defaultColumns))],
      columnPreference: this.columnReference[this.activeTab]  // A list of configured columns... mark this ones as checked
    }
  }

  public async runPostReconLoad(fromInitiateRecon?: boolean, reconCompleted = false) {
    console.log("frominitiaterecon", fromInitiateRecon)
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.loadingRecon = true;
    if (!reconCompleted) {
      await this.checkReconInProgress();
    }
    let canContinue = true;
    if (reconCompleted) {
      this.checkedExists = true;
    } else {
      canContinue = await this.getCheckedExists();
    }

    if (!canContinue) {
      this.loadingRecon = false;

      const isNostros =
        this.normalizeReconTypeValue(this.selectedReconType) === ReconType.NOSTROS;

      if (!isNostros) {
        return;
      }
    }

    await this.getTransactionAnalytics();

    // Reset column tracking for fresh data
    this.columnsInitialized = false;

    // Determine number of GLs in selected module
    this.selectedModuleType = this.moduleTypes.find(
      (module: any) => module.id === this.selectedModuleTypeId
    );

    //If in GL Recon View, GO TO SINGLE GL MODE
    if (!this.isGlReconView && this.selectedModuleType && Array.isArray(this.selectedModuleType?.glMaintenances) && this.selectedModuleType?.glMaintenances?.length > 1) {
      // Show Multi GL Tabs
      this.moduleMode = 'multi-gl';
      //Set Multi GL Mode Tabs and select the first Tab
      this.rebuildTabs()
      if (fromInitiateRecon === undefined) this.onMultiGLTabChange(this.allStatusTabs[0]);
    }
    //Single GL Module (Default) / GL Recon View
    else {
      this.moduleMode = 'single-gl'
      //Single GL Module
      await this.getStatus(0, this.pageSize);
      this.displayedActions = this.actions
      this.rebuildTabs()
      await this.getTablePreferences();
      if (fromInitiateRecon === undefined) this.onTabChange(this.allStatusTabs[0]);
    }
    this.loadingRecon = false
  }

  selectedModuleFields: string[] = [];
  //In Multi GL Mode, parse the columns to the method
  updateColumns(selectedModuleFields?: string[]) {
    // If no fields provided, use the reference
    if (!selectedModuleFields || selectedModuleFields.length === 0) {
      const ref = this.columnReference[this.activeTab];
      // Prefer columnReference if it has values, otherwise fall back to defaults
      selectedModuleFields = (Array.isArray(ref) && ref.length > 0) ? ref : (this.defaultColumns ?? []);
    }

    this.selectedModuleFields = [...selectedModuleFields]; // Create a new array instead of reference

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
    this.selectedReconType = this.normalizeReconTypeValue(value);

    // Reset dependent fields so stale module/session data is cleared
    this.dateForm.patchValue({ moduleTypeId: '', sessionId: '', branchCode: '' }, { emitEvent: false });
    this.selectedModuleType = null;
    this.selectedModuleTypeId = null;
    this.selectedSessionId = 0;
    this.selectedBranchCode = null;
    this.branches = [];
    this.filteredBranches = [this.allBranchesOption];
    this.branchSearchControl.setValue(this.allBranchesOption, { emitEvent: false });
    this.sessions = [];
    this.moduleTypes = [];
    this.filteredModuleTypes = [];
    this.resetUIForNewSelection();
    this.buildCards();
    this.setDefaultCards();
    this.runPostReconLoad();

    // Reload modules filtered by this recon type
    const enumKey = this.getReconTypeEnumKey(this.selectedReconType);
    this.getModules(enumKey);
  }

  initReconDate(proceedOnFileMiss: boolean = false): void {
    this.initiatingRecon = true;

    if (this.moduleMode === 'multi-gl') {
      this.onMultiGLTabChange('Reconciliation');
    }

    const rawDate = this.dateForm.get('reconDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;
    const sessionId = this.dateForm.get('sessionId')?.value;

    const selectedModule = this.moduleTypes.find(m => m.id === moduleTypeId);
    if (selectedModule?.hasSessions && !sessionId) {
      this.initiatingRecon = false;
      this.snackbar.alertError(
        `This module requires a session. Available sessions: ${selectedModule.sessions.map(s => `${s.id}=${s.sessionName}`).join(', ')}`
      );
      return;
    }

    this.startProgressTracking(Number(moduleTypeId), true);
    this.trackingOwnedLocally = true;

    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd');
    this.currentSelectedDate = this.selectedProcessingDate;
    this.selectedModuleTypeId = Number(moduleTypeId);

    if (sessionId) {
      this.selectedSessionId = Number(sessionId);
    }

    const body: InitReconPayload & {proceedOnFileMiss?: boolean;} = {
      moduleTypeId: this.selectedModuleTypeId
    };

    if (this.useDateRange) {
      body.startDate = this._datePipe.transform(this.dateForm.value.startDate, 'yyyy-MM-dd')!;
      body.endDate = this._datePipe.transform(this.dateForm.value.endDate, 'yyyy-MM-dd')!;

      // Keep the selected processing date as the end date for
      // downstream analytics/navigation.
      this.selectedProcessingDate = body.endDate;
      this.currentSelectedDate = body.endDate;
    } else {
      body.reconDate = this._datePipe.transform(this.dateForm.value.reconDate, 'yyyy-MM-dd')!;
      this.selectedProcessingDate = body.reconDate;
      this.currentSelectedDate = body.reconDate;
    }

    if (selectedModule?.hasSessions && this.selectedSessionId) {
      body.sessionId = this.selectedSessionId;
    }

    if (proceedOnFileMiss) {
      body.proceedOnFileMiss = true;
    }

    this.reconService.initReconDate(body).subscribe({
      next: async (response: any) => {
        this.stopProgressTracking();

        if (this.isDateMismatchActionRequired(response)) {
          this.initiatingRecon = false;
          this.trackingOwnedLocally = false;
          this.openDateMismatchDialog(response);
          return;
        }

        // Intercept FILE_MISSING_ACTION_REQUIRED (HTTP 202) first — it carries the
        // authoritative list of which files are actually missing. shouldPromptForFileDownload()
        // matches on generic wording like "file" and would otherwise intercept this same
        // response first and show every configured file source instead of just the missing one(s).
        if (response?.status === 'FILE_MISSING_ACTION_REQUIRED') {
          this.initiatingRecon = false;
          this.trackingOwnedLocally = false;
          this.openFileMissingDialog(response);
          return;
        }

        if (this.shouldPromptForFileDownload(response)) {
          this.initiatingRecon = false;
          this.trackingOwnedLocally = false;
          this.openMissingFilesDownloadDialog(response);
          return;
        }

        // Keep showing "Processing..." through the refresh instead of flipping to the
        // dots-only loading state and back — go straight from Processing to Done.
        await this.runPostReconLoad();
        this.initiatingRecon = false;
        this.trackingOwnedLocally = false;
        this.openResponseMessageDialog({
          statusCode: response?.statusCode,
          status: response?.status,
          message: response?.message || 'Reconciliation initiated successfully'
        });
      },
      error: (err) => {
        this.initiatingRecon = false;
        this.trackingOwnedLocally = false;
        this.stopProgressTracking();
        console.error('Recon initiation error:', err);

        const errBody = err?.error || err;
        if (this.isDateMismatchActionRequired(errBody)) {
          this.openDateMismatchDialog(errBody);
          return;
        }

        if (errBody?.status === 'FILE_MISSING_ACTION_REQUIRED') {
          this.initiatingRecon = false;
          this.trackingOwnedLocally = false;
          this.openFileMissingDialog(errBody);
          return;
        }

        if (this.shouldPromptForFileDownload(errBody)) {
          this.initiatingRecon = false;
          this.trackingOwnedLocally = false;
          this.openMissingFilesDownloadDialog(errBody);
          return;
        }

        this.openResponseMessageDialog({
          statusCode: errBody?.statusCode || err?.status,
          status: errBody?.status,
          message: errBody?.message || err?.message || 'Failed to initiate reconciliation'
        });
      }
    });
  }

  private isDateMismatchActionRequired(responseBody: any): boolean {
    return responseBody?.status === 'DATE_MISMATCH_ACTION_REQUIRED'
      || responseBody?.entity?.status === 'DATE_MISMATCH_ACTION_REQUIRED';
  }

  dateDecison(params: { moduleTypeId: any; proceed: boolean }) {
    return this.reconService.dateDecison(params);
  }

  private openDateMismatchDialog(responseBody: any): void {
    const dialogRef = this.dialog.open(DateMismatchDialogComponent, {
      disableClose: true,
      width: '520px',
      maxWidth: '90vw',
      data: {
        message: responseBody?.message || 'Core transaction dates do not match the recon date. Do you wish to proceed regardless?',
        actions: responseBody?.entity?.actions
      }
    });

    dialogRef.afterClosed().pipe(take(1)).subscribe((proceed: boolean | undefined) => {
      if (typeof proceed === 'boolean') {
        this.dateDecison({ moduleTypeId: this.selectedModuleTypeId, proceed })
          .pipe(take(1))
          .subscribe({
            next: async (decisionResponse: any) => {
              this.initiatingRecon = false;
              this.trackingOwnedLocally = false;

              if (proceed && decisionResponse?.statusCode === 200) {
                this.checkedExists = true;
                try {
                  await this.runPostReconLoad(undefined, true);
                } catch (error) {
                  console.error('Failed to refresh dashboard after date decision:', error);
                  this.loadingRecon = false;
                  this.snackbar.alertError(
                    'Reconciliation completed, but the dashboard data could not be refreshed'
                  );
                }
              }

              this.openResponseMessageDialog({
                statusCode: decisionResponse?.statusCode,
                status: decisionResponse?.status,
                message: decisionResponse?.message || 'Reconciliation decision submitted'
              });
            },
            error: (error) => {
              this.initiatingRecon = false;
              this.trackingOwnedLocally = false;
              this.openResponseMessageDialog({
                statusCode: error?.error?.statusCode || error?.status,
                status: error?.error?.status,
                message: error?.error?.message || error?.message || 'Failed to submit reconciliation decision'
              });
            }
          });
      }
    });
  }

  /** Fills the initiate button itself as a progress bar while a run is in flight. */
  initiateButtonBackground(): string {
    if (!this.initiatingRecon) {
      return '#2A5CAA';
    }
    return `linear-gradient(to right, #1e4a8f ${this.displayedProgressPercentage}%, #2A5CAA ${this.displayedProgressPercentage}%)`;
  }

  private startProgressTracking(moduleTypeId: number, isNewRun: boolean = false): void {
    this.initiationProgress = null;
    this.displayedProgressPercentage = 0;
    this.awaitingFreshProgress = isNewRun;
    this.stopProgressTracking();
    this.startProgressAnimation();

    this.reconService.getReconProgress(moduleTypeId)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (progress) => this.applyProgressUpdate(progress),
        error: () => {}
      });

    this.progressClient = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws`),
      reconnectDelay: 2000,
      onConnect: () => {
        this.progressClient?.subscribe(`/topic/recon-progress/${moduleTypeId}`, (msg: IMessage) => {
          this.applyProgressUpdate(JSON.parse(msg.body));
        });
      }
    });
    this.progressClient.activate();
  }

  private applyProgressUpdate(progress: any): void {
    if (!progress || progress.stage === 'Not started') {
      return;
    }
    if (this.awaitingFreshProgress) {
      if (progress.status === 'COMPLETED' || progress.status === 'FAILED') {
        // Our own run's start() hasn't landed yet — this terminal snapshot can only be leftover
        // from the previous run for this module. Drop it instead of flashing "done".
        return;
      }
      this.awaitingFreshProgress = false;
    }
    this.initiationProgress = progress;
    if (progress.status === 'COMPLETED' || progress.status === 'FAILED') {
      // Let the fill finish sweeping to 100% (or wherever it stalled, for FAILED) instead of
      // freezing mid-ramp when tracking stops.
      this.displayedProgressPercentage = progress.status === 'COMPLETED' ? 100 : progress.percentage;
      this.stopProgressTracking();
      // For a run resumed via checkReconInProgress() (not the local initReconDate() call),
      // this is the only signal that it finished — flip the button state and refresh so the
      // completed/failed result actually shows instead of leaving it stuck on "Initiating".
      // A locally-owned run (trackingOwnedLocally) is closed out solely by initReconDate()'s
      // own POST response, so back off here to avoid racing it.
      if (this.initiatingRecon && !this.trackingOwnedLocally) {
        this.initiatingRecon = false;
        this.runPostReconLoad();
      }
    }
  }

  // Ramps displayedProgressPercentage toward whatever the latest real percentage is, instead
  // of snapping straight to it on every checkpoint — bigger steps while far from the target,
  // settling in as it gets close, so the fill always looks like it's "building up".
  private startProgressAnimation(): void {
    this.stopProgressAnimation();
    this.progressAnimationTimer = setInterval(() => {
      const target = this.initiationProgress?.percentage || 0;
      if (this.displayedProgressPercentage < target) {
        const gap = target - this.displayedProgressPercentage;
        const step = Math.max(1, Math.round(gap * 0.15));
        this.displayedProgressPercentage = Math.min(target, this.displayedProgressPercentage + step);
      }
    }, 40);
  }

  private stopProgressAnimation(): void {
    if (this.progressAnimationTimer) {
      clearInterval(this.progressAnimationTimer);
      this.progressAnimationTimer = undefined;
    }
  }

  private stopProgressTracking(): void {
    if (this.progressClient?.active) {
      this.progressClient.deactivate();
    }
    this.progressClient = undefined;
    this.stopProgressAnimation();
  }

  private openResponseMessageDialog(responseBody: {statusCode?: number; status?: string; message: string; }): void {
    const isSuccess =
      (responseBody.statusCode !== undefined &&
        responseBody.statusCode >= 200 &&
        responseBody.statusCode < 300) ||
      responseBody.status === 'RANGE_RECON_COMPLETED';

    this.dialog.open(NotificationDialogComponent, {
      disableClose: true,
      width: isSuccess ? '600px' : '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      autoFocus: false,
      panelClass: 'notification-dialog-panel',
      data: {
        title: isSuccess
          ? 'Reconciliation Status'
          : 'Reconciliation Failed',

        message: `
          <div class="space-y-3 mt-2">
            <span class="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide
              ${isSuccess
                ? 'border border-green-200 bg-green-50 text-green-700'
                : 'border border-red-200 bg-red-50 text-red-700'}">
              Status Code: ${responseBody.statusCode || responseBody.status}
            </span>

            <p class="text-sm text-gray-700 leading-relaxed mt-3">
              ${responseBody.message}
            </p>
          </div>
        `,
        confirmText: 'OK',
        hideCancel: false,
        isWarning: isSuccess
      }
    });
  }


  // Add this property to the component class
  private fileSourcesData: any[] = [];

  // Modify the shouldPromptForFileDownload method
  private shouldPromptForFileDownload(responseBody: any): boolean {
    const message = (responseBody?.message || '')
      .toString()
      .toLowerCase()
      .trim();

    if (!message) {
      return false;
    }

    const containsFileMissing =
      message.includes('file missing') ||
      message.includes('files missing') ||
      message.includes('missing file') ||
      message.includes('missing files') ||
      message.includes('File not found') ||
      message.includes('file not found') ||
      message.includes('File') ||
      message.includes('file');

    const containsReconDate =
      message.includes('recon date') ||
      message.includes('reconciliation date');

    const containsNotFound =
      message.includes('not found for date') ||
      message.includes('not found') ||
      message.includes('no file found');

    // Also check for specific source type messages
    const containsSourceType = Object.values(SourceCategory).some(type => 
      message.includes(type.toLowerCase())
    );

    return containsFileMissing || (containsReconDate && containsNotFound) || containsSourceType;
  }

  // Modify the openMissingFilesDownloadDialog method
  private openMissingFilesDownloadDialog(responseBody: any): void {
    const sourceType = this.resolveMoveFilesSourceType(responseBody);
    const sourceLocationId = responseBody?.sourceLocationId || responseBody?.sourceLocation || responseBody?.sourceId;
      
    // Show loading state
    this.isLoading = true;
      
    // Load file sources first, then open dialog
    this.loadFileSourcesBeforeDialog(responseBody, sourceType, sourceLocationId);
  }

  private loadFileSourcesBeforeDialog(responseBody: any, sourceType: string, sourceLocationId: number): void {
    this.reconService.getAllFileSources(0, 1000, 'id', 'desc')
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res: any) => {
          this.isLoading = false;
          const rawData = res.result?.data || res.result?.content || [];
          
          this.fileSourcesData = rawData.map((item: any) => ({
            ...item,
            reconFileConfig: item.reconFileConfig,
            reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
            reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
            sourceType: item.sourceType ?? "N/A",
            configSourceType: item.reconFileConfig?.sourceType ?? "N/A",
            glId: item?.reconFileConfig?.glMaintenance?.id ?? "N/A",
            status: item.status === true || item.status === false ? item.status : false,
          }));
          
          this.fileSources = this.fileSourcesData;
          
          // Get matching sources for the current module, filtered by source types from error
          const errorSourceTypes = this.extractSourceTypesFromError(responseBody);
          const matchingSources = this.getMatchingFileSources(errorSourceTypes);
          
          // Open dialog with matching sources
          this.openMissingFilesDialogWithSources(responseBody, sourceType, sourceLocationId, matchingSources);
        },
        error: (err) => {
          this.isLoading = false;
          console.error('Error loading file sources:', err);
          this.openMissingFilesDialogWithSources(responseBody, sourceType, sourceLocationId, []);
        }
      });
  }

  // Helper method to extract multiple source types from error response
  private extractSourceTypesFromError(responseBody: any): string[] {
    const message = responseBody?.message || '';
    if (!message) return [];

    const foundTypes = new Set<string>();
    const validTypes = Object.values(SourceCategory).map(t => t.toUpperCase());

    // Check each source type with patterns
    for (const type of validTypes) {
      const patterns = [
        `${type} FILE MISSING`,
        `${type} FILES MISSING`,
        `${type}: FILE MISSING`,
        `${type}: FILES MISSING`,
        `${type} FILE NOT FOUND`,
        `${type} FILES NOT FOUND`,
        `${type} Files not found`,
        `${type} files not found`,
        `${type} File not found`,
        `${type} file not found`,
      ];
      
      if (patterns.some(pattern => message.toUpperCase().includes(pattern))) {
        foundTypes.add(type);
      }
    }

    // If nothing found, try word boundary matching
    if (foundTypes.size === 0) {
      const regex = new RegExp(`\\b(${validTypes.join('|')})\\b`, 'gi');
      const matches = message.match(regex);
      if (matches) {
        matches.forEach(m => foundTypes.add(m.toUpperCase()));
      }
    }

    return Array.from(foundTypes);
  }

  private resolveMoveFilesSourceType(responseBody: any): string {
    // First, try to get the source type from the error message
    const errorSourceTypes = this.extractSourceTypesFromError(responseBody);
    if (errorSourceTypes && errorSourceTypes.length > 0) {
      return errorSourceTypes[0]; // Return the first found type
    }
    
    // Then try the regular fields
    const rawSourceType = responseBody?.sourceType || 
                          responseBody?.sourceTypeName || 
                          responseBody?.fileSourceType || 
                          responseBody?.source || '';
    
    if (typeof rawSourceType === 'string' && rawSourceType.trim()) {
      return rawSourceType.trim().toUpperCase();
    }

    return 'SFTP';
  }

  private openMissingFilesDialogWithSources(responseBody: any, sourceType: string, sourceLocationId: number, matchingSources: any[]): void {
    // Extract the source type to filter by
    const filterSourceType = this.extractSourceTypesFromError(responseBody);
    
    const dialogRef = this.dialog.open(MissingFilesSftpComponent, {
      disableClose: true,
      width: '700px',
      maxWidth: '90vw',
      panelClass: 'missing-files-dialog',
      data: {
        title: 'Reconciliation Failed',
        message: responseBody?.message || 'No data found in files',
        defaultDate: this.selectedProcessingDate,
        sourceType: sourceType,
        sourceLocationId: sourceLocationId,
        matchingSources: matchingSources,
        moduleName: this.selectedModuleType?.name,
        canInitiate: false,
        filterSourceType: filterSourceType // Pass the filter
      }
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if(result.confirmed === true) {
        this.initReconDate(true);
      } 
    });
  }

  // getMatchingFileSources() reads this.fileSourcesData, which loadFileSourcesSync() only
  // populates asynchronously (fire-and-forget) — callers that need the data before matching
  // must await this instead, otherwise matching runs against an empty array.
  private async ensureFileSourcesLoaded(): Promise<void> {
    if (this.fileSourcesData.length > 0) {
      return;
    }
    try {
      const res: any = await firstValueFrom(
        this.reconService.getAllFileSources(0, 1000, 'id', 'desc').pipe(takeUntil(this.subject))
      );
      const rawData = res.result?.data || res.result?.content || [];
      this.fileSourcesData = rawData.map((item: any) => ({
        ...item,
        reconFileConfig: item.reconFileConfig,
        reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
        reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
        sourceType: item.sourceType ?? "N/A",
        configSourceType: item.reconFileConfig?.sourceType ?? "N/A",
        glId: item?.reconFileConfig?.glMaintenance?.id ?? "N/A",
        status: item.status === true || item.status === false ? item.status : false,
      }));
    } catch (err) {
      console.error('Error loading file sources:', err);
    }
  }

  private async openFileMissingDialog(responseBody: any): Promise<void> {
    const missingFiles: { missingFile: string; glMaintenanceId?: number; glName?: string }[] = responseBody.missingFiles || [];
    const missingCount: number = responseBody.missingCount ?? missingFiles.length;

    await this.ensureFileSourcesLoaded();

    // Extract source types from the error message
    const filterSourceTypes = this.extractSourceTypesFromError(responseBody);

    // Get matching file sources for the current module, then narrow down to only the
    // ones the backend actually reported missing — not every configured source of that type.
    const matchingSources = this.filterSourcesToMissing(
      this.getMatchingFileSources(filterSourceTypes),
      missingFiles
    );

    // Build a more detailed missing files list with file info
    const missingFilesWithDetails = missingFiles.map((file: any) => {
      // Try to extract file name and source type from the missing file string
      const filePath = file.missingFile || file.fileName || file.path || '';
      const fileName = filePath.split('/').pop() || filePath;
      const fileExt = fileName.split('.').pop()?.toLowerCase() || '';
      
      // Determine if this is likely a file or folder based on extension
      const isFile = ['txt', 'csv', 'xlsx', 'xls', 'pdf', 'zip'].includes(fileExt) || 
                    filePath.includes('.') || 
                    file.isFile === true;
      
      return {
        fileName: fileName,
        fullPath: filePath,
        isFile: isFile,
        sourceType: file.sourceType || filterSourceTypes[0] || 'SFTP',
        size: file.size || null,
        modifiedDate: file.modifiedDate || null
      };
    });

    // If we have matching sources, use the MissingFilesDialogComponent
    const dialogRef = this.dialog.open(MissingFilesDialogComponent, {
      disableClose: true,
      width: '700px',
      maxWidth: '90vw',
      panelClass: 'missing-files-dialog',
      data: {
        title: 'Missing Reconciliation File',
        message: this.buildMissingFilesMessage(responseBody, missingFilesWithDetails, missingCount),
        defaultDate: this.selectedProcessingDate,
        sourceType: filterSourceTypes[0] || 'SFTP',
        sourceLocationId: responseBody?.sourceLocationId || responseBody?.sourceLocation || responseBody?.sourceId,
        matchingSources: matchingSources,
        moduleName: this.selectedModuleType?.name,
        canInitiate: false,
        filterSourceTypes: filterSourceTypes,
        missingFiles: missingFilesWithDetails // Pass the detailed missing files
      }
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (result && result.confirmed === true) {
        // User proceeded after downloading files
        this.initReconDate(true);
      } else if (result && result.confirmed === false) {
        // User clicked Investigate (Cancel)
        this.router.navigate(['/users/reconciliation-dashboard']);
      }
    });
  }

  /**
   * Builds the HTML message for the missing files dialog
   */
  private buildMissingFilesMessage(responseBody: any, missingFiles: any[], missingCount: number): string {
    let filesListHtml = '';
    
    if (missingFiles && missingFiles.length > 0) {
      // Create a detailed table-like list with file info
      filesListHtml = missingFiles.map(f => `
        <li class="missing-file-item" style="display: flex; justify-content: space-between; align-items: center; padding: 6px 8px; border-bottom: 1px solid #f3f4f6; gap: 12px; flex-wrap: wrap;">
          <div style="display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;">
            <span style="font-size: 14px; color: #dc2626;">📄</span>
            <span style="font-weight: 500; color: #1f2937; word-break: break-all; font-size: 13px;">${f.fileName || f.fullPath}</span>
            ${f.isFile ? '<span style="font-size: 10px; background: #dbeafe; color: #1e40af; padding: 1px 8px; border-radius: 12px; white-space: nowrap;">FILE</span>' : ''}
            ${f.sourceType ? `<span style="font-size: 10px; background: #fef3c7; color: #92400e; padding: 1px 8px; border-radius: 12px; white-space: nowrap;">${f.sourceType}</span>` : ''}
            ${f.size ? `<span style="font-size: 11px; color: #6b7280; white-space: nowrap;">${this.formatFileSize(f.size)}</span>` : ''}
          </div>
          <div style="display: flex; gap: 6px; flex-shrink: 0;">
            <span style="font-size: 10px; color: #ef4444; background: #fee2e2; padding: 1px 10px; border-radius: 12px; white-space: nowrap;">MISSING</span>
          </div>
        </li>
      `).join('');
    } else {
      filesListHtml = '<li style="color: #6b7280; font-size: 13px; padding: 8px 0;">No specific files listed</li>';
    }

    return `
      <div class="space-y-3 mt-2">
        <span class="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-amber-700">
          ${(responseBody.status || '').replace(/_/g, ' ')}
        </span>
        <p class="text-sm text-gray-700 leading-relaxed">${responseBody.message}</p>
        
        <!-- Missing Files List with Download Options -->
        <div class="rounded-lg border border-red-100 bg-red-50 px-4 py-3">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px;">
            <p class="text-[11px] font-semibold uppercase tracking-wide text-red-500">
              Missing File${missingCount !== 1 ? 's' : ''} (${missingCount})
            </p>
          </div>
          <ul style="margin: 0; padding-left: 0; list-style: none; max-height: min(45vh, 360px); overflow-y: auto; overflow-x: auto;">
            ${filesListHtml}
          </ul>
        </div>
      </div>
    `;
  }

  private formatFileSize(bytes: number | null): string {
    if (!bytes) return '';
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(1024));
    return parseFloat((bytes / Math.pow(1024, i)).toFixed(1)) + ' ' + sizes[i];
  }

  async getCheckedExists(): Promise<boolean> {
    this.checkedExists = false;

    let params = new HttpParams()
      .set('reconDate', this.selectedProcessingDate)
      .set('moduleTypeId', this.selectedModuleTypeId);
    params = this.appendSessionParam(params);

    try {
      const response = await firstValueFrom(
        this.reconService.checkExists(params)
          .pipe(takeUntil(this.subject))
      )

      const responseMessage = response?.message?.toString().trim().toLowerCase();
      const exists = responseMessage === 'true' || responseMessage?.includes('true');
      this.checkedExists = exists;

      if (!exists) {
        this.resetAnalytics();
        this.tableData = [];
        this.displayedActions = [];
        this.selectedModuleFields = [];
        // Ensure table headers remain visible even when no rows exist by falling
        // back to the default column set instead of clearing displayedColumns.
        this.updateColumns();
        this.buildCards();
        this.snackbar.alertSuccess('No reconciliation has been initiated for the selected date');
        return false;
      }

      if (this.checkedExists && this.isBranchReconType(this.selectedReconType) && this.selectedModuleTypeId && this.branches.length === 0) {
        this.loadBranchesForModule(this.selectedModuleTypeId);
      }

      return true;
    } catch (error) {
      this.checkedExists = false;
      this.snackbar.alertError('The recon for this date has not been initiated');
      return false;
    }
  }

  /**
   * Checks recon_mgt for the selected module/date/session and resumes progress tracking if a
   * run is already IN_PROGRESS — e.g. started from another tab/session, or left running while
   * navigating away and back — instead of showing the button as idle. Runs unconditionally on
   * every date/module switch (not just when idle) so that switching AWAY from a date whose run
   * is still being tracked correctly tears down that stale polling instead of leaving the
   * button stuck on "Initiating" for a date the user is no longer looking at.
   */
  private async checkReconInProgress(): Promise<void> {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    let params = new HttpParams()
      .set('reconDate', this.selectedProcessingDate)
      .set('moduleTypeId', this.selectedModuleTypeId);
    params = this.appendSessionParam(params);

    try {
      const response = await firstValueFrom(
        this.reconService.getReconMgtStatus(params)
          .pipe(takeUntil(this.subject))
      );

      if (response?.status === 'IN_PROGRESS') {
        this.initiatingRecon = true;
        this.trackingOwnedLocally = false;
        this.startProgressTracking(this.selectedModuleTypeId);
      } else if (!this.trackingOwnedLocally) {
        this.stopProgressTracking();
        this.initiatingRecon = false;
      }
    } catch {
      // No status recorded / request failed — treat as not in progress. A locally-owned run
      // (mid-wrap-up after initReconDate()'s own POST resolved) is left alone either way.
      if (!this.trackingOwnedLocally) {
        this.stopProgressTracking();
        this.initiatingRecon = false;
      }
    }
  }

  multiGLModuleAnalytics: any[] = [];

  async getTransactionAnalytics(): Promise<void> {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    let params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('moduleId', this.selectedModuleTypeId);
    params = this.appendSessionParam(params);
    params = this.appendglMaintenanceId(params);
    params = this.appendDateRangeParam(params);

    try {
      const res = await firstValueFrom(
        (this.isBranchFilterApplied()
          ? this.reconService.getBranchTransactionAnalytics(this.appendBranchCodeParam(params))
          : this.reconService.getTransactionAnalytics(params))
          .pipe(takeUntil(this.subject))
      );

      const analytics = res?.entity?.mode === 'module_aggregate'
        ? res?.entity?.aggregate
        : res?.entity?.glBreakdown?.[0];

      this.branchVarianceBreakdown = (res?.entity?.glBreakdown ?? [])
        .flatMap((gl: any) => gl.varianceBreakdown ?? []);

      this.multiGLModuleAnalytics = Array.isArray(res?.entity?.glBreakdown)
        ? res.entity.glBreakdown
        : [];

      // Set total elements for multi-GL mode from the glBreakdown array length
      if (this.multiGLMode() && this.multiGLModuleAnalytics.length > 0) {
        this.totalElements = this.multiGLModuleAnalytics.length;
      }

      if (!analytics) {
        this.resetAnalytics();
        this.buildCards();
        return;
      }

      const distinctStatuses = Object.keys(analytics?.statusBreakdown ?? {}) || [];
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

      this.buildCards();
    } catch (error) {
      console.error('Error fetching transaction analytics', error);
      this.resetAnalytics();
      this.multiGLModuleAnalytics = [];
      this.buildCards();
    }
  }

  public resetAnalytics() {
    this.latestStatusBreakdown = {};
    this.statuses = [];
    this.allRecords = 0;
    this.matchedRecords = 0;
    this.manualRecords = 0;
  }

  async getTablePreferences() {
    try {
      //Do HTTP Request and await response
      const response = await firstValueFrom(
        this.reconciliationService
          .searchTablePreference({ moduleId: this.selectedModuleTypeId })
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

    }
  }

  onColumnsChanged(event: any) {
    const oldColumnRef = { ...this.columnReference }
    console.log("Columns Changed Event",event)
    this.columnReference = { ...this.columnReference, [this.activeTab]: [...event] }
    console.log("Updated Columns Order",this.columnReference)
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
      this.statuses = response?.entity?.data.filter((statusClass: any) => statusClass.status === 'ACTIVE')
        .map((item: any) => {
          const normalized = this.normalizeStatus(item.statusName);
          // Check if this is the exceptions status
          if (item.statusName.toLowerCase() === 'exception' ||
            item.statusName.toLowerCase() === 'exceptions') {
            this.exceptionsStatusKey = item.statusName; // Store the original status name
          }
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
  async getTransactionsByStatus(status: string, customStatus?: string) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const statusValue = customStatus || this.defaultTabsStatus(status);

    this.isLoading = true;
    let params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('status', statusValue)
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString())
      .set('status', statusValue)
      .set('moduleId', this.selectedModuleTypeId)
    params = this.appendSessionParam(params);
    params = this.appendglMaintenanceId(params);
    params = this.appendDateRangeParam(params);
    try {
      const response = await firstValueFrom(
        (this.isBranchFilterApplied()
          ? this.reconService.getBranchTransactionsByStatus(this.appendBranchCodeParam(params))
          : this.reconService.getByStatus(params))
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;
      this.isLoading = false;
    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    } finally {

    }
  }

  async getHTTUMByFlag(status: string) {
    if (!status || !status.includes('Upload File')) {
      return;
    }

    this.isLoading = true;
    let params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('verifiedFlag', this.defaultTabsStatus(status))
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString())
      .set('moduleId', this.selectedModuleTypeId)
    params = this.appendSessionParam(params);
    params = this.appendglMaintenanceId(params);
    try {
      const response = await firstValueFrom(
        this.reconService.fetchHTTUMTransactions(params)
          .pipe(takeUntil(this.subject))
      )
      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;
      this.isLoading = false;
    } catch (error) {
      console.error("Error", error);
      this.isLoading = false;
    }
  }

  async getTransactionsBySource(status: string) {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId || !this.selectedSource) {
      return;
    }

    this.isLoading = true;
    let params = new HttpParams()
      .set('date', this.selectedProcessingDate)
      .set('status', this.defaultTabsStatus(status))
      .set('sourceType', this.selectedSource)
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString())
      .set('moduleId', this.selectedModuleTypeId)
    params = this.appendSessionParam(params)
    params = this.appendglMaintenanceId(params)

    try {
      const response = await firstValueFrom(
        (this.isBranchFilterApplied()
          ? this.reconService.getBranchTransactionsBySource(this.appendBranchCodeParam(params))
          : this.reconService.getBySource(params))
          .pipe(takeUntil(this.subject))
      )

      const rows = response?.entity?.content ?? [];
      this.tableData = rows;
      this.totalElements = response?.entity?.totalElements ?? 0;
      this.isLoading = false;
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
      ...this.getTotalCardDefinition(),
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
      ...this.getTotalCardDefinition(),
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
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;

    // For multi-GL mode, keep the table input and fetch size aligned.
    if (this.moduleMode !== 'single-gl') {
      this.size = event.pageSize;
    }

    if (this.moduleMode === 'single-gl') {
      this.fetchDataForCurrentTab();
    } else {
      this.getMultiGLData();
    }
  }

  private async fetchDataForCurrentTab(): Promise<void> {
    const hasSource = !!this.selectedSource;
    const hasSearchValue = !!this.currentSearchValue?.trim();

    if (hasSource) {
      if (hasSearchValue) {
        this.searchGen(this.currentPage, this.pageSize, this.currentSearchValue, this.activeTab);
      } else {
        await this.getTransactionsBySource(this.activeTab);
      }
    } else {
      if (this.activeTab.includes('Upload File')) {
        await this.getHTTUMByFlag(this.activeTab);
      } else {
        await this.getTransactionsByStatus(this.activeTab);
      }
    }
  }

  handleCardClick(card: Card): void {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      this.snackbar.alertError('Please select module, recon and date first');
      return;
    }

    if (card.statusKey) {
      this.generateExcelReport(card);
    } else {
      this.openSummaryPreview(card);
    }
  }

  openSummaryPreview(card: Card): void {
    this.isLoading = true;
    let params = new HttpParams()
      .set("reconDate", this.selectedProcessingDate)
      .set("moduleTypeId", this.selectedModuleTypeId)
    params = this.appendSessionParam(params);
    params = this.appendBranchCodeParam(params);

    this.reconService.getSummaryPreviewValues(params).subscribe({
      next: (rows) => {
        this.isLoading = false;
        const previewDialogRef = this.dialog.open(SummaryPreviewDialogComponent, {
          width: '900px',
          maxWidth: '95vw',
          data: {
            rows: rows || [],
            moduleName: this.getSelectedModuleName(),
            reconDate: this.selectedProcessingDate,
            glMaintenances: this.selectedModuleType?.glMaintenances || [],
            creditAmortizationEnabled: this.selectedModuleType?.creditAmortizationEnabled,
          }
        });

        previewDialogRef.afterClosed().pipe(take(1)).subscribe((result) => {
          if (result === 'download') {
            this.generateSummaryExcelReport(card, true);
          } else if (result === 'monthly-report') {
            this.generateSummaryExcelReport(card, true, true);
          }
        });
      },
      error: (err) => {
        this.isLoading = false;
        // Preview isn't available for every config (e.g. the legacy matrix layout) —
        // fall back to the direct generate/download flow instead of blocking the user.
        console.warn('Summary preview unavailable, falling back to direct download:', err);
        this.generateSummaryExcelReport(card);
      }
    });
  }

  generateExcelReport(card: Card): void {
    const status = card.statusKey;

    const dialogRef = this.dialog.open(GenerateExcelConfirmDialogComponent, {
      width: '700px',
      disableClose: true,
      data: {
        title: `Generate ${status} Transaction Records Excel`,
        message: `Are you sure you want to generate excel report?`,
        confirmText: 'Generate',
        cancelText: 'Cancel',
      }
    });

    dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(() => {
      this.isLoading = true;
      let params = new HttpParams()
        .set("date", this.selectedProcessingDate)
        .set("moduleId", this.selectedModuleTypeId)
        .set("status", status)
      params = this.appendSessionParam(params)
      params = this.appendglMaintenanceId(params)
      params = this.appendBranchCodeParam(params)

      this.reconService.generateExcelReport(params).subscribe({
        next: (res) => {
          const a = document.createElement("a");
          document.body.appendChild(a);
          const blob: any = new Blob([res.data], {
            type: "octet/stream",
          });
          const url = window.URL.createObjectURL(blob);
          a.href = url;

          //File Name
          if (this.isGlReconView) {
            a.download = `${this.getSelectedModuleName()}_${this.pendingViewState?.glName}_${status}_Report_${this.selectedProcessingDate}.xlsx`;
          } else {
            a.download = `${this.getSelectedModuleName()}_${status}_Report_${this.selectedProcessingDate}.xlsx`;
          }
          a.click();
          window.URL.revokeObjectURL(url);
          this.isLoading = false;
          dialogRef.close(true);
          this.snackbar.alertSuccess("Report generated successfully");
        },
        error: (err) => {
          console.error('Delete failed:', err);
          this.isLoading = false;
          dialogRef.close(true);
          this.snackbar.alertError("Excel File could not be generated");
        }
      });
    });
  }

  generateSummaryExcelReport(card: Card, skipConfirmation: boolean = false, monthlyReport: boolean = false): void {
    if (this.multiGLMode()) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: '700px',
        disableClose: true,
        data: {
          title: `Generate Summary Transaction Records Excel`,
          message: `This module has multiple GLs — choose how to lay out the report.`,
          confirmText: 'Accumulated',
          secondaryConfirmText: 'Per GL',
          cancelText: 'Cancel',
          ...(this.selectedModuleType?.creditAmortizationEnabled ? { tertiaryConfirmText: 'Monthly Report' } : {}),
        }
      });

      dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(() => {
        this.downloadSummaryExcel(dialogRef, 'accumulated');
      });
      dialogRef.componentInstance.secondaryConfirmed.pipe(take(1)).subscribe(() => {
        this.downloadSummaryExcel(dialogRef, 'per_gl');
      });
      dialogRef.componentInstance.tertiaryConfirmed.pipe(take(1)).subscribe(() => {
        this.downloadSummaryExcel(dialogRef, 'accumulated', true);
      });
      return;
    }

    if (skipConfirmation) {
      this.downloadSummaryExcel(null, 'accumulated', monthlyReport);
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '700px',
      disableClose: true,
      data: {
        title: `Generate Summary Transaction Records Excel`,
        message: `Are you sure you want to generate excel report?`,
        confirmText: 'Generate',
        cancelText: 'Cancel',
        ...(this.selectedModuleType?.creditAmortizationEnabled ? { tertiaryConfirmText: 'Monthly Report' } : {}),
      }
    });

    dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(() => {
      this.downloadSummaryExcel(dialogRef, 'accumulated');
    });
    dialogRef.componentInstance.tertiaryConfirmed.pipe(take(1)).subscribe(() => {
      this.downloadSummaryExcel(dialogRef, 'accumulated', true);
    });
  }

  private downloadSummaryExcel(dialogRef: MatDialogRef<ConfirmDialogComponent> | null, layout: 'accumulated' | 'per_gl', monthlyReport: boolean = false): void {
    this.isLoading = true;
    let params = new HttpParams()
      .set("reconDate", this.selectedProcessingDate)
      .set("moduleTypeId", this.selectedModuleTypeId)
      .set("layout", layout)
    params = this.appendSessionParam(params);
    params = this.appendglMaintenanceId(params);
    params = this.appendBranchCodeParam(params);

    if (monthlyReport) {
      params = params.set('monthlyReport', 'true');
    }

    // Only meaningful for a module's configured "Movement Breakdown" sheet (credit
    // amortization) — reuses whatever start date is already picked via the date-range
    // toggle. Every other section of the report still resolves off reconDate alone.
    if (this.selectedModuleType?.creditAmortizationEnabled && this.useDateRange) {
      const startDate = this.dateForm.get('startDate')?.value;
      if (startDate) {
        params = params.set('startDate', this._datePipe.transform(startDate, 'yyyy-MM-dd')!);
      }
    }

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

        //Include GL Name if in GL Recon View
        const branchPrefix = this.selectedBranchCode
          ? `branch_${this.selectedBranchCode}_`
          : "";
        const layoutSuffix = layout === 'per_gl' ? '_PerGL' : '';

        if (this.isGlReconView) {
          a.download = `${branchPrefix}${this.getSelectedModuleName()}_${this.pendingViewState?.glName}_Summary_Report_${this.selectedProcessingDate}.xlsx`;
        } else {
          a.download = `${branchPrefix}${this.getSelectedModuleName()}_Summary_Report${layoutSuffix}_${this.selectedProcessingDate}.xlsx`;
        }
        a.click();
        window.URL.revokeObjectURL(url);
        this.isLoading = false;
        dialogRef?.close(true);
        this.snackbar.alertSuccess("Report generated successfully");
      },
      error: (err) => {
        console.error('Summary report generation failed:', err);
        this.isLoading = false;
        dialogRef?.close(true);
        this.snackbar.alertError("Excel File could not be generated");
      }
    });
  }

  viewTransactionProfile(row: any) {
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

  viewVarianceProfile(varianceDetails: any) {
    if (varianceDetails == null) return
    const dialogRef = this.dialog.open(VarianceProfileComponent, {
      width: '75vw',
      height: '95vh',
      data: varianceDetails
    })

    dialogRef.afterClosed().subscribe(result => {
      console.log('Dialog closed', result);
    });
  }

  setDefaultCards(): void {
    this.cardList = this.moduleCards['default']();
    this.distributeCards();
  }

  private getTotalCardDefinition(): Pick<Card, 'title' | 'subTitle'> {
    const isFloat = this.selectedReconType === 'Float';
    return {
      title: isFloat ? 'Summary' : 'Total Transactions',
      subTitle: isFloat
        ? 'Generate Summary Transactions Records Excel'
        : 'Generate All Transactions Records Excel'
    };
  }

  setTabs(moduleType: string): void {
    this.activeTab = this.allStatusTabs[0];
    this.updateColumns();
  }

  rebuildTabs() {
    if (this.selectedModuleType) {
      const canAccessVariance = this.accessControlService.canAccessResource(Permissions.CHECK_VARIANCE, this.selectedModuleType.id);
      const hasVariance = this.selectedModuleType.varianceCheck && canAccessVariance;
      const hasPostVariance = this.selectedModuleType.postVarianceCheck && canAccessVariance;
      
      // Check if this is a Branch module
      const isBranchModule = this.isBranchReconType(this.selectedReconType);

      if (this.moduleMode === 'single-gl') {
        // Reset columns for single-gl mode
        this.columnsInitialized = false;

        // Get all status names from the fetched statuses
        const statusTabNames = this.statuses.map(status => status.name);

        // Build tabs: Default tabs + dynamically created status tabs
        let tabs = [...this.defaultTabs];

        // Add all status tabs (including exceptions)
        tabs = [...tabs, ...statusTabNames];

        // Add variance/post-variance tabs if enabled && user has access
        this.allStatusTabs = [
          ...(hasVariance && !isBranchModule ? ['Variance'] : []), // Hide Variance tab for branch modules
          ...tabs,
          ...(hasPostVariance  ? ['Post Variance'] : []), // Show Post Variance tab for branch modules
        ];

      } else {
        // Multi-gl mode
        // Reset columns for multi-gl mode
        this.columnsInitialized = false;
        this.reconTabColumns = ['glName', 'glNumber'];

        // For branch modules with postVarianceCheck, only show Post Variance tab (not Variance)
        if (isBranchModule && hasPostVariance) {
          this.allStatusTabs = [
            ...this.multiGLModuleTabs,
            'Post Variance'
          ];
          // Set default tab to Post Variance if this is the first load
          if (!this.selectedMultiGLTab || this.selectedMultiGLTab === 'Variance') {
            this.selectedMultiGLTab = 'Post Variance';
          }
        } else {
          this.allStatusTabs = [
            ...(hasVariance ? ['Variance'] : []),
            ...this.multiGLModuleTabs,
            // ...(hasPostVariance ? ['Post Variance'] : []),
          ];
        }
      }
      this.changeDetector.detectChanges();
    }
  }

  public resetUIForNewSelection(): void {
    this.tableData = [];
    this.totalElements = 0;
    this.resetAnalytics()
  }

  get readableReconDate(): string {
    return this.toReadableDate(this.dateForm?.get('reconDate')?.value);
  }

  get readableStartDate(): string {
    return this.toReadableDate(this.dateForm?.get('startDate')?.value);
  }

  get readableEndDate(): string {
    return this.toReadableDate(this.dateForm?.get('endDate')?.value);
  }

  private toReadableDate(value: string | null | undefined): string {
    if (!value) return '';
    const parts = String(value).split('-');
    if (parts.length !== 3) return '';
    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return '';

    const date = new Date(year, month, day);
    const monthYear = this._datePipe.transform(date, 'MMM yyyy');
    return `${day}${this.getOrdinalSuffix(day)} ${monthYear}`;
  }

  private getOrdinalSuffix(day: number): string {
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  }
  

  onDateChange(event: any): void {
    const rawDate = event.target?.value || event.value;
    if (!rawDate) return;

    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    this.resetUIForNewSelection();
    this.runPostReconLoad();
  }

  onStartDateChange(event: Event): void {
    this.validateDateRangeAndLoad();
  }

  onEndDateChange(event: Event): void {
    this.validateDateRangeAndLoad();
  }

  private validateDateRangeAndLoad(): void {
    const startDate = this.dateForm.get('startDate')?.value;
    const endDate   = this.dateForm.get('endDate')?.value;

    if (!startDate || !endDate) {
      return;
    }

    // Prevent invalid ranges
    if (new Date(startDate) > new Date(endDate)) {
      this.snackbar.alertError('Start Date cannot be later than End Date');
      this.dateForm.get('startDate')?.setValue(null);
      return;
    }

    this.selectedProcessingDate = this._datePipe.transform(
      endDate,
      'yyyy-MM-dd'
    )!;

    this.currentSelectedDate = this.selectedProcessingDate;

    // Only load if a module has already been selected
    if (this.selectedModuleTypeId) {
      this.resetUIForNewSelection();
      this.runPostReconLoad();
    }
  }

  onSessionChange(sessionId: number): void {
    const selectedModule = this.selectedModuleType;
    if (!selectedModule?.hasSessions) {
      return;
    }

    // Find the selected session details
    const selectedSession = this.sessions.find(s => s.id === sessionId);
    this.selectedSessionId = sessionId;

    if (!this.isViewOnlyMode) {
      this.prefillNextReconDate(this.selectedModuleTypeId, sessionId);
    }

    this.resetUIForNewSelection();
    this.runPostReconLoad();
  }

  onModuleTypeChange(moduleTypeId: number) {
    this.selectedModuleTypeId = moduleTypeId;
    const selectedModule = this.moduleTypes.find(m => m.id === moduleTypeId) || null;
    this.selectedModuleType = selectedModule;
    console.log("Selected Module Type:", this.selectedModuleType);
    this.moduleTypeName = selectedModule?.name || '';

    // Range mode is only offered for a subset of recon types — fall back to single-date
    // if the newly selected module doesn't support it, so the toggle's disappearance
    // doesn't leave the date-range panel stranded with no way back.
    if (this.useDateRange && !this.supportsDateRange) {
      this.toggleDateMode();
    }

    // Set the default GL maintenance ID if available
    if (selectedModule?.glMaintenances && selectedModule.glMaintenances.length > 0) {
      // For modules with single GL, automatically select it
      if (selectedModule.glMaintenances.length === 1) {
        this.selectedGlMaintenance = selectedModule.glMaintenances[0];
      } else {
        // For multiple GLs, you might want to set to null and let user select
        this.selectedGlMaintenance = null;
      }
    } else {
      this.selectedGlMaintenance = null;
    }

    // Reset selectedSessionId when module changes
    this.selectedSessionId = 0; // or undefined
    this.selectedBranchCode = null;
    this.branches = [];
    this.filteredBranches = [this.allBranchesOption];
    this.branchSearchControl.setValue(this.allBranchesOption, { emitEvent: false });
    this.dateForm.get('branchCode')?.setValue('', { emitEvent: false });

    // Reset column tracking
    this.columnsInitialized = false;

    //Rest reconTabColumns when module changes
    this.reconTabColumns = ['glName', 'glNumber']

    // Handle sessions
    this.sessions = selectedModule?.hasSessions ? selectedModule.sessions : [];
    if (selectedModule?.hasSessions && this.sessions.length) {
      const firstSessionId = this.sessions[0].id;
      this.dateForm.get('sessionId')?.setValue(firstSessionId);
      this.dateForm.get('sessionId')?.setValidators([Validators.required]);
      this.selectedSessionId = firstSessionId; // Set the selectedSessionId
    } else {
      this.dateForm.get('sessionId')?.setValue(null);
      this.dateForm.get('sessionId')?.clearValidators();
      this.selectedSessionId = 0; // Reset when no sessions
    }
    this.dateForm.get('sessionId')?.updateValueAndValidity();

    if (!this.isViewOnlyMode) {
      this.prefillNextReconDate(
        moduleTypeId,
        selectedModule?.hasSessions ? this.selectedSessionId : undefined
      );
    }

    if (this.isBranchReconType(this.selectedReconType) && moduleTypeId) {
      this.loadBranchesForModule(moduleTypeId);
    }

    this.resetUIForNewSelection();
    this.runPostReconLoad();
  }

  private prefillNextReconDate(moduleTypeId: number, sessionId?: number): void {
    const targetControlName = this.useDateRange ? 'endDate' : 'reconDate';
    this.dateForm.get(targetControlName)?.setValue('', { emitEvent: false });

    this.reconciliationService.getLatestSuccessfulReconDateForInitiation(moduleTypeId, sessionId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          const currentModuleId = Number(this.dateForm.get('moduleTypeId')?.value);
          const currentSessionId = this.dateForm.get('sessionId')?.value;
          if (
            currentModuleId !== Number(moduleTypeId)
            || (sessionId != null && Number(currentSessionId) !== Number(sessionId))
          ) {
            return;
          }

          const lastReconDate = response?.reconDate;
          const nextReconDate = this.getFollowingDate(lastReconDate);
          if (!nextReconDate) {
            return;
          }

          this.dateForm.get(targetControlName)?.setValue(nextReconDate, { emitEvent: false });
          if (!this.useDateRange) {
            this.selectedProcessingDate = nextReconDate;
            this.currentSelectedDate = nextReconDate;
            this.resetUIForNewSelection();
            this.runPostReconLoad();
          }
        },
        error: (error) => {
          console.error('Failed to prefill the next reconciliation date', error);
        }
      });
  }

  private getFollowingDate(value: string | null | undefined): string | null {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return null;
    }

    const [year, month, day] = value.split('-').map(Number);
    const nextDate = new Date(year, month - 1, day);
    if (Number.isNaN(nextDate.getTime())) {
      return null;
    }
    nextDate.setDate(nextDate.getDate() + 1);

    return [
      nextDate.getFullYear(),
      String(nextDate.getMonth() + 1).padStart(2, '0'),
      String(nextDate.getDate()).padStart(2, '0')
    ].join('-');
  }

  onBranchChange(branchCode: string | null): void {
    this.selectedBranchCode = branchCode ? String(branchCode) : null;
    const selectedBranch = this.selectedBranchCode
      ? this.branches.find(branch => branch.branchCode === this.selectedBranchCode) ?? null
      : this.allBranchesOption;
    this.branchSearchControl.setValue(selectedBranch, { emitEvent: false });
    this.currentPage = 0;
    this.resetUIForNewSelection();
    this.runPostReconLoad();
  }

  displayBranch(option: BranchOption | string | null): string {
    if (!option) return '';
    if (typeof option === 'string') return option;
    return option.branchCode ? `${option.name} (${option.branchCode})` : option.name;
  }

  onBranchFocus(): void {
    const currentValue = this.branchSearchControl.value;
    this.filterBranches(typeof currentValue === 'string' ? currentValue : '');
  }

  onBranchInput(searchTerm?: string): void {
    this.filterBranches(searchTerm || '');
  }

  onBranchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.filteredBranches.length > 0) {
      this.onBranchSelected(this.filteredBranches[0]);
      event.preventDefault();
      return;
    }

    const currentValue = this.branchSearchControl.value;
    if (
      typeof currentValue === 'object' &&
      currentValue !== null &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      event.key.length === 1 &&
      /^[a-zA-Z0-9 ]$/.test(event.key)
    ) {
      this.branchSearchControl.setValue('');
    }
  }

  onBranchBlur(): void {
    const currentValue = this.branchSearchControl.value;
    if (!currentValue || typeof currentValue === 'string') {
      const selectedBranch = this.selectedBranchCode
        ? this.branches.find(branch => branch.branchCode === this.selectedBranchCode) ?? this.allBranchesOption
        : this.allBranchesOption;
      this.branchSearchControl.setValue(selectedBranch, { emitEvent: false });
    }
  }

  onBranchSelected(branch: BranchOption | null): void {
    const selectedBranch = branch && branch.branchCode ? branch : null;
    this.branchSearchControl.setValue(selectedBranch ?? this.allBranchesOption, { emitEvent: false });
    this.dateForm.get('branchCode')?.setValue(selectedBranch?.branchCode ?? '', { emitEvent: false });
    this.onBranchChange(selectedBranch?.branchCode ?? null);
  }

  clearBranchFilter(): void {
    this.dateForm.get('branchCode')?.setValue('', { emitEvent: false });
    this.branchSearchControl.setValue(this.allBranchesOption, { emitEvent: false });
    this.filterBranches('');
    this.onBranchChange(null);
  }

  private filterBranches(searchTerm: string): void {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    const matches = this.branches.filter((branch) => {
      if (!normalizedSearch) {
        return true;
      }
      return branch.name.toLowerCase().includes(normalizedSearch)
        || branch.branchCode.toLowerCase().includes(normalizedSearch);
    });

    this.filteredBranches = [this.allBranchesOption, ...matches];
  }

  private loadBranchesForModule(moduleTypeId: number): void {
    this.loadingBranches = true;
    this.reconService.getBranchesByModuleType(moduleTypeId)
      .pipe(
        finalize(() => this.loadingBranches = false),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (rows: any[]) => {
          this.branches = (Array.isArray(rows) ? rows : [])
            .map((branch: any) => ({
              id: Number(branch.id),
              name: String(branch.name || '').trim(),
              branchCode: String(branch.branchCode || '').trim()
            }))
            .filter((branch: BranchOption) => !!branch.branchCode)
            .sort((a, b) => a.name.localeCompare(b.name));
          this.filterBranches('');
          const selectedBranch = this.selectedBranchCode
            ? this.branches.find(branch => branch.branchCode === this.selectedBranchCode) ?? this.allBranchesOption
            : this.allBranchesOption;
          this.branchSearchControl.setValue(selectedBranch, { emitEvent: false });
        },
        error: (error) => {
          this.branches = [];
          this.filteredBranches = [this.allBranchesOption];
          this.branchSearchControl.setValue(this.allBranchesOption, { emitEvent: false });
          const message = error?.error?.message || 'Failed to load branches';
          this.snackbar.alertError(message);
        }
      });
  }

  getCreatedStatusClassificationId(statusName: string): number | null {
    const status = this.columnPreferences.find((status: any) => status.statusClassificationName === statusName)
    return status?.id ?? null
  }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;
    const module = this.moduleTypes.find(m => m.id === selectedId);

    if (!module) return '';

    return module.name.replace(/\s+/g, '_')
  }

  getPageTitle(): string {
    const moduleName = this.selectedModuleType?.name;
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

  getModules(reconType?: string): void {
    //Reset ID if empty
    if (this.moduleTypeName === '') {
      this.dateForm.get('moduleTypeId')?.setValue(null);
    }
    this.loadingModules = true;

    let params = new HttpParams()
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', "moduleName")
      .set('direction', "asc");

    if (reconType) {
      params = params.set('reconType', reconType);
      console.log(`Fetching modules filtered by reconType="${reconType}"`);
    }

    this.reconService
      .fetchModules(params, true).pipe(finalize(() => {
        this.loadingModules = false;
      }),
        takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || [])
            .filter((module: any) => module.status === true && module.processType === 'RECONCILIATION')
            .map((item: any) => ({
              id: item.id,
              name: item.moduleName,
              reconType: item.reconType,
              currency: item.currency,
              glMaintenances: item.glMaintenances,
              glNumberMatchWithStatementAccount: item.glNumberMatchWithStatementAccount,
              varianceCheck: item.varianceCheck,
              postVarianceCheck: item.postVarianceCheck,
              hasSessions: !!item.hasSessions,
              sessions: item.sessions?.map((s: any) => ({
                id: s.id,
                sessionName: s.sessionName,
                sessionOrder: s.sessionOrder
              })) || [],
              creditAmortizationEnabled: !!item.creditAmortizationEnabled
            }));
          this.filteredModuleTypes = [...this.moduleTypes];

          this.applyViewOnlyState();
          this.applyModulePrefillState();
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Error loading modules', err);
          const message = err?.error?.message || err?.message;
          this.snackbar.alertError(message);
          this.isLoading = false;
        }
      });
  }

  checkModulesOnClick() {
    if (this.moduleTypes.length === 0 && !this.loadingModules) {
      this.snackbar.alertError('No modules found for this recon type');
    }
  }

  filterModuleTypes(searchTerm: string): void {
    const normalizedSearch = String(searchTerm || '').trim().toLowerCase();
    this.filteredModuleTypes = !normalizedSearch
      ? [...this.moduleTypes]
      : this.moduleTypes.filter(module =>
          module.name.toLowerCase().includes(normalizedSearch)
        );
  }

  onModuleDropdownOpened(opened: boolean): void {
    if (opened) {
      this.filterModuleTypes('');
    }
  }

  updateSearch(event: any[], status: string) {
    const [page, size, value] = event;
    this.currentSearchValue = value?.trim() || '';

    if (!this.currentSearchValue && this.selectedSource) {
      this.currentPage = page;
      this.pageSize = size;
      this.getTransactionsBySource(status);
      return;
    }

    this.searchGen(page, size, this.currentSearchValue, status);
  }

  searchGen(page, size, value: string, status) {
    this.currentPage = page;
    this.pageSize = size;

    this.isLoading = true;
    let params = new HttpParams()
      .set("date", this.selectedProcessingDate)
      .set("status", this.defaultTabsStatus(status))
      .set("search", value)
      .set("page", this.currentPage.toString())
      .set("size", this.pageSize.toString())
      .set("moduleId", this.selectedModuleTypeId)
    params = this.appendSessionParam(params);
    params = this.appendSourceParam(params);
    params = this.appendglMaintenanceId(params);

    (this.isBranchFilterApplied()
      ? this.reconService.branchGlobalSearch(this.appendBranchCodeParam(params))
      : this.reconService.globalSearch(params))
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          const rows = res?.entity?.content ?? [];
          this.tableData = rows;
          this.totalElements = res?.entity?.totalItems ?? 0;
          this.snackbar.alertSuccess(res.message || 'Search completed successfully');
        },
      });
  }

  onSourceFilterChange(source: string | null) {
    this.selectedSource = source;

    // Required filters check
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    const hasSearchValue = !!this.currentSearchValue?.trim();

    // If cleared (All records selected)
    if (!source) {
      if (hasSearchValue) {
        this.searchGen(0, this.pageSize, this.currentSearchValue, this.activeTab);
      } else {
        this.getTransactionsByStatus(this.activeTab);
        this.getHTTUMByFlag(this.activeTab);
      }
      return;
    }

    if (hasSearchValue) {
      this.searchGen(0, this.pageSize, this.currentSearchValue, this.activeTab);
    } else {
      this.getTransactionsBySource(this.activeTab);
    }
  }

  private getMatchingFileSources(errorResponseSourceTypes?: string[]): FileSourceMatch[] {
    if (!this.selectedModuleType || !this.selectedModuleType.glMaintenances) {
      return [];
    }

    const moduleGlIds = this.selectedModuleType.glMaintenances.map((gl: any) => gl.id);
    
    this.loadFileSourcesSync();
    
    const matches: FileSourceMatch[] = [];
    
    this.fileSourcesData.forEach((source: any) => {
      if (source.reconFileConfig?.glMaintenance?.id) {
        const glId = source.reconFileConfig.glMaintenance.id;
        
        if (moduleGlIds.includes(glId)) {
          // If error response has source types, filter by them
          if (errorResponseSourceTypes && errorResponseSourceTypes.length > 0) {
            const fileSourceType = source.reconFileConfig?.sourceType?.toUpperCase() || '';
            const sourceSourceType = source.sourceType?.toUpperCase() || '';
            const filterTypes = errorResponseSourceTypes.map(t => t.toUpperCase());
            
            // Check if either sourceType matches any filter type
            const matchesFilter = filterTypes.some(filterType => 
              fileSourceType === filterType || sourceSourceType === filterType
            );
            
            if (!matchesFilter) {
              return; // Skip this source
            }
          }
          
          matches.push({
            id: source.id,
            sourceType: source.sourceType || 'SFTP',
            localPath: source.localPath || '',
            remotePath: source.remotePath || '',
            fileName: source.reconFileConfig.fileName || '',
            glMaintenanceId: glId,
            glNumber: source.reconFileConfig.glMaintenance.glNumber || '',
            glName: source.reconFileConfig.glMaintenance.glName || '',
            reconFileConfigId: source.reconFileConfig.id,
            hasDateFormat: source.reconFileConfig?.hasDateFormat === true,
            username: source.username || '',
            configSourceType: source.reconFileConfig?.sourceType || ''
          });
        }
      }
    });
    
    return matches;
  }

  // Narrows a module's configured file sources down to only the ones the backend actually
  // reported missing, matching on GL (when the backend supplied one) plus the source's file
  // name pattern appearing in the missing-file message (e.g. "...Recon file 'Mpesa_222112_' not found...").
  // Falls back to the unfiltered list if nothing matches, so a message-format mismatch never
  // results in an empty dialog.
  private filterSourcesToMissing(
    sources: FileSourceMatch[],
    missingFiles: { missingFile: string; glMaintenanceId?: number }[]
  ): FileSourceMatch[] {
    if (!missingFiles || missingFiles.length === 0) {
      return sources;
    }

    const filtered = sources.filter(source =>
      missingFiles.some(missing => {
        const message = (missing.missingFile || '').toString();
        const glMatches = missing.glMaintenanceId == null || missing.glMaintenanceId === source.glMaintenanceId;
        const patternMatches = !!source.fileName && message.includes(source.fileName);
        return glMatches && patternMatches;
      })
    );

    return filtered.length > 0 ? filtered : sources;
  }

  // Add synchronous method to load file sources
  private loadFileSourcesSync(): void {
    // If we already have the data, don't reload
    if (this.fileSourcesData.length > 0) {
      return;
    }
    
    // Make a synchronous-like call using firstValueFrom
    firstValueFrom(
      this.reconService.getAllFileSources(0, 1000, 'id', 'desc')
        .pipe(takeUntil(this.subject))
    ).then((res: any) => {
      const rawData = res.result?.data || res.result?.content || [];
      this.fileSourcesData = rawData.map((item: any) => ({
        ...item,
        reconFileConfig: item.reconFileConfig,
        reconFileConfigId: item.reconFileConfig?.id ?? "N/A",
        reconFileConfigName: item.reconFileConfig?.fileName ?? "N/A",
        sourceType: item.sourceType ?? "N/A",
        glId: item?.reconFileConfig?.glMaintenance?.id ?? "N/A",
        status: item.status === true || item.status === false ? item.status : false,
      }));
      console.log('Loaded file sources synchronously:', this.fileSourcesData);
    }).catch((err) => {
      console.error('Error loading file sources:', err);
    });
  }

  //MODULE WITH MULTIPLE GLs
  getMultiGLPageTitle(): string {
    if (this.selectedMultiGLTab === 'Variance') {
      return 'Variance Details';
    } else {
      return 'GL Reconciliation'
    }
  }

  getMultiGLTableSubtitle(): string {
    if (this.selectedMultiGLTab === 'Variance') {
      return `${this.selectedModuleType?.currency}`
    } else {
      return `"General Ledgers"`;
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
    this.activeTab = tab;
    this.tableData = [];
    this.reconTable?.selection.clear();
    this.currentPage = 0;
    this.searchTerm = '';

    // Check if this is a Branch module with postVarianceCheck
    const isBranchWithPostVariance = this.isBranchReconType(this.selectedReconType) && 
    this.selectedModuleType?.postVarianceCheck === true;

    if (this.selectedMultiGLTab === 'Variance' || this.selectedMultiGLTab === 'Post Variance') {
      if (isBranchWithPostVariance && this.selectedMultiGLTab === 'Post Variance') {
        // For branch modules, only the Post Variance tab should show branch data
        // Call the branch-specific loader
        await this.computeBranchVariance();
      } else if (isBranchWithPostVariance && this.selectedMultiGLTab === 'Variance') {
        // For branch modules, Variance tab should show regular variance or be disabled
        // If you want to hide variance tab for branch modules, you can skip this
        // Or you can show a message
        this.snackbar.alertInfo('Variance data is available in the Post Variance tab for branch modules');
        this.originalMultiGLData = [];
        this.filteredMultiGLData = [];
        this.totalElements = 0;
        this.tableData = [];
        this.isLoading = false;
      } else {
        await this.computeVariance();
      }
    } else {
      this.getModuleGLs();
    }
  }

  //Variance Details
  async computeVariance() {
    console.log("Selected Processing Date", this.selectedProcessingDate, " Selected Module Type ", this.selectedModuleTypeId)
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }
    this.isLoading = true

    // If module has statementAccNumber display it
    if (this.selectedModuleType?.glNumberMatchWithStatementAccount && !this.varianceTabColumns.includes('statementAccountNumber')) {
      console.log("Module has statementAccNumber, adding to varianceTabColumns")
      this.varianceTabColumns.splice(2, 0, 'statementAccountNumber')
    }

    // Create Variance Table Columns
    this.updateColumns(this.varianceTabColumns)

    console.log("Variance Tab Columns:", this.varianceTabColumns)
    this.displayedActions = []
    this.actions = this.varianceActions

    // Existing variance computation logic for non-branch modules
    if (this.checkedExists) {
      const params = {
        moduleTypeId: this.selectedModuleTypeId,
        date: this.selectedProcessingDate,
        page: this.currentPage,
        size: this.pageSize
      };
      try {
        const response = await firstValueFrom(
          this.reconService.getVariancebyDate(params, true)
            .pipe(takeUntil(this.subject))
        )
        this.isLoading = false
        const rows = response?.entity?.data ?? [];

        // Return all Variance Rows, but if in glReconView, only return variance row for the GL in question
        this.originalMultiGLData = this.isGlReconView ? rows.filter((row: any) => row?.glNumber === this.pendingViewState?.glNumber) : rows
        // Apply search filter
        if (this.searchTerm && this.searchTerm.trim() !== '') {
          const searchLower = this.searchTerm.toLowerCase().trim();
          this.filteredMultiGLData = this.originalMultiGLData.filter(item => {
            return Object.values(item).some(value =>
              value && value.toString().toLowerCase().includes(searchLower)
            );
          });
        } else {
          this.filteredMultiGLData = [...this.originalMultiGLData];
        }
        this.totalElements = response?.entity?.totalElements ?? 0;
        this.applyMultiGLSearchFilter();
      } catch (error) {
        console.error("Error", error);
        this.isLoading = false;
      } finally {
      }
    }
    // If Recon was already done, GET Variance Don't Compute
    else {
      try {
        const params = {
          moduleTypeId: this.selectedModuleTypeId,
          date: this.selectedProcessingDate,
        };
        const response = await firstValueFrom(
          this.reconService.computeVariance(params, true)
            .pipe(takeUntil(this.subject))
        )
        this.isLoading = false
        const rows = response?.entity ?? [];
        this.originalMultiGLData = this.isGlReconView ? rows.filter((row: any) => row?.glNumber === this.pendingViewState?.glNumber) : rows
        // Apply search filter
        if (this.searchTerm && this.searchTerm.trim() !== '') {
          const searchLower = this.searchTerm.toLowerCase().trim();
          this.filteredMultiGLData = this.originalMultiGLData.filter(item => {
            return Object.values(item).some(value =>
              value && value.toString().toLowerCase().includes(searchLower)
            );
          });
        } else {
          this.filteredMultiGLData = [...this.originalMultiGLData];
        }
        this.totalElements = response?.entity?.totalElements ?? 0;
        this.applyMultiGLSearchFilter();
      } catch (error) {
        console.error("Error", error);
        this.isLoading = false;
      } finally {
      }
    }
  }

  // Compute branch-specific variance view (delegates to branch analytics fetch)
  public async computeBranchVariance(): Promise<void> {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    this.isLoading = true;

    // Delegate the heavy lifting to the existing fetchBranchVarianceData method
    await this.fetchBranchVarianceData();
  }

  // Add this new method to fetch branch variance data
  private async fetchBranchVarianceData(): Promise<void> {
    try {
      let params = new HttpParams()
        .set('date', this.selectedProcessingDate)
        .set('moduleId', this.selectedModuleTypeId);
      params = this.appendSessionParam(params);
      params = this.appendBranchCodeParam(params);
      
      const response = await firstValueFrom(
        this.reconService.getBranchTransactionAnalytics(params)
          .pipe(takeUntil(this.subject))
      );
      
      this.isLoading = false;
      
      // Extract branch variance breakdown from the response
      const branchVarianceData = response?.entity?.glBreakdown?.flatMap((gl: any) => gl.varianceBreakdown ?? []) || [];
      
      // Set branch-specific variance columns to match varianceBreakdown fields
      this.varianceTabColumns = ['branch', 'currency', 'sourceClosingBal', 'destinationClosingBal', 'netVariance'];
      // If module maps GL number to statement account, insert statementAccountNumber
      if (this.selectedModuleType?.glNumberMatchWithStatementAccount && !this.varianceTabColumns.includes('statementAccountNumber')) {
        this.varianceTabColumns.splice(2, 0, 'statementAccountNumber');
      }
      this.updateColumns(this.varianceTabColumns);
      this.displayedActions = [];
      this.actions = this.varianceActions;
      
      if (branchVarianceData.length > 0) {
        this.originalMultiGLData = branchVarianceData;
        this.filteredMultiGLData = [...branchVarianceData];
        this.totalElements = branchVarianceData.length;
        this.applyMultiGLSearchFilter();
      } else {
        // If no variance data, show empty state
        this.originalMultiGLData = [];
        this.filteredMultiGLData = [];
        this.totalElements = 0;
        this.tableData = [];
      }
    } catch (error) {
      console.error("Error fetching branch analytics:", error);
      this.isLoading = false;
      this.snackbar.alertError('Failed to load branch variance data');
      
      // Show empty state
      this.originalMultiGLData = [];
      this.filteredMultiGLData = [];
      this.totalElements = 0;
      this.tableData = [];
    }
  }

  searchTerm: string = '';
  filteredMultiGLData: any[] = [];
  originalMultiGLData: any[] = [];
  private columnsInitialized: boolean = false;

  //Fetch List of GLs with recon summary
  async getModuleGLs() {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      return;
    }

    // Reset reconTabColumns to base columns BEFORE rebuilding
    this.reconTabColumns = ['glName', 'glNumber'];

    //Insert Post Variance Check Columns if Post Variance Check is enabled for the Module and user has access
    if (this.selectedModuleType.postVarianceCheck) {
      if (!this.reconTabColumns.includes('netVariance')) {
        this.reconTabColumns = [...this.reconTabColumns, 'currency', 'sourceClosingBal', 'destinationClosingBal', 'netVariance'];
      }
    } else {
      // Only add status columns if multiGLModuleAnalytics exists and has data
      if (this.multiGLModuleAnalytics && this.multiGLModuleAnalytics.length > 0 && this.multiGLModuleAnalytics[0]?.distinctStatuses) {
        this.reconTabColumns = [...this.reconTabColumns, ...this.multiGLModuleAnalytics[0].distinctStatuses, 'totalCount', 'totalAmount'];
      } else {
        // Default columns if no analytics data
        this.reconTabColumns = [...this.reconTabColumns, 'totalCount', 'totalAmount'];
      }
    }

    //Insert StatementAccNumber col if Module has it
    if (this.selectedModuleType?.glNumberMatchWithStatementAccount && !this.reconTabColumns.includes('stmtAcctNumber')) {
      console.log("Module has stmtAcctNumber, adding to reconTabColumns")
      this.reconTabColumns.splice(2, 0, 'stmtAcctNumber')
    }

    // Remove duplicates while preserving order
    this.reconTabColumns = [...new Map(this.reconTabColumns.map((col, index) => [col, index])).keys()];

    this.updateColumns(this.reconTabColumns)
    this.actions = this.glTableActions
    this.originalMultiGLData = this.multiGLModuleAnalytics?.map((glBreakDown: any) => {
      const row: any = {
        glName: glBreakDown?.glName,
        glNumber: glBreakDown?.glNumber,
        glMaintenanceId: glBreakDown?.glMaintenanceId,
        reconDate: glBreakDown?.reconDate,
      };

      this.reconTabColumns.forEach((col: string) => {
        // Skip base fields
        if (col === 'glName' || col === 'glNumber') return;

        row[col] = glBreakDown?.statusBreakdown?.[col]?.count ?? glBreakDown[col] ?? glBreakDown?.varianceBreakdown?.[0]?.[col] ?? 0
      });

      return row;
    });

    // Apply search filter if search term exists
    this.applyMultiGLSearchFilter();
  }

  // Add method to apply search filter for multi-GL mode
  applyMultiGLSearchFilter(): void {
    if (!this.searchTerm || this.searchTerm.trim() === '') {
      this.filteredMultiGLData = [...this.originalMultiGLData];
    } else {
      const searchLower = this.searchTerm.toLowerCase().trim();
      this.filteredMultiGLData = this.originalMultiGLData.filter(item => {
        return Object.values(item).some(value =>
          value && value.toString().toLowerCase().includes(searchLower)
        );
      });
    }

    // Update pagination with filtered data
    this.totalElements = this.filteredMultiGLData.length;
    this.updateMultiGLPaginatedData();
  }

  // Add method to update paginated data for multi-GL mode
  updateMultiGLPaginatedData(): void {
    const start = this.currentPage * this.pageSize;
    const end = start + this.pageSize;
    this.tableData = this.filteredMultiGLData.slice(start, end);
  }

  // Add search method for multi-GL mode
  onMultiGLSearch(event: any[]): void {
    // The event from the table component is [page, size, searchValue]
    const [page, size, searchValue] = event;
    this.currentPage = page;
    this.pageSize = size;
    this.searchTerm = searchValue?.trim() || '';

    this.applyMultiGLSearchFilter();
  }

  //Route User to GL Recon Analytics Page
  viewGLReconDetails(row: any) {
    const stateData: ReconNavigationState = {
      isManagementView: this.isManagementView,
      isGlReconView: true,
      reconType: this.dateForm?.get('reconType')?.value,
      reconDate: row?.reconDate,
      moduleName: this.selectedModuleType?.name,
      moduleTypeId: this.selectedModuleType?.id,
      glMaintenanceId: row?.glMaintenanceId,
      glName: row?.glName,
      glNumber: row?.glNumber,
    };
    this.router.navigate(['/users/reconciliation-dashboard/gl-reconciliation-analytics'], { state: stateData });
  }

  multiGLMode(): boolean {
    //Disable multiGLMode if in GL-Recon View even if the Module in question has multiple GLs
    //Reason => While in GL-Recon View we are ONLY viewing 1 GL for that Module
    return (!this.isGlReconView) && (this.selectedModuleType && Array.isArray(this.selectedModuleType?.glMaintenances) && this.selectedModuleType?.glMaintenances.length > 1)
  }

  // GL Search in GL RECON VIEW
  glSearchControl = new FormControl<any>(null);
  glSearchValue: string = ''
  filteredGLs: any[] = [];
  getGLs(searchTerm?: string) {
    if (!this.isGlReconView) return;

    this.configService.searchGLsByModuleType(this.pendingViewState?.moduleTypeId).subscribe({
      next: (result) => {
        this.filteredGLs = (result?.data ?? result ?? []).filter((gl: any) =>
          gl?.status === true &&
          gl?.glName?.toLowerCase().includes(searchTerm?.trim()?.toLowerCase() || ''));
        this.isLoading = false
      },
      error: (err) => {
        this.isLoading = false;
      }
    });
  }

  displayGL(option: any): string {
    return option && typeof option === 'object' ? option.glName : (option || '');
  }

  onGLFocus(): void {
    this.filteredGLs = this.filteredGLs
  }

  onGLKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.filteredGLs.length > 0) {
      const first = this.filteredGLs[0];
      this.isSelecting = true;
      this.glSearchControl.setValue(first, { emitEvent: false });
      event.preventDefault();
    }

    const val = this.glSearchControl.value;
    if (
      typeof val === 'object' &&
      val !== null &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      event.key.length === 1 &&
      /^[a-zA-Z0-9 ]$/.test(event.key)
    ) {
      this.glSearchControl.setValue('');
    }
  }

  onGLSelected(gl: any): void {
    console.log("Selected GL", gl)
    this.isSelecting = true;
    this.glSearchValue = gl?.glName || ''
    this.selectedGlMaintenance = gl
    this.pendingViewState.glMaintenanceId = this.selectedGlMaintenance?.id
    this.pendingViewState.glName = this.selectedGlMaintenance?.glName
    this.pendingViewState.glNumber = this.selectedGlMaintenance?.glNumber
    setTimeout(() => {
      this.isSelecting = false;
    }, 200);

    this.runPostReconLoad()
  }

  onGLBlur(): void {
    if (this.isSelecting) {
      return;
    }

    const value = this.glSearchValue

    if (typeof value === 'string' && value.trim()) {
      const matched = this.filteredGLs.find(
        gl => gl.glName.toLowerCase() === value.trim().toLowerCase()
      );

      if (matched) {
        this.selectedGlMaintenance = matched
      }
    }
  }

  isSelectedGL(): boolean {
    const value = this.glSearchControl.value;
    return !!value && typeof value === 'object' && value.id !== null;
  }

  clearGLFilter(): void {
  }

  goBack() {
    this.pendingViewState.isGlReconView = false
    this.router.navigate(['/users/reconciliation-dashboard'], { state: this.pendingViewState })
  }
}
