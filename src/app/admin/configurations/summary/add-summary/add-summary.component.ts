import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { SummaryService } from '../summary.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { MatchingConfigurationsService } from '../../matching-configurations.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ReconService } from '../../recon-status/recon.service';
import {
    WorksheetCellConfigDialogComponent,
    WorksheetCellConfigDialogResult
} from './worksheet-cell-config-dialog.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ConfigshandlerService } from '../../glconfigs/services/configshandler.service';

interface CalculationOperand {
    source: string;
    operator?: string;
}

interface StatusDisplayColumnConfig {
    type?: 'field' | 'template';
    field: string;
    label: string;
    template?: string;
}

interface StatusDisplayColumnEditorState {
    type: 'field' | 'template';
    field: string;
    label: string;
    search: string;
    template: string;
}

const DEFAULT_STATUS_COLUMN_OPTIONS: Array<{ field: string; label: string }> = [
    { field: 'reconDate', label: 'Date' },
    { field: 'tranDate', label: 'Transaction Date' },
    { field: 'valueDate', label: 'Value Date' },
    { field: 'glName', label: 'GL Name' },
    { field: 'glCurrency', label: 'GL Currency' },
    { field: 'rrn', label: 'Ref No' },
    { field: 'refNum', label: 'Reference' },
    { field: 'tranId', label: 'Transaction ID' },
    { field: 'tranParticular', label: 'Narration' },
    { field: 'tranRemarks', label: 'Remarks' },
    { field: 'status', label: 'Status' },
    { field: 'tranType', label: 'Type' },
    { field: 'tranAmount', label: 'Amount' },
    { field: 'absoluteValue', label: 'Signed Amount' },
    { field: 'totalAmount', label: 'Total Amount' },
    { field: 'commissionAmount', label: 'Commission' },
    { field: 'feeAmount', label: 'Fee' },
    { field: 'exceptionReason', label: 'Exception Reason' },
    { field: 'uniqueRef', label: 'Unique Ref' },
    { field: 'correspondingRef', label: 'Corresponding Ref' },
    { field: 'phoneNumber', label: 'Phone Number' },
    { field: 'customerAccount', label: 'Customer Account' },
    { field: 'solId', label: 'Sol ID' },
    { field: 'sessionName', label: 'Session Name' },
    { field: 'aging', label: 'Aging' },
    { field: 'description', label: 'Description' }
];

type CalculationOperatorValue = 'plus' | 'minus' | 'multiple' | 'divide';

interface CalculationSourceNode {
    id: string;
    type: 'source';
    source: string;
}

interface CalculationOperatorNode {
    id: string;
    type: 'operator';
    operator: CalculationOperatorValue;
}

interface CalculationGroupNode {
    id: string;
    type: 'group';
    items: CalculationNode[];
}

type CalculationNode = CalculationSourceNode | CalculationOperatorNode | CalculationGroupNode;

interface CalculationStep {
    expression: CalculationGroupNode;
    computed_name: string;
}

type WorksheetCellKind = 'empty' | 'source' | 'formula' | 'section' | 'derived';

interface WorksheetCell {
    address: string;
    kind: WorksheetCellKind;
    source?: string;
    formula?: string;
    outputName?: string;
    sheetName?: string;
    sortByTranAmount?: boolean;
    branchSplitGroupId?: string;
    filterField?: string;
    filterMatchType?: string;
    filterValue?: string;
}

type WorksheetSelectionMode = 'none' | 'clear' | 'branchSplit';

interface WorksheetSheetState {
    id: string;
    name: string;
    cells: Record<string, WorksheetCell>;
    selectedCellAddress: string;
}

type DerivedOperator = 'plus' | 'minus' | 'multiple' | 'divide';

interface BalanceSourceVariant {
    key: string;
    label: string;
}

interface BalanceSourceMetadata {
    baseKey: string;
    tag: string;
    type: string;
    branchCode: string;
    branchName: string;
}

type StandardBalanceSourceType = 'SOURCE' | 'DESTINATION' | 'SWEEPING_SUMMARY' | 'REVENUE_COLLECTION';

const STANDARD_BALANCE_SOURCE_TYPES: StandardBalanceSourceType[] = [
    'SOURCE',
    'DESTINATION',
    'SWEEPING_SUMMARY',
    'REVENUE_COLLECTION'
];

type CalculationBuilderMode = 'grouped' | 'worksheet';

@Component({
    selector: 'app-add-summary',
    templateUrl: './add-summary.component.html',
    styleUrls: ['./add-summary.component.sass'],
    standalone: false
})
export class AddSummaryComponent implements OnInit, OnDestroy {
    protected readonly permissionsReference = PermissionsReference;
    currentStep = 1;
    mode: 'add' | 'edit' | 'view' = 'add';
    summaryId: number | null = null;
    moduleTypes: any[] = [];
    allGlMaintenances: any[] = [];
    moduleGlOptions: any[] = [];
    showSummaryScopeSelector: boolean = false;
    showBranchModeSelector: boolean = false;
    allModuleGlSelected: boolean = false;
    moduleTypesLoading: boolean = false;
    glsLoading: boolean = false;
    pendingBalanceSourceVariantReload: boolean = false;

    // Forms
    step1Form: FormGroup;
    balanceForm: FormGroup;
    statusForm: FormGroup;
    calculationForm: FormGroup;

    // Data Lists
    balances: any[] = [];
    statuses: any[] = [];
    calculations: CalculationStep[] = [];

    // Movement breakdown sheet (credit amortization only) — debit/movements/difference blocks
    // for whatever date range is picked at download time. Reuses summaryDisplayColumns (the
    // same "Section Display Columns" shown when no status is being configured) instead of its
    // own column picker — one less editor cluttering the page.
    movementSectionEnabled = false;
    movementSectionOutputName = 'Movement Breakdown';

    // Dynamic Data
    availableStatuses: any[] = [];
    hasVarianceChargeFlag = false;
    private static readonly CHARGE_STATUS_OPTION = { id: 'CHARGE', statusName: 'Charge' };
    private static readonly MATCH_BASIS_OPTION = { id: 'MATCH', statusName: 'Match' };
    private static readonly NO_MOVEMENT_STATUS_OPTION = { id: 'NO-MOVEMENT', statusName: 'No-Movement' };


    get statusOptions(): any[] {
        let options = this.availableStatuses;
        if (this.hasVarianceChargeFlag) {
            options = [...options, AddSummaryComponent.CHARGE_STATUS_OPTION];
        }
        if (this.supportsCreditAmortization) {
            options = [...options, AddSummaryComponent.NO_MOVEMENT_STATUS_OPTION];
        }
        return options;
    }

    /** Options for the Charge Basis field, shown only when the Charge status is selected:
     * a synthetic "Match" entry plus the module's other real configured statuses. */
    get chargeBasisOptions(): any[] {
        return [AddSummaryComponent.MATCH_BASIS_OPTION, ...this.availableStatuses];
    }
    availableSources: string[] = [];
    availableSourceSearch: string = '';
    balanceSourceVariants: Record<string, BalanceSourceVariant[]> = {};
    calculationBuilderMode: CalculationBuilderMode = 'worksheet';
    selectedGroupId: string | null = null;
    draftExpression: CalculationGroupNode;
    worksheetColumns: string[] = ['A', 'B', 'C', 'D', 'E', 'F'];
    worksheetRows: number[] = Array.from({ length: 150 }, (_, index) => index + 1);
    worksheetCells: Record<string, WorksheetCell> = {};
    selectedCellAddress: string = 'A1';
    worksheetSheets: WorksheetSheetState[] = [];
    activeWorksheetSheetId: string = '';
    editingWorksheetSheetId: string = '';
    worksheetSheetNameDraft: string = '';
    worksheetOutputPreviewByName: Record<string, string> = {};
    worksheetSelectionMode: WorksheetSelectionMode = 'none';
    selectedWorksheetCells: string[] = [];
    selectedCellFormula: string = '';
    selectedCellOutputName: string = '';
    selectedWorksheetCellKind: WorksheetCellKind = 'empty';
    selectedWorksheetCellSource: string = '';
    showWorksheetTips: boolean = false;

    // UI Helpers
    isLoading: boolean = false;
    showExtraOperand: boolean = false;
    isEditingBalance: boolean = false;
    editedBalanceIndex = -1;
    isEditingStatus = false;
    editedStatusIndex = -1;

    isEditingCalculation = false;
    editedCalculationIndex = -1;
    customCalculationOperators: string[] = ['+', '-', '*', '/'];
    customNumericValue: string = '';
    summaryDisplayColumns: StatusDisplayColumnConfig[] = [];
    summaryDisplayColumnType: 'field' | 'template' = 'field';
    selectedSummaryDisplayColumnField: string = '';
    selectedSummaryDisplayColumnLabel: string = '';
    summaryDisplayColumnSearch: string = '';
    selectedSummaryDisplayColumnTemplate: string = '';
    editingSummaryDisplayColumnIndex: number | null = null;
    creditSummaryDisplayColumns: StatusDisplayColumnConfig[] = [];
    debitSummaryDisplayColumns: StatusDisplayColumnConfig[] = [];
    creditDisplayColumnEditor: StatusDisplayColumnEditorState = this.createStatusDisplayColumnEditorState();
    debitDisplayColumnEditor: StatusDisplayColumnEditorState = this.createStatusDisplayColumnEditorState();
    editingSplitSummaryDisplayColumnIndex: { credit: number | null; debit: number | null } = { credit: null, debit: null };
    headerRows: Array<{ label: string; type: string; value?: string; field?: string; template?: string }> = [];
    headerForm: FormGroup;
    headerCalculationExpression: string = '';
    headerOrientation: 'HORIZONTAL' | 'VERTICAL' = 'HORIZONTAL';
    headerFieldOptions: Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> = [
        { label: 'Recon Date', value: 'reconDate' },
        { label: 'GL Number', value: 'glNumber' },
        { label: 'GL Name', value: 'glName' },
        { label: 'Module Name', value: 'moduleName' },
        { label: 'Statement Account', value: 'statementAccount' },
        { label: 'Currency', value: 'transactionCurrency' }
    ].map((option) => ({ ...option, kind: 'field' as const }));
    headerRegularFieldOptionsList: Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> = [];
    headerCalculationOptionsList: Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> = [];
    headerCalculationTokenOptionsList: Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> = [];
    headerBalanceOptionsList: Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> = [
        { label: 'Closing Balance (Source)', value: 'balance_closing_balance_source', kind: 'balance' },
        { label: 'Closing Balance (Destination)', value: 'balance_closing_balance_destination', kind: 'balance' },
        { label: 'Closing Balance (Sweeping Summary)', value: 'balance_closing_balance_sweeping_summary', kind: 'balance' },
        { label: 'Closing Balance (Revenue Collection)', value: 'balance_closing_balance_revenue_collection', kind: 'balance' },
        { label: 'Opening Balance (Source)', value: 'balance_opening_balance_source', kind: 'balance' },
        { label: 'Opening Balance (Destination)', value: 'balance_opening_balance_destination', kind: 'balance' },
        { label: 'Opening Balance (Sweeping Summary)', value: 'balance_opening_balance_sweeping_summary', kind: 'balance' },
        { label: 'Opening Balance (Revenue Collection)', value: 'balance_opening_balance_revenue_collection', kind: 'balance' }
    ];

    availableStatusColumnOptions: Array<{ field: string; label: string }> = [...DEFAULT_STATUS_COLUMN_OPTIONS];

    operators: Array<{ label: string; value: CalculationOperatorValue }> = [
        { label: '+', value: 'plus' },
        { label: '-', value: 'minus' },
        { label: '×', value: 'multiple' },
        { label: '÷', value: 'divide' }
    ];

    balanceColumns = [
        { label: "#", field: "index" },
        { label: 'Type', field: 'type' },
        { label: 'From', field: 'from' }
    ];
    balanceActions = [
        { label: 'Edit', icon: 'edit', onClick: (row: any) => this.editBalance(row) },
        { label: 'Delete', icon: 'delete', color: 'warn', onClick: (row: any) => this.removeBalance(row) }
    ];

    statusColumns = [
        { label: "#", field: "index" },
        { label: 'Status Name', field: 'statusName' },
        { label: 'From', field: 'fromLabel' },
        { label: 'Columns', field: 'displayColumnsLabel' },
        { label: 'Include Pending', field: 'includePendingLabel' },
        { label: 'Outstanding Only', field: 'outstandingOnlyLabel' },
        { label: 'Include Charges', field: 'includeChargesLabel' },
        { label: 'Charge Mode', field: 'chargeModeLabel' },
        { label: 'Inline Charge Field', field: 'inlineChargeFieldLabel' },
        { label: 'Split Credits/Debits', field: 'splitCreditsDebitsLabel' },
        { label: 'Charge Basis', field: 'chargeBasisLabel' },
        { label: 'Amount Field', field: 'useOriginalAmountLabel' }
    ];
    statusActions = [
        { label: 'Edit', icon: 'edit', onClick: (row: any) => this.editStatus(row) },
        { label: 'Delete', icon: 'delete', color: 'warn', onClick: (row: any) => this.removeStatus(row) }
    ];

    private destroy$ = new Subject<void>();

    constructor(
        private fb: FormBuilder,
        private router: Router,
        private route: ActivatedRoute,
        private summaryService: SummaryService,
        private configservice: ConfigshandlerService,
        private notificationService: NotificationService,
        private matchingService: MatchingConfigurationsService,
        private reconService: ReconService,
        private cdr: ChangeDetectorRef,
        private dialog: MatDialog
    ) {
        this.draftExpression = this.createGroupNode();
        this.selectedGroupId = this.draftExpression.id;

        this.step1Form = this.fb.group({
            moduleTypeId: ['', Validators.required],
            summaryScope: ['GENERAL'],
            branchMode: ['ACCUMULATED'],
            glMaintenanceId: [null],
            glMaintenanceIds: [[]]
        });

        this.balanceForm = this.fb.group({
            type: ['', Validators.required],
            from: ['', Validators.required],
            balanceName: [''],
            calculation: ['']
        });

        this.statusForm = this.fb.group({
            statusId: ['', Validators.required],
            from: ['', Validators.required],
            includePending: [false],
            outstandingOnly: [false],
            includeCharges: [false],
            chargeMode: ['RELATED_TXN'],
            inlineChargeField: [''],
            splitCreditsDebits: [false],
            chargeBasisStatusId: [''],
            useOriginalAmount: [false]
        });
        this.statusForm.get('splitCreditsDebits')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe((enabled) => this.onSplitCreditsDebitsChanged(!!enabled));
        this.statusForm.get('includePending')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe((enabled) => {
                if (!enabled) {
                    this.statusForm.get('outstandingOnly')?.setValue(false, { emitEvent: false });
                }
            });
        this.statusForm.get('statusId')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe((statusId) => this.onStatusIdChanged(statusId));

        this.calculationForm = this.fb.group({
            computed_name: ['', Validators.required]
        });

        this.headerForm = this.fb.group({
            label: ['', Validators.required],
            type: ['text', Validators.required],
            value: [''],
            field: [''],
            template: ['']
        });

        this.resetSummaryDisplayColumns();
        this.initializeWorksheet();
    }

    onNameInput(): void {
        this.calculationForm.get('computed_name')?.updateValueAndValidity();
        this.calculationForm.updateValueAndValidity({ emitEvent: true });
        if (this.calculationBuilderMode === 'worksheet') {
            this.applySelectedCellOutputName();
        }
        this.cdr.detectChanges();
        this.saveDraft();
    }

    onCalcValueDragStart(event: DragEvent, value: string): void {
        if (!event.dataTransfer) return;
        event.dataTransfer.setData('text/plain', value);
        event.dataTransfer.effectAllowed = 'copy';
    }

    allowCalcDrop(event: DragEvent): void {
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'copy';
        }
    }

    onCalcDrop(event: DragEvent): void {
        event.preventDefault();
        const value = event.dataTransfer?.getData('text/plain');
        if (value) {
            this.appendCalculationValue(value);
        }
    }

    appendCalculationValue(value: string): void {
        this.appendCalculationToken(value);
    }

    appendCalculationOperator(operator: string): void {
        this.appendCalculationToken(operator);
    }

    addCustomNumericValue(): void {
        const value = (this.customNumericValue || '').trim();
        if (!value) return;

        if (!this.isValidNumericValue(value)) {
            this.notificationService.alertError('Enter a valid number (example: 0.92)');
            return;
        }

        this.appendCalculationValue(value);
        this.customNumericValue = '';
    }

    get customCalculationValues(): string[] {
        const balanceName = (this.balanceForm.get('balanceName')?.value || '').trim();
        if (!balanceName) return [];
        return [
            `previous day - (${balanceName})`,
            'tran amounts source',
            'tran amount destination',
            'float source',
            'float destination',
            'closing balance source',
            'closing balance destination',
            'closing balance sweeping summary',
            'closing balance revenue collection',
            'opening bal source',
            'opening balance destination',
            'opening balance sweeping summary',
            'opening balance revenue collection'
        ];
    }

    clearCustomCalculation(): void {
        this.balanceForm.get('calculation')?.setValue('');
        this.balanceForm.get('calculation')?.markAsTouched();
        this.saveDraft();
    }

    private appendCalculationToken(token: string): void {
        const control = this.balanceForm.get('calculation');
        const current = (control?.value || '').trim();
        const parts = current ? current.split(/\s+/) : [];
        const lastToken = parts.length ? parts[parts.length - 1] : '';

        if (this.isMathOperator(token) && (parts.length === 0 || this.isMathOperator(lastToken))) {
            return;
        }

        if (!this.isMathOperator(token) && parts.length > 0 && !this.isMathOperator(lastToken)) {
            return;
        }

        parts.push(token);
        control?.setValue(parts.join(' '));
        control?.markAsTouched();
        control?.updateValueAndValidity({ emitEvent: false });
        this.saveDraft();
    }

    private isMathOperator(token: string): boolean {
        return ['+', '-', '*', '/'].includes(token);
    }

    private isValidNumericValue(value: string): boolean {
        return /^-?(?:\d+|\d*\.\d+)$/.test(value);
    }

    ngOnInit(): void {
        this.loadTransactionFieldOptions();
        this.loadModuleTypes();
        this.loadGlMaintenances();
        this.route.params.subscribe(params => {
            if (params['id']) {
                this.summaryId = +params['id'];
                if (this.router.url.includes('view')) {
                    this.mode = 'view';
                    this.disableForms();
                } else {
                    this.mode = 'edit';
                }
                this.loadSummary(this.summaryId);
            }
        });

        this.step1Form.get('moduleTypeId')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(id => {
                if (id) {
                    this.loadStatuses(id);
                    this.updateModuleGlOptions(Number(id));
                } else {
                    this.availableStatuses = [];
                    this.hasVarianceChargeFlag = false;
                    this.moduleGlOptions = [];
                    this.showSummaryScopeSelector = false;
                    this.showBranchModeSelector = false;
                    this.step1Form.patchValue({ summaryScope: 'GENERAL', branchMode: 'ACCUMULATED', glMaintenanceId: null, glMaintenanceIds: [] }, { emitEvent: false });
                }
                this.saveDraft();
            });

        this.step1Form.get('summaryScope')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(scope => {
                if (scope !== 'PER_GL') {
                    this.step1Form.patchValue({ glMaintenanceId: null, glMaintenanceIds: [] }, { emitEvent: false });
                    this.allModuleGlSelected = false;
                } else if (this.moduleGlOptions.length > 0 && (this.step1Form.get('glMaintenanceIds')?.value || []).length === 0) {
                    this.step1Form.patchValue({ glMaintenanceIds: [this.moduleGlOptions[0].id] }, { emitEvent: false });
                }
                this.saveDraft();
            });

        this.step1Form.get('branchMode')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
                if (this.isPerBranchSummaryMode() && this.worksheetSelectionMode === 'branchSplit') {
                    this.worksheetSelectionMode = 'none';
                    this.selectedWorksheetCells = [];
                }
                this.loadBalanceSourceVariants();
                this.saveDraft();
            });

        this.step1Form.get('glMaintenanceIds')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => this.onGlSelectionChange());

        this.balanceForm.get('type')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(type => {
                this.updateCustomBalanceValidators(type);
                this.saveDraft();
            });

        this.balanceForm.get('from')?.valueChanges
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
                this.updateCustomBalanceValidators(this.balanceForm.get('type')?.value);
                this.saveDraft();
            });

        // Load draft if in 'add' mode and no ID provided
        if (this.mode === 'add' && !this.summaryId) {
            this.loadDraft();
        }
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    disableForms(): void {
        this.step1Form.disable();
        this.balanceForm.disable();
        this.statusForm.disable();
        this.calculationForm.disable();
    }

    loadModuleTypes(searchTerm?: string): void {
        this.moduleTypesLoading = true;

        const params = {
            page: 0,
            size: 1000,
            direction: 'desc',
            sortBy: 'id',
            keyword: searchTerm ? searchTerm : ''    
        };

        this.configservice.searchAllModuleTypes(params).subscribe({
            next: (types) => {
                this.moduleTypes = (types?.data || []).filter((m: any) => m.status === true || m.status === undefined);
                this.moduleTypesLoading = false;
                const moduleTypeId = this.step1Form.get('moduleTypeId')?.value;
                if (moduleTypeId) {
                    this.updateModuleGlOptions(Number(moduleTypeId));
                }
            },
            error: () => {
                this.moduleTypesLoading = false;
                this.notificationService.alertError('Failed to load module types');
            }
        });
    }

    loadGlMaintenances(): void {
        this.glsLoading = true;
        this.matchingService.getAllGlMaintenances(0, 2000, "id", "desc").subscribe({
            next: (gls) => {
                this.allGlMaintenances = gls || [];
                const moduleTypeId = this.step1Form.get('moduleTypeId')?.value;
                if (moduleTypeId) {
                    this.updateModuleGlOptions(Number(moduleTypeId));
                }
                this.glsLoading = false;
            },
            error: () => {
                this.glsLoading = false;
                this.notificationService.alertError('Failed to load GL accounts');
            }
        });
    }

    private updateModuleGlOptions(moduleTypeId: number): void {
        const moduleType = this.moduleTypes.find((type) => Number(type.id) === Number(moduleTypeId));
        const isBranchModule = this.normalizeEnumValue(moduleType?.reconType) === 'BRANCH';
        const moduleGlIds = Array.isArray(moduleType?.glMaintenances)
            ? moduleType.glMaintenances.map((gl: any) => Number(gl?.id ?? gl))
            : [];

        const activeGlOptions = moduleGlIds.length > 0
            ? this.allGlMaintenances.filter((gl) => moduleGlIds.includes(Number(gl.id)) && gl.status)
            : this.allGlMaintenances.filter((gl) => gl.status);

        this.moduleGlOptions = activeGlOptions;
        const currentScope = this.step1Form.get('summaryScope')?.value || 'GENERAL';
        this.showBranchModeSelector = isBranchModule;
        this.showSummaryScopeSelector = activeGlOptions.length > 1
            || (this.mode !== 'add' && currentScope === 'PER_GL');
        this.syncSelectAllState();

        // Only force ACCUMULATED once the module type is actually resolved and confirmed
        // non-branch. moduleTypes loads asynchronously and independently of the saved config
        // (loadSummary), so on first call here it can still be empty — treating "not found yet"
        // the same as "confirmed non-branch" was clobbering a correctly-loaded PER_BRANCH value
        // before moduleTypes had a chance to populate.
        if (moduleType && !isBranchModule) {
            this.step1Form.patchValue({ branchMode: 'ACCUMULATED' }, { emitEvent: false });
        }

        if (!this.showSummaryScopeSelector) {
            this.step1Form.patchValue({ summaryScope: 'GENERAL', glMaintenanceId: null, glMaintenanceIds: [] }, { emitEvent: false });
            this.loadBalanceSourceVariants();
            return;
        }

        if (currentScope === 'PER_GL' && (this.step1Form.get('glMaintenanceIds')?.value || []).length === 0) {
            const fallbackGl = activeGlOptions[0];
            if (fallbackGl) {
                this.step1Form.patchValue({ glMaintenanceIds: [fallbackGl.id] }, { emitEvent: false });
            }
        }
        this.loadBalanceSourceVariants();
    }

    toggleSelectAllGl(): void {
        if (this.allModuleGlSelected) {
            this.step1Form.patchValue({ glMaintenanceIds: [] });
        } else {
            const allIds = this.moduleGlOptions.map((gl) => gl.id);
            this.step1Form.patchValue({ glMaintenanceIds: allIds });
        }
        this.syncSelectAllState();
    }

    onGlSelectionChange(): void {
        this.syncSelectAllState();
        console.log('[SummaryConfig] GL selection changed -> reloading balance source variants', {
            moduleTypeId: this.step1Form.get('moduleTypeId')?.value,
            glMaintenanceIds: this.step1Form.get('glMaintenanceIds')?.value,
            glMaintenanceId: this.step1Form.get('glMaintenanceId')?.value
        });
        this.loadBalanceSourceVariants();
        this.saveDraft();
    }

    private syncSelectAllState(): void {
        const selected = this.step1Form.get('glMaintenanceIds')?.value || [];
        this.allModuleGlSelected = this.moduleGlOptions.length > 0
            && selected.length === this.moduleGlOptions.length;
    }

    loadStatuses(moduleTypeId: number): void {
        this.reconService.getReconStatusByModuleType(0, 1000, moduleTypeId).subscribe({
            next: (data) => this.availableStatuses = data || [],
            error: () => console.error('Failed to load statuses')
        });
        this.configservice.hasVarianceChargeFlag(moduleTypeId).subscribe({
            next: (result) => this.hasVarianceChargeFlag = !!result,
            error: () => this.hasVarianceChargeFlag = false
        });
    }

    loadSummary(id: number): void {
        this.isLoading = true;
        this.summaryService.getById(id).subscribe({
            next: (data) => {
                this.step1Form.patchValue({
                    moduleTypeId: data.moduleTypeId,
                    summaryScope: data.summaryScope || 'GENERAL',
                    branchMode: data.branchMode || 'ACCUMULATED',
                    glMaintenanceId: data.glMaintenanceId ?? null,
                    glMaintenanceIds: data.glMaintenanceIds ?? []
                });
                if (data.moduleTypeId) {
                    this.loadStatuses(data.moduleTypeId);
                    this.updateModuleGlOptions(Number(data.moduleTypeId));
                }

                // Map backend data to frontend lists
                if (data.balances) {
                    this.balances = (data.balances || []).map((b: any) => this.withBalanceDisplay({
                        ...b,
                        from: b.from || b.obtainFrom || ''
                    }));
                    this.includeBalances = this.balances.length > 0;
                } else {
                    this.includeBalances = false;
                }

                if (data.statuses) {
                    this.statuses = this.normalizeStatuses(data.statuses, this.summaryDisplayColumns);
                    this.includeStatuses = this.statuses.length > 0;
                } else {
                    this.includeStatuses = false;
                }

                if (data.movementSection) {
                    this.movementSectionEnabled = !!data.movementSection.enabled;
                    this.movementSectionOutputName = data.movementSection.outputName || 'Movement Breakdown';
                }

                if (data.summaryComputationTree) {
                    try {
                        const tree = typeof data.summaryComputationTree === 'string'
                            ? JSON.parse(data.summaryComputationTree)
                            : data.summaryComputationTree;

                        // Handle nested structure: { balances: [], statuses: [], calculations: [] }
                        if (tree && typeof tree === 'object' && !Array.isArray(tree)) {
                            this.summaryDisplayColumns = this.normalizeStatusDisplayColumns(tree.displayColumns);

                            if (tree.balances) {
                                this.balances = (tree.balances || []).map((b: any) => this.withBalanceDisplay({
                                    ...b,
                                    from: b.from || b.obtainFrom || ''
                                }));
                                this.includeBalances = this.balances.length > 0;
                            } else {
                                this.includeBalances = false;
                            }

                            if (tree.statuses) {
                                this.statuses = this.normalizeStatuses(tree.statuses, this.summaryDisplayColumns);
                                this.includeStatuses = this.statuses.length > 0;
                            } else {
                                this.includeStatuses = false;
                            }

                            if (tree.sheet) {
                                this.calculationBuilderMode = 'worksheet';
                                this.loadWorksheet(tree.sheet, tree.calculations || []);
                            } else if (tree.calculations) {
                                this.calculationBuilderMode = 'grouped';
                                this.calculations = (tree.calculations || [])
                                    .map((c: any) => this.normalizeCalculation(c))
                                    .filter((c: CalculationStep | null): c is CalculationStep => !!c);
                                this.buildWorksheetFromCalculations();
                            } else {
                                this.calculationBuilderMode = 'grouped';
                                this.reconstructCalculationsFromFlat(tree);
                                this.buildWorksheetFromCalculations();
                            }
                        }
                        else if (Array.isArray(tree)) {
                            this.calculationBuilderMode = 'grouped';
                            this.calculations = tree
                                .map((c: any) => this.normalizeCalculation(c))
                                .filter((c: CalculationStep | null): c is CalculationStep => !!c);
                            this.buildWorksheetFromCalculations();
                        }
                    } catch (e) {
                        console.error('Error parsing computation tree', e);
                    }
                }

                if (data.headerConfig) {
                    this.headerRows = Array.isArray(data.headerConfig) ? data.headerConfig : [];
                }
                if (data.headerOrientation) {
                    this.headerOrientation = data.headerOrientation === 'VERTICAL' ? 'VERTICAL' : 'HORIZONTAL';
                }

                this.isLoading = false;
                this.updateAvailableSources();
            },
            error: () => {
                this.notificationService.alertError('Failed to load summary');
                this.onCancel();
            }
        });
    }

    // Toggle Flags
    includeBalances: boolean = true;
    includeStatuses: boolean = true;

    // --- Draft Persistence ---
    private readonly DRAFT_KEY = 'summary_config_draft';

    saveDraft(): void {
        if (this.mode !== 'add' || this.summaryId) return;
        this.persistActiveWorksheetSheet();
        const worksheet = this.serializeWorksheet();

        const draft = {
            step1: this.step1Form.value,
            summaryDisplayColumns: this.summaryDisplayColumns,
            headerRows: this.headerRows,
            headerOrientation: this.headerOrientation,
            balances: this.balances,
            statuses: this.statuses,
            movementSection: { enabled: this.movementSectionEnabled, outputName: this.movementSectionOutputName },
            calculations: this.calculations,
            calculationBuilderMode: this.calculationBuilderMode,
            worksheet,
            currentStep: this.currentStep,
            includeBalances: this.includeBalances,
            includeStatuses: this.includeStatuses
        };
        localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    }

    loadDraft(): void {
        const saved = localStorage.getItem(this.DRAFT_KEY);
        if (saved) {
            try {
                const draft = JSON.parse(saved);
                this.step1Form.patchValue(draft.step1 || {}, { emitEvent: false });
                if (draft.step1?.moduleTypeId) {
                    this.loadStatuses(draft.step1.moduleTypeId);
                }
                this.summaryDisplayColumns = this.normalizeStatusDisplayColumns(draft.summaryDisplayColumns);
                this.headerRows = draft.headerRows || [];
                this.headerOrientation = draft.headerOrientation === 'VERTICAL' ? 'VERTICAL' : 'HORIZONTAL';
                this.balances = (draft.balances || []).map((b: any) => this.withBalanceDisplay({
                    ...b,
                    from: b.from || b.obtainFrom || ''
                }));
                this.statuses = this.normalizeStatuses(draft.statuses || [], this.summaryDisplayColumns);
                this.movementSectionEnabled = !!draft.movementSection?.enabled;
                this.movementSectionOutputName = draft.movementSection?.outputName || 'Movement Breakdown';
                this.calculations = (draft.calculations || [])
                    .map((c: any) => this.normalizeCalculation(c))
                    .filter((c: CalculationStep | null): c is CalculationStep => !!c);
                this.calculationBuilderMode = draft.calculationBuilderMode || 'worksheet';
                const worksheetDraft = draft.worksheet || {
                    cells: draft.worksheetCells || {},
                    selectedCellAddress: draft.selectedCellAddress || 'A1',
                    sheets: draft.worksheetSheets || null,
                    activeSheetId: draft.activeWorksheetSheetId || null
                };
                this.loadWorksheet(worksheetDraft, this.calculations);
                this.currentStep = draft.currentStep || 1;
                if (draft.includeBalances !== undefined) this.includeBalances = draft.includeBalances;
                if (draft.includeStatuses !== undefined) this.includeStatuses = draft.includeStatuses;

                this.updateAvailableSources();
                this.syncSelectedCellEditor();
            } catch (e) {
                console.error('Failed to load draft', e);
            }
        }
    }

    clearDraft(): void {
        localStorage.removeItem(this.DRAFT_KEY);
    }

    // --- Step Navigation (Aligned with Matching Config) ---
    changeStep(delta: number): void {
        const next = this.currentStep + delta;
        if (next < 1 || next > 5) return;

        if (delta > 0) {
            if (this.currentStep === 1 && this.step1Form.invalid) return;

            // Step 3: Balances Validation
            if (this.currentStep === 3) {
                if (this.includeBalances && this.balances.length === 0) {
                    this.notificationService.alertError('Please add at least one balance or disable balances');
                    return;
                }
            }

            // Step 4: Statuses Validation
            if (this.currentStep === 4) {
                if (this.includeStatuses && this.statuses.length === 0) {
                    this.notificationService.alertError('Please add at least one status or disable statuses');
                    return;
                }

                // Check before entering Step 5: Must have at least one source
                const hasBalances = this.includeBalances && this.balances.length > 0;
                const hasStatuses = this.includeStatuses && this.statuses.length > 0;

                if (!hasBalances && !hasStatuses) {
                    this.notificationService.alertError('You must select at least one data source (Balances or Statuses) to proceed to calculations.');
                    return;
                }
            }
        }

        if (next === 5) {
            this.updateAvailableSources();
        }

        this.currentStep = next;
        this.saveDraft();
    }

    // --- Balance Logic ---
    addBalance(): void {
        if (this.balanceForm.invalid) return;
        const val = this.balanceForm.value;
        const isCustom = val.type === 'CUSTOM_BALANCE';
        const expressionParts = (val.calculation || '').trim().split(/\s+/).filter((p: string) => !!p);
        const canUpdateExisting = this.isEditingBalance && this.editedBalanceIndex > -1;

        if (isCustom) {
            const hasDuplicateCustomName = this.hasDuplicateCustomBalanceName(
                val.balanceName || '',
                canUpdateExisting ? this.editedBalanceIndex : -1
            );

            if (hasDuplicateCustomName) {
                this.notificationService.alertError('Duplicate custom balance name: names must be unique');
                return;
            }
        }

        if (isCustom && val.from === 'CALCULATION' && expressionParts.length > 0 && this.isMathOperator(expressionParts[expressionParts.length - 1])) {
            this.notificationService.alertError('Calculation cannot end with an operator');
            return;
        }

        // Duplicate Check
        const isDuplicate = this.balances.some((b, idx) =>
            (!canUpdateExisting || idx !== this.editedBalanceIndex) &&
            b.type === val.type &&
            b.from === val.from &&
            (
                !isCustom ||
                (b.balanceName || '') === (val.balanceName || '') &&
                (b.calculation || '') === (val.calculation || '')
            )
        );

        if (isDuplicate) {
            this.notificationService.alertError('Duplicate balance entry: This type and source combination already exists');
            return;
        }

        if (canUpdateExisting) {
            const previousItem = this.balances[this.editedBalanceIndex];
            this.balances[this.editedBalanceIndex] = this.withBalanceDisplay(val);
            this.balances = [...this.balances];
            this.propagateEditedSourceReferences(
                previousItem ? [this.getBalanceSourceKey(previousItem)] : [],
                [this.getBalanceSourceKey(val)]
            );
            this.isEditingBalance = false;
            this.editedBalanceIndex = -1;
        } else {
            this.balances = [...this.balances, this.withBalanceDisplay(val)];
        }
        this.updateAvailableSources();
        this.balanceForm.reset({ type: '', from: '', balanceName: '', calculation: '' });
        this.saveDraft();
    }

    editBalance(row: any): void {
        const actualIndex = this.findBalanceIndex(row);
        const item = actualIndex > -1 ? this.balances[actualIndex] : row;

        this.isEditingBalance = true;
        this.editedBalanceIndex = actualIndex;
        this.balanceForm.patchValue({
            type: this.normalizeEnumValue(item?.type),
            from: this.normalizeEnumValue(item?.from || item?.obtainFrom),
            balanceName: item?.balanceName || '',
            calculation: item?.calculation || ''
        });
    }

    removeBalance(row: any): void {
        // Since dynamic-tables might pass different row references, find by identity or key fields.
        const actualIndex = this.findBalanceIndex(row);
        if (actualIndex > -1) {
            this.balances.splice(actualIndex, 1);
            this.balances = [...this.balances];
            this.updateAvailableSources();
            this.saveDraft();
        }
    }

    // --- Status Logic ---
    addStatus(): void {
        if (this.statusForm.invalid) return;
        const val = this.statusForm.value;
        if (val.includeCharges && (val.chargeMode || 'RELATED_TXN') === 'INLINE_COLUMN' && !(val.inlineChargeField || '').trim()) {
            this.notificationService.alertError('Select Inline Charge Field for Inline Column charge mode');
            return;
        }
        if (val.statusId === 'CHARGE' && !(val.chargeBasisStatusId || '').toString().trim()) {
            this.notificationService.alertError('Select a Charge Basis (Match or a configured status)');
            return;
        }
        const canUpdateExisting = this.isEditingStatus && this.editedStatusIndex > -1;

        // Duplicate Check
        const isDuplicate = this.statuses.some((s, idx) =>
            s.statusId == val.statusId &&
            s.from === val.from &&
            !!s.includePending === !!val.includePending &&
            !!s.outstandingOnly === !!val.outstandingOnly &&
            !!s.includeCharges === !!val.includeCharges &&
            (s.chargeMode || 'RELATED_TXN') === (val.chargeMode || 'RELATED_TXN') &&
            (s.inlineChargeField || '') === (val.inlineChargeField || '') &&
            !!s.splitCreditsDebits === !!val.splitCreditsDebits &&
            (s.chargeBasisStatusId || '') === (val.chargeBasisStatusId || '') &&
            (!canUpdateExisting || idx !== this.editedStatusIndex)
        );

        if (isDuplicate) {
            this.notificationService.alertError('Duplicate status entry: This status and source combination already exists');
            return;
        }

        const selected = this.statusOptions.find(s => s.id == val.statusId);
        const sharedDisplayColumns = this.normalizeStatusDisplayColumns(this.summaryDisplayColumns);
        const creditDisplayColumns = val.splitCreditsDebits
            ? this.normalizeStatusDisplayColumns(this.creditSummaryDisplayColumns.length > 0 ? this.creditSummaryDisplayColumns : sharedDisplayColumns)
            : [];
        const debitDisplayColumns = val.splitCreditsDebits
            ? this.normalizeStatusDisplayColumns(this.debitSummaryDisplayColumns.length > 0 ? this.debitSummaryDisplayColumns : sharedDisplayColumns)
            : [];
        const resolvedChargeBasis = val.statusId === 'CHARGE'
            ? this.chargeBasisOptions.find(s => s.id == val.chargeBasisStatusId)
            : null;
        const chargeBasisLabel = resolvedChargeBasis?.statusName || 'N/A';
        const item = {
            ...val,
            statusName: selected ? selected.statusName : 'Unknown',
            displayColumns: sharedDisplayColumns,
            creditDisplayColumns,
            debitDisplayColumns,
            displayColumnsLabel: val.splitCreditsDebits
                ? this.formatSplitStatusColumns(creditDisplayColumns, debitDisplayColumns)
                : this.formatStatusColumns(sharedDisplayColumns),
            includePendingLabel: val.includePending ? 'Yes' : 'No',
            outstandingOnlyLabel: val.includePending && val.outstandingOnly ? 'Yes' : 'No',
            includeChargesLabel: val.includeCharges ? 'Yes' : 'No',
            chargeModeLabel: val.includeCharges ? ((val.chargeMode || 'RELATED_TXN') === 'INLINE_COLUMN' ? 'Inline Column' : 'Related Transactions') : 'N/A',
            inlineChargeFieldLabel: val.includeCharges && (val.chargeMode || 'RELATED_TXN') === 'INLINE_COLUMN'
                ? (val.inlineChargeField || 'N/A')
                : 'N/A',
            splitCreditsDebitsLabel: val.splitCreditsDebits ? 'Yes' : 'No',
            chargeBasisLabel,
            useOriginalAmountLabel: val.useOriginalAmount ? 'Original Amount' : 'Tran Amount',
            // Backend-consumed: the literal Transactions.status value a Charge section
            // should query (resolved here so the backend never has to re-look up the raw
            // chargeBasisStatusId, which arrives as an ambiguously-typed JSON number).
            chargeBasisStatusName: resolvedChargeBasis?.statusName || null,
            fromLabel: this.formatSourceLabel(val.statusId, val.from, chargeBasisLabel)
        };

        if (canUpdateExisting) {
            const previousItem = this.statuses[this.editedStatusIndex];
            this.statuses[this.editedStatusIndex] = item;
            this.statuses = [...this.statuses];
            this.propagateEditedSourceReferences(
                previousItem ? this.getStatusSourceKeys(previousItem) : [],
                this.getStatusSourceKeys(item)
            );
            this.isEditingStatus = false;
            this.editedStatusIndex = -1;
        } else {
            this.statuses = [...this.statuses, item];
        }
        this.updateAvailableSources();
        this.statusForm.reset({
            statusId: '',
            from: '',
            includePending: false,
            outstandingOnly: false,
            includeCharges: false,
            chargeMode: 'RELATED_TXN',
            inlineChargeField: '',
            splitCreditsDebits: false,
            chargeBasisStatusId: '',
            useOriginalAmount: false
        });
        this.creditSummaryDisplayColumns = [];
        this.debitSummaryDisplayColumns = [];
        this.creditDisplayColumnEditor = this.createStatusDisplayColumnEditorState();
        this.debitDisplayColumnEditor = this.createStatusDisplayColumnEditorState();
        this.saveDraft();
    }

    editStatus(row: any): void {
        const actualIndex = this.findStatusIndex(row);
        const item = actualIndex > -1 ? this.statuses[actualIndex] : row;

        this.isEditingStatus = true;
        this.editedStatusIndex = actualIndex;
        this.statusForm.patchValue({
            statusId: item?.statusId ?? '',
            from: this.normalizeEnumValue(item?.from || item?.obtainFrom),
            includePending: !!item?.includePending,
            outstandingOnly: !!item?.outstandingOnly,
            includeCharges: !!item?.includeCharges,
            chargeMode: item?.chargeMode || 'RELATED_TXN',
            inlineChargeField: item?.inlineChargeField || '',
            splitCreditsDebits: !!item?.splitCreditsDebits,
            chargeBasisStatusId: item?.chargeBasisStatusId ?? '',
            useOriginalAmount: !!item?.useOriginalAmount
        });
        this.summaryDisplayColumns = this.normalizeStatusDisplayColumns(item?.displayColumns);
        this.creditSummaryDisplayColumns = this.normalizeStatusDisplayColumns(item?.creditDisplayColumns || item?.displayColumns);
        this.debitSummaryDisplayColumns = this.normalizeStatusDisplayColumns(item?.debitDisplayColumns || item?.displayColumns);
        this.resetSummaryDisplaySelection();
        this.creditDisplayColumnEditor = this.createStatusDisplayColumnEditorState();
        this.debitDisplayColumnEditor = this.createStatusDisplayColumnEditorState();
    }

    removeStatus(row: any): void {
        const actualIndex = this.findStatusIndex(row);
        if (actualIndex > -1) {
            this.statuses.splice(actualIndex, 1);
            this.statuses = [...this.statuses];
            this.updateAvailableSources();
            this.saveDraft();
        }
    }

    // --- Calculation Logic ---
    updateAvailableSources(): void {
        const currentEditedName = this.isEditingCalculation && this.calculationBuilderMode === 'grouped'
            ? (this.calculations[this.editedCalculationIndex]?.computed_name || '').trim()
            : '';
        const blockedNames = currentEditedName
            ? this.getBlockedCalculationSourceNames(currentEditedName)
            : new Set<string>();

        this.availableSources = [];
        this.balances.forEach(b => {
            const baseKey = this.getBalanceSourceKey(b);
            const variants = this.balanceSourceVariants[baseKey] || [];
            if (variants.length > 0) {
                this.availableSources.push(...variants.map((variant) => variant.key));
                return;
            }
            this.availableSources.push(baseKey);
        });
        this.statuses.forEach(s => {
            this.availableSources.push(...this.getStatusSourceKeys(s));
        });
        this.calculations.forEach(c => {
            if (!c.computed_name) {
                return;
            }

            if (blockedNames.has(c.computed_name)) {
                return;
            }

            this.availableSources.push(c.computed_name);
        });
        this.refreshHeaderFieldOptions();
    }

    get filteredAvailableSources(): string[] {
        const search = (this.availableSourceSearch || '').trim().toLowerCase();
        const filtered = !search
            ? this.availableSources
            : this.availableSources.filter((source) => {
                const label = this.formatSource(source).toLowerCase();
                return label.includes(search) || source.toLowerCase().includes(search);
            });

        return search ? filtered : filtered.slice(0, 150);
    }

    get availableSourcesOverflowCount(): number {
        if ((this.availableSourceSearch || '').trim()) {
            return 0;
        }
        return Math.max(this.availableSources.length - this.filteredAvailableSources.length, 0);
    }

    private refreshHeaderFieldOptions(): void {
        const staticOptions: Array<{ label: string; value: string; kind: 'field' }> = [
            { label: 'Recon Date', value: 'reconDate', kind: 'field' },
            { label: 'GL Number', value: 'glNumber', kind: 'field' },
            { label: 'GL Name', value: 'glName', kind: 'field' },
            { label: 'Module Name', value: 'moduleName', kind: 'field' },
            { label: 'Statement Account', value: 'statementAccount', kind: 'field' },
            { label: 'Currency', value: 'transactionCurrency', kind: 'field' }
        ];

        const dynamicOptions = (this.availableSources || [])
            .filter((source) => !!(source || '').trim())
            .map((source) => this.buildHeaderSourceOption(source));

        const byValue = new Map<string, { label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }>();
        [...staticOptions, ...dynamicOptions].forEach((option) => {
            if (!byValue.has(option.value)) {
                byValue.set(option.value, option);
            }
        });

        this.headerFieldOptions = Array.from(byValue.values());
        this.headerRegularFieldOptionsList = this.headerFieldOptions.filter((option) => option.kind === 'field' || option.kind === 'status');
        this.headerCalculationOptionsList = this.headerFieldOptions.filter((option) => option.kind === 'calculation');
        this.refreshHeaderCalculationTokenOptions();
    }

    getHeaderFieldLabel(value?: string): string {
        if (!value) return '';
        const option = this.headerFieldOptions.find((item) => item.value === value);
        return option?.label || this.formatSource(value);
    }

    get headerRegularFieldOptions(): Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> {
        return this.headerRegularFieldOptionsList;
    }

    get headerBalanceOptions(): Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> {
        return this.headerBalanceOptionsList;
    }

    get headerCalculationOptions(): Array<{ label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' }> {
        return this.headerCalculationTokenOptionsList;
    }

    get selectedHeaderBalanceTokens(): string[] {
        const configuredBalances = this.balances
            .map((balance) => this.getBalanceSourceKey(balance))
            .filter((key) => !!key && key.startsWith('balance_'));
        const headerBalanceRows = (this.headerRows || [])
            .map((row) => (row?.field || '').trim())
            .filter((field) => field.startsWith('balance_'));

        return Array.from(new Set([...configuredBalances, ...headerBalanceRows]));
    }

    private refreshHeaderCalculationTokenOptions(): void {
        this.headerCalculationTokenOptionsList = this.selectedHeaderBalanceTokens.map((token) => ({
            label: this.formatSource(token),
            value: token,
            kind: 'balance' as const
        }));
    }

    private buildHeaderSourceOption(source: string): { label: string; value: string; kind: 'field' | 'balance' | 'calculation' | 'status' } {
        const metadata = this.parseBalanceSourceMetadata(source);
        const baseKey = metadata.baseKey || source;
        if (baseKey.startsWith('balance_')) {
            return {
                value: source,
                label: this.formatSource(source),
                kind: 'balance'
            };
        }
        if (baseKey.startsWith('status_')) {
            return {
                value: source,
                label: this.formatSource(source),
                kind: 'status'
            };
        }
        return {
            value: source,
            label: source,
            kind: 'calculation'
        };
    }

    private parseBalanceSourceMetadata(source: string): BalanceSourceMetadata {
        const [basePart, ...metaParts] = (source || '').split('|');
        const metadata: BalanceSourceMetadata = {
            baseKey: basePart || source || '',
            tag: '',
            type: '',
            branchCode: '',
            branchName: ''
        };
        metaParts.forEach((part) => {
            const [k, ...v] = part.split('=');
            const key = (k || '').trim().toLowerCase();
            const value = decodeURIComponent((v || []).join('=').trim());
            if (key === 'tag') metadata.tag = value;
            if (key === 'type') metadata.type = value;
            if (key === 'branchcode') metadata.branchCode = value;
            if (key === 'branchname') metadata.branchName = value;
        });
        return metadata;
    }

    private encodeBalanceSourceVariant(
        baseKey: string,
        metadata?: Partial<Pick<BalanceSourceMetadata, 'tag' | 'type' | 'branchCode' | 'branchName'>>
    ): string {
        const bits: string[] = [baseKey];
        if (metadata?.tag) bits.push(`tag=${encodeURIComponent(metadata.tag)}`);
        if (metadata?.type) bits.push(`type=${encodeURIComponent(metadata.type)}`);
        if (metadata?.branchCode) bits.push(`branchCode=${encodeURIComponent(metadata.branchCode)}`);
        if (metadata?.branchName) bits.push(`branchName=${encodeURIComponent(metadata.branchName)}`);
        return bits.join('|');
    }

    private loadBalanceSourceVariants(): void {
        const moduleTypeId = Number(this.step1Form.get('moduleTypeId')?.value || 0);
        const selectedModuleType = this.moduleTypes.find((type) => Number(type.id) === moduleTypeId);

        if (moduleTypeId && !selectedModuleType) {
            this.pendingBalanceSourceVariantReload = true;
            return;
        }

        this.pendingBalanceSourceVariantReload = false;
        const reconType = this.normalizeEnumValue(selectedModuleType?.reconType);
        const glIds = (this.step1Form.get('glMaintenanceIds')?.value || []) as number[];
        const fallbackGl = this.step1Form.get('glMaintenanceId')?.value;
        const selectedGlIds = (glIds.length > 0 ? glIds : (fallbackGl ? [fallbackGl] : []))
            .map((id) => Number(id))
            .filter((id) => !!id);
        const moduleGlIds = (this.moduleGlOptions || [])
            .map((gl: any) => Number(gl?.id))
            .filter((id: number) => !!id);
        const targetGlIds = selectedGlIds.length > 0 ? selectedGlIds : moduleGlIds;

        console.log('[SummaryConfig] loadBalanceSourceVariants called', {
            moduleTypeId,
            reconType,
            glIds,
            fallbackGl,
            selectedGlIds,
            moduleGlIds,
            targetGlIds
        });

        if (!moduleTypeId) {
            this.balanceSourceVariants = {};
            this.updateAvailableSources();
            console.log('[SummaryConfig] Skipping file-config fetch (missing module selection)');
            return;
        }

        if (reconType === 'BRANCH' && !this.isPerBranchSummaryMode()) {
            this.summaryService.getAllReconBranches().subscribe({
                next: (branches) => {
                    this.balanceSourceVariants = this.buildBranchBalanceSourceVariants(branches);
                    this.updateAvailableSources();
                },
                error: (error) => {
                    console.error('[SummaryConfig] Failed to fetch branch configs for summary balances', {
                        moduleTypeId,
                        error
                    });
                    this.balanceSourceVariants = {};
                    this.updateAvailableSources();
                }
            });
            return;
        }

        console.log('[SummaryConfig] Fetching file configs by module type', {
            moduleTypeId,
            endpoint: `/api/v1/file-configs/module-type/${moduleTypeId}`
        });
        this.summaryService.getFileConfigsByModuleTypeId(moduleTypeId).subscribe({
            next: (moduleConfigs) => {
                console.log('[SummaryConfig] File configs fetched', {
                    moduleTypeId,
                    total: (moduleConfigs || []).length,
                    moduleConfigs
                });
                const filtered = (moduleConfigs || []).filter((config) =>
                    targetGlIds.includes(Number(config?.glMaintenanceId))
                );
                console.log('[SummaryConfig] File configs after GL filter', {
                    targetGlIds,
                    filteredCount: filtered.length,
                    filtered
                });
                this.balanceSourceVariants = this.buildBalanceSourceVariants(filtered);
                this.updateAvailableSources();
            },
            error: (error) => {
                console.error('[SummaryConfig] Failed to fetch file configs by module type', {
                    moduleTypeId,
                    error
                });
                this.balanceSourceVariants = {};
                this.updateAvailableSources();
            }
        });
    }

    private buildBalanceSourceVariants(fileConfigs: any[]): Record<string, BalanceSourceVariant[]> {
        const variants: Record<string, BalanceSourceVariant[]> = {};
        const addVariant = (baseKey: string, tag: string, type: string) => {
            if (!baseKey || (!tag && !type)) return;
            if (!variants[baseKey]) variants[baseKey] = [];
            const key = this.encodeBalanceSourceVariant(baseKey, { tag, type });
            if (variants[baseKey].some((entry) => entry.key === key)) return;
            variants[baseKey].push({ key, label: this.formatSource(key) });
        };

        (fileConfigs || []).forEach((config) => {
            const sourceType = this.normalizeEnumValue(config?.sourceType);
            const fileType = this.normalizeEnumValue(config?.fileType);
            const fileName = (config?.fileName || '').toString().trim();
            const normalizedSourceType = this.toBalanceSourceSuffix(sourceType);
            if (!normalizedSourceType) return;

            addVariant(`balance_closing_balance_${normalizedSourceType}`, fileName, fileType);
            addVariant(`balance_opening_balance_${normalizedSourceType}`, fileName, fileType);
        });

        return variants;
    }

    private buildBranchBalanceSourceVariants(branches: any[]): Record<string, BalanceSourceVariant[]> {
        const variants: Record<string, BalanceSourceVariant[]> = {};
        const addVariant = (baseKey: string, branchName: string, branchCode: string) => {
            const normalizedBranchName = (branchName || '').trim();
            const normalizedBranchCode = (branchCode || '').trim();
            if (!baseKey || (!normalizedBranchName && !normalizedBranchCode)) return;
            if (!variants[baseKey]) variants[baseKey] = [];
            const key = this.encodeBalanceSourceVariant(baseKey, {
                branchName: normalizedBranchName,
                branchCode: normalizedBranchCode
            });
            if (variants[baseKey].some((entry) => entry.key === key)) return;
            variants[baseKey].push({ key, label: this.formatSource(key) });
        };

        const sortedBranches = (branches || [])
            .slice()
            .sort((a, b) => {
                const aCode = ((a?.branchCode || a?.floatCode || '') + '').trim().toUpperCase();
                const bCode = ((b?.branchCode || b?.floatCode || '') + '').trim().toUpperCase();
                const codeCompare = aCode.localeCompare(bCode, undefined, { numeric: true, sensitivity: 'base' });
                if (codeCompare !== 0) {
                    return codeCompare;
                }
                const aName = ((a?.branchName || a?.name || '') + '').trim().toUpperCase();
                const bName = ((b?.branchName || b?.name || '') + '').trim().toUpperCase();
                return aName.localeCompare(bName, undefined, { sensitivity: 'base' });
            });

        sortedBranches.forEach((branch) => {
            const branchName = (branch?.branchName || branch?.name || '').toString().trim();
            const branchCode = (branch?.branchCode || branch?.floatCode || '').toString().trim();
            if (!branchName && !branchCode) {
                return;
            }

            STANDARD_BALANCE_SOURCE_TYPES.forEach((sourceType) => {
                const suffix = this.toBalanceSourceSuffix(sourceType);
                if (!suffix) {
                    return;
                }
                addVariant(`balance_closing_balance_${suffix}`, branchName, branchCode);
                addVariant(`balance_opening_balance_${suffix}`, branchName, branchCode);
            });
        });

        return variants;
    }

    get transactionSectionSources(): string[] {
        if (!this.statuses || this.statuses.length === 0) {
            return [];
        }
        return this.statuses.flatMap((s) => this.getStatusSourceKeys(s));
    }

    addCalculation(): void {
        if (this.calculationBuilderMode === 'grouped') {
            this.saveGroupedCalculation();
            return;
        }

        this.applySelectedCellOutputName();
        if (!this.validateNoDuplicateWorksheetOutputNames()) {
            return;
        }
        this.refreshCalculationsFromWorksheet();

        this.updateAvailableSources();
        this.calculations = [...this.calculations];
        this.cdr.detectChanges();
        this.saveDraft();
    }

    setCalculationBuilderMode(mode: CalculationBuilderMode): void {
        if (this.calculationBuilderMode === mode) {
            return;
        }

        this.calculationBuilderMode = mode;

        if (mode === 'worksheet') {
            if (!this.hasWorksheetContent() && this.calculations.length > 0) {
                this.buildWorksheetFromCalculations();
            }
            this.syncSelectedCellEditor();
        } else {
            this.resetGroupedDraft();
        }

        this.saveDraft();
    }

    private saveGroupedCalculation(): void {
        const computedName = (this.calculationForm.get('computed_name')?.value || '').trim();
        if (!computedName || !this.isValidExpressionGroup(this.draftExpression)) {
            this.notificationService.alertError('Build a valid grouped expression and assign a result name');
            return;
        }
        const duplicateIndex = this.calculations.findIndex((calc, index) =>
            index !== this.editedCalculationIndex && this.normalizeOutputNameKey(calc.computed_name) === this.normalizeOutputNameKey(computedName)
        );
        if (duplicateIndex > -1) {
            this.notificationService.alertError(`Duplicate output name detected: ${computedName}`);
            return;
        }

        const newCalc: CalculationStep = {
            expression: this.cloneGroupNode(this.draftExpression),
            computed_name: computedName
        };

        if (this.isEditingCalculation) {
            this.calculations[this.editedCalculationIndex] = newCalc;
        } else {
            this.calculations = [...this.calculations, newCalc];
        }

        this.calculations = [...this.calculations];
        this.isEditingCalculation = false;
        this.editedCalculationIndex = -1;
        this.buildWorksheetFromCalculations();
        this.updateAvailableSources();
        this.resetGroupedDraft();
        this.cdr.detectChanges();
        this.saveDraft();
    }

    resetCalculationForm(): void {
        this.initializeWorksheet();
        this.calculationForm.reset({ computed_name: '' });
        this.calculationForm.get('computed_name')?.setValidators([Validators.required]);
        this.calculationForm.get('computed_name')?.updateValueAndValidity();
        this.resetGroupedDraft();
        this.updateAvailableSources();
    }

    editCalculation(calc: CalculationStep, index: number): void {
        if (this.calculationBuilderMode === 'grouped') {
            this.isEditingCalculation = true;
            this.editedCalculationIndex = index;
            this.calculationForm.patchValue({
                computed_name: calc.computed_name || (calc as any).computedValueName || ''
            });
            this.draftExpression = this.cloneGroupNode(calc.expression);
            this.selectedGroupId = this.draftExpression.id;
            this.calculationForm.updateValueAndValidity();
            this.updateAvailableSources();
            this.cdr.detectChanges();
            this.saveDraft();
            return;
        }

        const outputAddress = this.findOutputCellAddress(calc.computed_name);
        if (outputAddress) {
            this.selectCell(outputAddress);
        }
    }

    removeCalculation(index: number): void {
        if (this.calculationBuilderMode === 'grouped') {
            this.calculations.splice(index, 1);
            this.calculations = [...this.calculations];
            if (this.isEditingCalculation && this.editedCalculationIndex === index) {
                this.isEditingCalculation = false;
                this.editedCalculationIndex = -1;
                this.resetGroupedDraft();
            } else if (this.isEditingCalculation && this.editedCalculationIndex > index) {
                this.editedCalculationIndex--;
            }
            this.buildWorksheetFromCalculations();
            this.updateAvailableSources();
            this.saveDraft();
            return;
        }

        const calculation = this.calculations[index];
        if (!calculation) {
            return;
        }

        const outputAddress = this.findOutputCellAddress(calculation.computed_name);
        if (outputAddress) {
            this.clearWorksheetDependencyChain(outputAddress);
        }

        this.refreshCalculationsFromWorksheet();
        this.updateAvailableSources();
        this.saveDraft();
    }

    formatSource(source: string): string {
        if (!source) return '';
        const chargeLabel = this.formatChargeSectionSource(source);
        if (chargeLabel) return chargeLabel;
        const metadata = this.parseBalanceSourceMetadata(source);
        const baseSource = metadata.baseKey;
        const withBalanceMetadata = (label: string): string => {
            if (!baseSource.startsWith('balance_')) {
                return label;
            }
            if (metadata.branchName || metadata.branchCode) {
                const branchLabel = metadata.branchName && metadata.branchCode
                    ? `${metadata.branchName} (${metadata.branchCode})`
                    : (metadata.branchName || metadata.branchCode);
                return `${label} - ${branchLabel}`;
            }
            const extras: string[] = [];
            if (metadata.tag) extras.push(`from file: ${metadata.tag}`);
            if (metadata.type) extras.push(`type: ${metadata.type}`);
            return extras.length > 0 ? `${label} (${extras.join(', ')})` : label;
        };
        const sourceWithoutPrefix = source
            .replace(/\|.*$/g, '')
            .replace(/^(balance|status)_/i, '')
            .replace(/_split_credits_debits/ig, '');
        const splitMatch = sourceWithoutPrefix.match(/^(.*)_(credit|debit)_(source|destination)$/i);
        if (splitMatch) {
            const baseName = (splitMatch[1] || '')
                .replace(/_/g, ' ')
                .replace(/\b\w/g, l => l.toUpperCase())
                .trim();
            const creditDebit = (splitMatch[2] || '').toLowerCase();
            const side = (splitMatch[3] || '').toLowerCase();
            const label = `${creditDebit} ${baseName}`.replace(/\b\w/g, l => l.toUpperCase()).trim();
            return withBalanceMetadata(baseName ? `${label} (${side})` : `${creditDebit} (${side})`);
        }
        const sourceMatch = sourceWithoutPrefix.match(/^(.*)_(source|destination|sweeping_summary|revenue_collection)$/i);

        if (sourceMatch) {
            const baseName = (sourceMatch[1] || '')
                .replace(/_/g, ' ')
                .replace(/\b\w/g, l => l.toUpperCase())
                .trim();
            const side = (sourceMatch[2] || '')
                .replace(/_/g, ' ')
                .toLowerCase();
            return withBalanceMetadata(baseName ? `${baseName} (${side})` : side);
        }

        const baseLabel = sourceWithoutPrefix.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
        return withBalanceMetadata(baseLabel);
    }

    /** Charge section keys always end in "_source" (Source Filter is hidden/silently
     * defaulted for the Charge status), so the generic "(source)"/"(destination)" suffix
     * formatSource would normally produce is meaningless there — show the selected Charge
     * Basis instead. Returns null when the key isn't a Charge section key (or its owning
     * status can't be found), so the caller falls back to the generic formatting. */
    private formatChargeSectionSource(source: string): string | null {
        const raw = (source || '').replace(/\|.*$/g, '');
        if (!/^status_charge(_|$)/i.test(raw)) {
            return null;
        }
        const matched = this.statuses.find((s) => s?.statusId === 'CHARGE' && this.getStatusSourceKeys(s).includes(raw));
        const basisLabel = matched?.chargeBasisLabel;
        if (!basisLabel || basisLabel === 'N/A') {
            return null;
        }
        // The key's trailing segment is now the (basis-derived) slug, not source/destination,
        // so tell credit/debit apart by which split variant this key actually is, not by
        // pattern-matching the tail.
        if (matched.splitCreditsDebits) {
            if (raw === this.getStatusSourceKeyWithSplit(matched, 'debit')) {
                return `Debit Charge (${basisLabel})`;
            }
            if (raw === this.getStatusSourceKeyWithSplit(matched, 'credit')) {
                return `Credit Charge (${basisLabel})`;
            }
        }
        return `Charge (${basisLabel})`;
    }

    selectExpressionGroup(groupId: string): void {
        this.selectedGroupId = groupId;
    }

    isGroupSelected(groupId: string): boolean {
        return this.selectedGroupId === groupId;
    }

    onExpressionTokenDragStart(event: DragEvent, payload: { type: 'source' | 'operator'; value: string }): void {
        if (!event.dataTransfer) return;
        event.dataTransfer.setData('application/json', JSON.stringify(payload));
        event.dataTransfer.effectAllowed = 'copy';
    }

    allowExpressionDrop(event: DragEvent): void {
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'copy';
        }
    }

    onExpressionDrop(event: DragEvent, groupId: string): void {
        event.preventDefault();
        const raw = event.dataTransfer?.getData('application/json');
        if (!raw) return;

        try {
            const payload = JSON.parse(raw);
            if (payload?.type === 'source') {
                this.addSourceToGroup(groupId, payload.value);
            } else if (payload?.type === 'operator') {
                this.addOperatorToGroup(groupId, payload.value as CalculationOperatorValue);
            }
        } catch (error) {
            console.error('Failed to parse expression payload', error);
        }
    }

    addSourceToSelectedGroup(source: string): void {
        if (!this.selectedGroupId) return;
        this.addSourceToGroup(this.selectedGroupId, source);
    }

    addOperatorToSelectedGroup(operator: CalculationOperatorValue): void {
        if (!this.selectedGroupId) return;
        this.addOperatorToGroup(this.selectedGroupId, operator);
    }

    addGroupToSelectedGroup(): void {
        if (!this.selectedGroupId) return;

        const group = this.findGroupNode(this.draftExpression, this.selectedGroupId);
        if (!group || !this.groupExpectsValue(group)) {
            this.notificationService.alertError('A new bracket group can only be added where a value is expected');
            return;
        }

        const newGroup = this.createGroupNode();
        group.items.push(newGroup);
        this.selectedGroupId = newGroup.id;
        this.saveDraft();
    }

    removeExpressionNode(nodeId: string): void {
        if (nodeId === this.draftExpression.id) {
            this.resetCalculationForm();
            this.saveDraft();
            return;
        }

        if (this.removeNodeFromGroup(this.draftExpression, nodeId)) {
            if (this.selectedGroupId === nodeId) {
                this.selectedGroupId = this.draftExpression.id;
            }
            this.saveDraft();
        }
    }

    clearExpressionDraft(): void {
        if (this.calculationBuilderMode === 'grouped') {
            this.resetGroupedDraft();
        } else {
            this.resetCalculationForm();
        }
        this.saveDraft();
    }

    isCalculationDraftValid(): boolean {
        if (this.calculationBuilderMode === 'grouped') {
            const name = (this.calculationForm.get('computed_name')?.value || '').trim();
            return !!name && this.isValidExpressionGroup(this.draftExpression);
        }

        return this.worksheetOutputCells.length > 0;
    }

    formatCalculationExpression(calc: CalculationStep): string {
        if (this.calculationBuilderMode === 'grouped') {
            return this.formatExpressionGroup(calc.expression);
        }

        return this.worksheetOutputPreviewByName[this.normalizeOutputNameKey(calc.computed_name)] || this.formatExpressionGroup(calc.expression);
    }

    onSubmit(): void {
        if (this.hasDuplicateCustomBalanceNameInList()) {
            this.notificationService.alertError('Duplicate custom balance name detected: names must be unique (ignoring case and spaces)');
            return;
        }

        if (this.showSummaryScopeSelector && this.step1Form.value.summaryScope === 'PER_GL' && (this.step1Form.value.glMaintenanceIds || []).length === 0) {
            this.notificationService.alertError('Select at least one GL account for per-GL summaries');
            return;
        }

        if (this.calculationBuilderMode === 'worksheet') {
            this.applySelectedCellOutputName();
            if (!this.validateNoDuplicateWorksheetOutputNames()) {
                return;
            }
            this.refreshCalculationsFromWorksheet();

            if (!this.hasWorksheetContent()) {
                this.notificationService.alertError('Add at least one worksheet item (section, value, or calculation)');
                return;
            }
        } else {
            const duplicateGroupedNames = this.findDuplicateNames(this.calculations.map((calc) => calc.computed_name));
            if (duplicateGroupedNames.length > 0) {
                this.notificationService.alertError(`Duplicate output names detected: ${duplicateGroupedNames.join(', ')}`);
                return;
            }
            if (this.calculations.length === 0) {
                this.notificationService.alertError('At least one calculation is required');
                return;
            }
        }

        this.isLoading = true;

        const payload: any = {
            moduleTypeId: Number(this.step1Form.value.moduleTypeId),
            summaryScope: this.step1Form.value.summaryScope || 'GENERAL',
            branchMode: this.isSelectedBranchModule() ? (this.step1Form.value.branchMode || 'ACCUMULATED') : 'ACCUMULATED',
            glMaintenanceId: null,
            glMaintenanceIds: this.step1Form.value.summaryScope === 'PER_GL'
                ? (this.step1Form.value.glMaintenanceIds || []).map((id: any) => Number(id))
                : [],
            headerConfig: this.headerRows,
            headerOrientation: this.headerOrientation,
            submissionSource: this.calculationBuilderMode === 'worksheet' ? 'WORKSHEET' : 'BUILDER',
            summaryComputationTree: this.calculationBuilderMode === 'worksheet'
                ? {
                    version: 2,
                    displayColumns: this.summaryDisplayColumns,
                    sheet: this.serializeWorksheet(),
                    calculations: this.serializeCalculations()
                }
                : {
                    version: 2,
                    displayColumns: this.summaryDisplayColumns,
                    calculations: this.serializeCalculations()
                },
            customBalances: this.buildCustomBalancesPayload(),
            balances: this.balances.map(({ displayType, ...rest }) => rest),
            statuses: this.statuses.map(({
                includePendingLabel,
                outstandingOnlyLabel,
                includeChargesLabel,
                splitCreditsDebitsLabel,
                chargeModeLabel,
                inlineChargeFieldLabel,
                displayColumnsLabel,
                chargeBasisLabel,
                fromLabel,
                useOriginalAmountLabel,
                ...rest
            }) => rest),
            movementSection: this.supportsCreditAmortization
                ? { enabled: this.movementSectionEnabled, outputName: this.movementSectionOutputName || 'Movement Breakdown', displayColumns: this.summaryDisplayColumns }
                : { enabled: false, outputName: this.movementSectionOutputName || 'Movement Breakdown', displayColumns: this.summaryDisplayColumns }
        };

        if (this.mode === 'edit' && this.summaryId) {
            payload.id = this.summaryId;
            this.summaryService.update(payload).subscribe({
                next: () => {
                    this.notificationService.alertSuccess('Summary updated successfully');
                    this.clearDraft();
                    this.router.navigate(['/admin/configurations/summary']);
                },
                error: (err) => {
                    this.isLoading = false;
                    this.notificationService.alertError('Failed to update summary: ' + (err.error?.message || err.message));
                }
            });
        } else {
            this.summaryService.create(payload).subscribe({
                next: () => {
                    this.notificationService.alertSuccess('Summary created successfully');
                    this.clearDraft();
                    this.router.navigate(['/admin/configurations/summary']);
                },
                error: (err) => {
                    this.isLoading = false;

                    // Extract error details
                    let errorCode = err.error?.errorCode || err.error?.code || '';
                    let msg = err.error?.message || err.message || 'An error occurred';

                    if (err.error && typeof err.error === 'string') {
                        msg = err.error;
                    } else if (typeof err === 'string') {
                        msg = err;
                    }

                    console.log('Error → status:', err.status, 'code:', errorCode, 'msg:', msg);

                    // Detect duplicate entry
                    if (
                        err.status === 500 ||
                        errorCode === 'DUPLICATE_RECORD_EXISTS' ||
                        (msg && (msg.toLowerCase().includes('duplicate') || msg.toLowerCase().includes('already exists')))
                    ) {
                        console.log('Detected duplicate – opening dialog');
                        const dialogRef = this.dialog.open(ConfirmDialogComponent, {
                            disableClose: true,
                            width: '520px',
                            maxWidth: '90vw',
                            panelClass: 'app-confirm-dialog',
                            data: {
                                title: 'Duplicate Configuration',
                                message: 'A summary configuration for this module type already exists.',
                                confirmText: 'OK',
                                cancelText: ''
                            }
                        });
                        dialogRef.afterClosed().subscribe(() => {
                            console.log('Duplicate dialog closed');
                        });
                    } else {
                        console.log('Non-duplicate error – showing alert');
                        this.notificationService.alertError('Failed to create summary: ' + msg);
                    }
                }
            });
        }
    }

    onCancel(): void {
        if (this.step1Form.dirty || this.calculationForm.dirty || this.balanceForm.dirty || this.headerForm.dirty || 
            this.statusForm.dirty || this.balances.length > 0 || this.statuses.length > 0 || 
            this.calculations.length > 0 || this.headerRows.length > 0) {
            const dialogRef = this.dialog.open(ConfirmDialogComponent, {
                disableClose: true,
                width: "70vw",
                maxWidth: "90vw",
                panelClass: "app-confirm-dialog",
                data: {
                    title: "Unsaved Changes",
                    message: "You have unsaved changes. If you leave now, your changes will be lost.",
                    confirmText: "Leave",
                    cancelText: "Stay",
                },
            });
        
            dialogRef.afterClosed().subscribe((confirmed) => {
                if (confirmed) {
                    this.router.navigate(["/admin/configurations/summary"]);
                }
            });
        } else {
            this.router.navigate(["/admin/configurations/summary"]);
        }
    }

    private updateCustomBalanceValidators(type: string): void {
        const fromControl = this.balanceForm.get('from');
        const balanceNameControl = this.balanceForm.get('balanceName');
        const calculationControl = this.balanceForm.get('calculation');
        const isCustom = type === 'CUSTOM_BALANCE';
        const fromValue = fromControl?.value;

        if (isCustom) {
            if (fromValue && !['CALCULATION', 'FILE'].includes(fromValue)) {
                fromControl?.setValue('');
            }
            fromControl?.setValidators([Validators.required]);
            balanceNameControl?.setValidators([Validators.required]);
            if (fromControl?.value === 'CALCULATION') {
                calculationControl?.setValidators([Validators.required]);
            } else {
                calculationControl?.clearValidators();
                calculationControl?.setValue('');
            }
        } else {
            if (fromValue && !STANDARD_BALANCE_SOURCE_TYPES.includes(fromValue)) {
                fromControl?.setValue('');
            }
            fromControl?.setValidators([Validators.required]);
            balanceNameControl?.clearValidators();
            calculationControl?.clearValidators();
            balanceNameControl?.setValue('');
            calculationControl?.setValue('');
        }

        fromControl?.updateValueAndValidity({ emitEvent: false });
        balanceNameControl?.updateValueAndValidity({ emitEvent: false });
        calculationControl?.updateValueAndValidity({ emitEvent: false });
    }

    private withBalanceDisplay(balance: any): any {
        const normalizedType = this.normalizeEnumValue(balance?.type);
        const normalizedFrom = this.normalizeEnumValue(balance?.from || balance?.obtainFrom);
        const displayType = normalizedType === 'CUSTOM_BALANCE' && balance?.balanceName
            ? balance.balanceName
            : this.formatSource(normalizedType);

        return {
            ...balance,
            type: normalizedType,
            from: normalizedFrom,
            displayType
        };
    }

    private buildCustomBalancesPayload(): Record<string, any> {
        const customBalances: Record<string, any> = {};

        this.balances.forEach((balance) => {
            if (balance?.type !== 'CUSTOM_BALANCE') return;

            const key = this.getBalanceSourceKey(balance);
            customBalances[key] = {
                from: balance.from || '',
                balanceName: balance.balanceName || '',
                obtainedBy: balance.from === 'CALCULATION' ? 'CALCULATION' : balance.from || '',
                calculation: balance.from === 'CALCULATION'
                    ? this.normalizeCustomBalanceCalculation(balance.calculation || '')
                    : ''
            };
        });

        return customBalances;
    }

    private getBalanceSourceKey(balance: any): string {
        const type = (balance?.type || '').toLowerCase();
        const from = (balance?.from || '').toLowerCase();
        const customName = (balance?.balanceName || '').toLowerCase().trim().replace(/\s+/g, '_');

        if (type === 'custom_balance' && customName) {
            return `balance_${type}_${customName}`;
        }

        return `balance_${type}_${from}`;
    }

    private getStatusSourceKey(status: any): string {
        return this.getStatusSourceKeyWithSplit(status);
    }

    private propagateEditedSourceReferences(oldSources: string[], newSources: string[]): void {
        const renameMap = this.buildSourceRenameMap(oldSources, newSources);
        if (renameMap.size === 0) {
            return;
        }

        this.renameWorksheetCellSources(renameMap);
        this.renameCalculationSources(renameMap);
        this.renameDraftExpressionSources(renameMap);

        if (this.selectedWorksheetCellSource) {
            this.selectedWorksheetCellSource = renameMap.get(this.selectedWorksheetCellSource) || this.selectedWorksheetCellSource;
        }

        if (this.calculationBuilderMode === 'worksheet') {
            this.refreshCalculationsFromWorksheet();
            this.syncSelectedCellEditor();
        } else {
            this.buildWorksheetFromCalculations();
        }
    }

    private buildSourceRenameMap(oldSources: string[], newSources: string[]): Map<string, string> {
        const oldList = (oldSources || []).filter(Boolean);
        const newList = (newSources || []).filter(Boolean);
        const map = new Map<string, string>();

        if (oldList.length === 0 || newList.length === 0) {
            return map;
        }

        if (oldList.length === newList.length) {
            for (let index = 0; index < oldList.length; index++) {
                if (oldList[index] !== newList[index]) {
                    map.set(oldList[index], newList[index]);
                }
            }
            return map;
        }

        if (newList.length === 1) {
            oldList.forEach((source) => {
                if (source !== newList[0]) {
                    map.set(source, newList[0]);
                }
            });
            return map;
        }

        if (oldList.length === 1) {
            if (oldList[0] !== newList[0]) {
                map.set(oldList[0], newList[0]);
            }
            return map;
        }

        const lastNew = newList[newList.length - 1];
        oldList.forEach((source, index) => {
            const mapped = newList[index] || lastNew;
            if (source !== mapped) {
                map.set(source, mapped);
            }
        });
        return map;
    }

    private renameWorksheetCellSources(renameMap: Map<string, string>): void {
        Object.values(this.worksheetCells).forEach((cell) => {
            if (!cell?.source) {
                return;
            }
            cell.source = renameMap.get(cell.source) || cell.source;
        });
    }

    private renameCalculationSources(renameMap: Map<string, string>): void {
        this.calculations.forEach((calculation) => {
            this.renameGroupNodeSources(calculation.expression, renameMap);
        });
        this.calculations = [...this.calculations];
    }

    private renameDraftExpressionSources(renameMap: Map<string, string>): void {
        this.renameGroupNodeSources(this.draftExpression, renameMap);
    }

    private renameGroupNodeSources(group: CalculationGroupNode, renameMap: Map<string, string>): void {
        if (!group?.items?.length) {
            return;
        }

        group.items.forEach((item) => {
            if (item.type === 'source') {
                item.source = renameMap.get(item.source) || item.source;
                return;
            }

            if (item.type === 'group') {
                this.renameGroupNodeSources(item, renameMap);
            }
        });
    }

    private getStatusSourceKeys(status: any): string[] {
        if (!status?.splitCreditsDebits) {
            return [this.getStatusSourceKeyWithSplit(status)];
        }

        return [
            this.getStatusSourceKeyWithSplit(status, 'debit'),
            this.getStatusSourceKeyWithSplit(status, 'credit')
        ];
    }

    private getStatusSourceKeyWithSplit(status: any, creditDebit?: 'credit' | 'debit'): string {
        const statusName = (status?.statusName || '').toLowerCase().trim().replace(/\s+/g, '_');
        // Source Filter is hidden/silently defaulted for Charge, so "from" carries no real
        // distinguishing value there — key on the selected Charge Basis instead so two Charge
        // entries with different bases don't collide onto the same worksheet source key.
        const from = status?.statusId === 'CHARGE'
            ? this.slugifyForSourceKey(status?.chargeBasisStatusId)
            : (status?.from || '').toLowerCase();
        const pendingSegment = status?.includePending ? '_plus_pending' : '';
        const outstandingOnlySegment = status?.includePending && status?.outstandingOnly ? '_outstanding_only' : '';
        const chargesSegment = status?.includeCharges ? '_plus_charges' : '';
        const splitSegment = status?.splitCreditsDebits ? '_split_credits_debits' : '';
        const creditDebitSegment = creditDebit ? `_${creditDebit}` : '';
        return `status_${statusName}${pendingSegment}${outstandingOnlySegment}${chargesSegment}${splitSegment}${creditDebitSegment}_${from}`;
    }

    /** Normalizes a raw value (e.g. a Charge Basis id) into a stable worksheet-key segment.
     * Must stay in lockstep with the backend's identical slugification in SummaryService. */
    private slugifyForSourceKey(value: any): string {
        const normalized = (value ?? '').toString().trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
        return normalized || 'unset';
    }

    private normalizeStatuses(statuses: any[], fallbackColumns: StatusDisplayColumnConfig[] = this.summaryDisplayColumns): any[] {
        return (statuses || []).map((status) => ({
            ...status,
            displayColumns: this.normalizeStatusDisplayColumns(status?.displayColumns || fallbackColumns),
            creditDisplayColumns: this.normalizeStatusDisplayColumns(status?.creditDisplayColumns || status?.displayColumns || fallbackColumns),
            debitDisplayColumns: this.normalizeStatusDisplayColumns(status?.debitDisplayColumns || status?.displayColumns || fallbackColumns),
            from: this.normalizeEnumValue(status?.from || status?.obtainFrom),
            includePending: !!status?.includePending,
            outstandingOnly: !!status?.outstandingOnly,
            includeCharges: !!status?.includeCharges,
            chargeMode: status?.chargeMode || 'RELATED_TXN',
            inlineChargeField: status?.inlineChargeField || '',
            splitCreditsDebits: !!status?.splitCreditsDebits,
            useOriginalAmount: !!status?.useOriginalAmount,
            displayColumnsLabel: status?.splitCreditsDebits
                ? this.formatSplitStatusColumns(
                    status?.creditDisplayColumns || status?.displayColumns || fallbackColumns,
                    status?.debitDisplayColumns || status?.displayColumns || fallbackColumns
                )
                : this.formatStatusColumns(status?.displayColumns || fallbackColumns),
            includePendingLabel: status?.includePending ? 'Yes' : 'No',
            outstandingOnlyLabel: status?.includePending && status?.outstandingOnly ? 'Yes' : 'No',
            includeChargesLabel: status?.includeCharges ? 'Yes' : 'No',
            chargeModeLabel: status?.includeCharges ? ((status?.chargeMode || 'RELATED_TXN') === 'INLINE_COLUMN' ? 'Inline Column' : 'Related Transactions') : 'N/A',
            inlineChargeFieldLabel: status?.includeCharges && (status?.chargeMode || 'RELATED_TXN') === 'INLINE_COLUMN'
                ? (status?.inlineChargeField || 'N/A')
                : 'N/A',
            splitCreditsDebitsLabel: status?.splitCreditsDebits ? 'Yes' : 'No',
            useOriginalAmountLabel: status?.useOriginalAmount ? 'Original Amount' : 'Tran Amount',
            fromLabel: this.formatSourceLabel(status?.statusId, status?.from, status?.chargeBasisLabel)
        }));
    }

    addSummaryDisplayColumn(): void {
        const type = this.summaryDisplayColumnType;
        const field = (this.selectedSummaryDisplayColumnField || '').trim();
        const template = (this.selectedSummaryDisplayColumnTemplate || '').trim();
        const editingIndex = this.editingSummaryDisplayColumnIndex;
        if (type === 'field' && !field) {
            this.notificationService.alertError('Select a transaction column to display');
            return;
        }
        if (type === 'template' && !template) {
            this.notificationService.alertError('Enter a custom column template');
            return;
        }

        const label = (this.selectedSummaryDisplayColumnLabel || this.getDefaultStatusColumnLabel(field)).trim();
        if (!label) {
            this.notificationService.alertError('Enter a column header label');
            return;
        }

        if (type === 'field' && this.summaryDisplayColumns.some((column, index) =>
            index !== editingIndex && column.type !== 'template' && column.field === field
        )) {
            this.notificationService.alertError('That transaction column has already been added');
            return;
        }

        if (type === 'template' && this.summaryDisplayColumns.some((column, index) =>
            index !== editingIndex && column.type === 'template' && (column.template || '') === template
        )) {
            this.notificationService.alertError('That custom column template has already been added');
            return;
        }

        const nextColumn: StatusDisplayColumnConfig = {
            type,
            field: type === 'template' ? '' : field,
            label,
            template: type === 'template' ? template : ''
        };

        if (editingIndex !== null && editingIndex >= 0 && editingIndex < this.summaryDisplayColumns.length) {
            const columns = [...this.summaryDisplayColumns];
            columns[editingIndex] = nextColumn;
            this.summaryDisplayColumns = columns;
        } else {
            this.summaryDisplayColumns = [...this.summaryDisplayColumns, nextColumn];
        }
        this.resetSummaryDisplaySelection();
        this.saveDraft();
    }

    addSplitSummaryDisplayColumn(target: 'credit' | 'debit'): void {
        const editor = this.getSplitDisplayColumnEditor(target);
        const type = editor.type;
        const field = (editor.field || '').trim();
        const template = (editor.template || '').trim();
        const editingIndex = this.editingSplitSummaryDisplayColumnIndex[target];
        if (type === 'field' && !field) {
            this.notificationService.alertError(`Select a transaction column to display for ${target} columns`);
            return;
        }
        if (type === 'template' && !template) {
            this.notificationService.alertError(`Enter a custom column template for ${target} columns`);
            return;
        }

        const label = (editor.label || this.getDefaultStatusColumnLabel(field)).trim();
        if (!label) {
            this.notificationService.alertError('Enter a column header label');
            return;
        }

        const existingColumns = this.getSplitSummaryDisplayColumns(target);
        if (type === 'field' && existingColumns.some((column, index) =>
            index !== editingIndex && column.type !== 'template' && column.field === field
        )) {
            this.notificationService.alertError(`That transaction column has already been added for ${target} columns`);
            return;
        }

        if (type === 'template' && existingColumns.some((column, index) =>
            index !== editingIndex && column.type === 'template' && (column.template || '') === template
        )) {
            this.notificationService.alertError(`That custom column template has already been added for ${target} columns`);
            return;
        }

        const nextColumn: StatusDisplayColumnConfig = {
            type,
            field: type === 'template' ? '' : field,
            label,
            template: type === 'template' ? template : ''
        };

        if (editingIndex !== null && editingIndex >= 0 && editingIndex < existingColumns.length) {
            const columns = [...existingColumns];
            columns[editingIndex] = nextColumn;
            this.setSplitSummaryDisplayColumns(target, columns);
        } else {
            this.setSplitSummaryDisplayColumns(target, [
                ...existingColumns,
                nextColumn
            ]);
        }
        this.resetSplitSummaryDisplaySelection(target);
        this.saveDraft();
    }

    addHeaderRow(): void {
        if (this.headerForm.invalid) {
            this.headerForm.markAllAsTouched();
            return;
        }

        const formValue = this.headerForm.value;
        const type = formValue.type;
        console.log('[HeaderCalc] addHeaderRow called', {
            type,
            formValue,
            headerCalculationExpression: this.headerCalculationExpression
        });
        const newRow: any = {
            label: (formValue.label || '').trim(),
            type
        };

        if (type === 'text') {
            newRow.value = (formValue.value || '').trim();
        } else if (type === 'field' || type === 'balance' || type === 'calculation') {
            if (type === 'calculation') {
                newRow.type = 'calculation';
                newRow.value = (this.headerCalculationExpression || '').trim();
            } else {
                // Persist as backend-supported "field" while keeping UI-specific type intent.
                newRow.type = 'field';
                newRow.field = formValue.field;
            }
        } else if (type === 'template') {
            newRow.template = (formValue.template || '').trim();
        }

        if (
            !newRow.label ||
            (type === 'text' && !newRow.value) ||
            ((type === 'field' || type === 'balance') && !newRow.field) ||
            (type === 'calculation' && !newRow.value) ||
            (type === 'template' && !newRow.template)
        ) {
            this.notificationService.alertError('Fill all required header fields');
            return;
        }

        this.headerRows = [...this.headerRows, newRow];
        this.headerForm.reset({ label: '', type: 'text', value: '', field: '', template: '' });
        this.headerCalculationExpression = '';
        this.refreshHeaderCalculationTokenOptions();
        this.saveDraft();
    }

    appendHeaderCalculationToken(token: string): void {
        const normalizedToken = (token || '').toString().trim();
        if (!normalizedToken) {
            console.log('[HeaderCalc] Ignored empty token click', { token });
            return;
        }
        const isOperatorToken = this.isHeaderCalcOperator(normalizedToken);
        const currentTokens = (this.headerCalculationExpression || '').trim().split(/\s+/).filter(Boolean);
        const lastToken = currentTokens.length > 0 ? currentTokens[currentTokens.length - 1] : '';
        const lastIsOperator = this.isHeaderCalcOperator(lastToken);

        if (currentTokens.length === 0 && isOperatorToken) {
            this.notificationService.alertError('Expression cannot start with an operator');
            return;
        }

        if (isOperatorToken && lastIsOperator) {
            this.notificationService.alertError('Add a value before adding another operator');
            return;
        }

        if (!isOperatorToken && currentTokens.length > 0 && !lastIsOperator) {
            this.notificationService.alertError('Add an operator before adding another value');
            return;
        }

        console.log('[HeaderCalc] Token click', {
            token: normalizedToken,
            before: this.headerCalculationExpression
        });
        const current = (this.headerCalculationExpression || '').trim();
        this.headerCalculationExpression = current ? `${current} ${normalizedToken}` : normalizedToken;
        this.headerForm.get('value')?.setValue(this.headerCalculationExpression, { emitEvent: false });
        console.log('[HeaderCalc] Expression updated', {
            after: this.headerCalculationExpression
        });
        this.cdr.detectChanges();
    }

    private isHeaderCalcOperator(token: string): boolean {
        return ['+', '-', '*', '/'].includes((token || '').trim());
    }

    onHeaderCalculationTokenClick(event: Event, token: string): void {
        event.preventDefault();
        event.stopPropagation();
        console.log('[HeaderCalc] onHeaderCalculationTokenClick fired', { token, eventType: event?.type });
        this.appendHeaderCalculationToken(token);
    }

    onHeaderCalculationTokenMouseDown(event: MouseEvent, token: string): void {
        event.preventDefault();
        event.stopPropagation();
        console.log('[HeaderCalc] onHeaderCalculationTokenMouseDown fired', { token, eventType: event?.type });
    }

    appendHeaderCalculationOperator(operator: string): void {
        console.log('[HeaderCalc] Operator click', { operator });
        this.appendHeaderCalculationToken(operator);
    }

    clearHeaderCalculation(): void {
        console.log('[HeaderCalc] Clear clicked', { before: this.headerCalculationExpression });
        this.headerCalculationExpression = '';
        this.headerForm.get('value')?.setValue('', { emitEvent: false });
        console.log('[HeaderCalc] Expression cleared');
    }

    getHeaderTypeDisplayLabel(row: { type: string; field?: string; template?: string }): string {
        const type = (row?.type || '').toLowerCase();
        if (type === 'field') {
            const field = (row?.field || '').trim();
            if (this.headerBalanceOptions.some((option) => option.value === field)) return 'balance';
            if (this.headerCalculationTokenOptionsList.some((option) => option.value === field)) return 'calculation';
            return 'field';
        }
        return type || 'field';
    }

    removeHeaderRow(index: number): void {
        this.headerRows.splice(index, 1);
        this.headerRows = [...this.headerRows];
        this.refreshHeaderCalculationTokenOptions();
        this.saveDraft();
    }

    removeSummaryDisplayColumn(index: number): void {
        this.summaryDisplayColumns.splice(index, 1);
        this.summaryDisplayColumns = [...this.summaryDisplayColumns];
        if (this.editingSummaryDisplayColumnIndex === index) {
            this.resetSummaryDisplaySelection();
        } else if (this.editingSummaryDisplayColumnIndex !== null && this.editingSummaryDisplayColumnIndex > index) {
            this.editingSummaryDisplayColumnIndex -= 1;
        }
        this.saveDraft();
    }

    removeSplitSummaryDisplayColumn(target: 'credit' | 'debit', index: number): void {
        const columns = this.getSplitSummaryDisplayColumns(target);
        columns.splice(index, 1);
        this.setSplitSummaryDisplayColumns(target, [...columns]);
        const editingIndex = this.editingSplitSummaryDisplayColumnIndex[target];
        if (editingIndex === index) {
            this.resetSplitSummaryDisplaySelection(target);
        } else if (editingIndex !== null && editingIndex > index) {
            this.editingSplitSummaryDisplayColumnIndex[target] = editingIndex - 1;
        }
        this.saveDraft();
    }

    moveSummaryDisplayColumnUp(index: number): void {
        if (index <= 0 || index >= this.summaryDisplayColumns.length) {
            return;
        }
        const columns = [...this.summaryDisplayColumns];
        [columns[index - 1], columns[index]] = [columns[index], columns[index - 1]];
        this.summaryDisplayColumns = columns;
        this.saveDraft();
    }

    moveSummaryDisplayColumnDown(index: number): void {
        if (index < 0 || index >= this.summaryDisplayColumns.length - 1) {
            return;
        }
        const columns = [...this.summaryDisplayColumns];
        [columns[index], columns[index + 1]] = [columns[index + 1], columns[index]];
        this.summaryDisplayColumns = columns;
        this.saveDraft();
    }

    moveSplitSummaryDisplayColumnUp(target: 'credit' | 'debit', index: number): void {
        const columns = [...this.getSplitSummaryDisplayColumns(target)];
        if (index <= 0 || index >= columns.length) {
            return;
        }
        [columns[index - 1], columns[index]] = [columns[index], columns[index - 1]];
        this.setSplitSummaryDisplayColumns(target, columns);
        this.saveDraft();
    }

    moveSplitSummaryDisplayColumnDown(target: 'credit' | 'debit', index: number): void {
        const columns = [...this.getSplitSummaryDisplayColumns(target)];
        if (index < 0 || index >= columns.length - 1) {
            return;
        }
        [columns[index], columns[index + 1]] = [columns[index + 1], columns[index]];
        this.setSplitSummaryDisplayColumns(target, columns);
        this.saveDraft();
    }

    onSummaryDisplayColumnsDrop(event: CdkDragDrop<StatusDisplayColumnConfig[]>): void {
        if (event.previousIndex === event.currentIndex) {
            return;
        }
        const columns = [...this.summaryDisplayColumns];
        moveItemInArray(columns, event.previousIndex, event.currentIndex);
        this.summaryDisplayColumns = columns;
        this.editingSummaryDisplayColumnIndex = this.getMovedIndex(this.editingSummaryDisplayColumnIndex, event.previousIndex, event.currentIndex);
        this.saveDraft();
    }

    onSplitSummaryDisplayColumnsDrop(target: 'credit' | 'debit', event: CdkDragDrop<StatusDisplayColumnConfig[]>): void {
        if (event.previousIndex === event.currentIndex) {
            return;
        }
        const columns = [...this.getSplitSummaryDisplayColumns(target)];
        moveItemInArray(columns, event.previousIndex, event.currentIndex);
        this.setSplitSummaryDisplayColumns(target, columns);
        this.editingSplitSummaryDisplayColumnIndex[target] = this.getMovedIndex(
            this.editingSplitSummaryDisplayColumnIndex[target],
            event.previousIndex,
            event.currentIndex
        );
        this.saveDraft();
    }

    startEditingSummaryDisplayColumn(index: number): void {
        const column = this.summaryDisplayColumns[index];
        if (!column) {
            return;
        }

        this.editingSummaryDisplayColumnIndex = index;
        this.summaryDisplayColumnType = column.type || 'field';
        this.selectedSummaryDisplayColumnField = column.type === 'template' ? '' : (column.field || '');
        this.summaryDisplayColumnSearch = column.type === 'template' ? '' : this.displaySummaryDisplayColumn(column);
        this.selectedSummaryDisplayColumnTemplate = column.type === 'template' ? (column.template || '') : '';
        this.selectedSummaryDisplayColumnLabel = column.label || this.getDefaultStatusColumnLabel(column.field);
    }

    startEditingSplitSummaryDisplayColumn(target: 'credit' | 'debit', index: number): void {
        const columns = this.getSplitSummaryDisplayColumns(target);
        const column = columns[index];
        if (!column) {
            return;
        }

        const editor = this.getSplitDisplayColumnEditor(target);
        this.editingSplitSummaryDisplayColumnIndex[target] = index;
        editor.type = column.type || 'field';
        editor.field = column.type === 'template' ? '' : (column.field || '');
        editor.search = column.type === 'template' ? '' : this.displaySummaryDisplayColumn(column);
        editor.template = column.type === 'template' ? (column.template || '') : '';
        editor.label = column.label || this.getDefaultStatusColumnLabel(column.field);
    }

    onSummaryDisplayColumnSelected(column: StatusDisplayColumnConfig): void {
        if (!column) {
            return;
        }

        this.selectedSummaryDisplayColumnField = column.field;
        this.summaryDisplayColumnSearch = this.displaySummaryDisplayColumn(column);
        if (!this.selectedSummaryDisplayColumnLabel.trim()) {
            this.selectedSummaryDisplayColumnLabel = column.label;
        }
    }

    onSplitSummaryDisplayColumnSelected(target: 'credit' | 'debit', column: StatusDisplayColumnConfig): void {
        if (!column) {
            return;
        }

        const editor = this.getSplitDisplayColumnEditor(target);
        editor.field = column.field;
        editor.search = this.displaySummaryDisplayColumn(column);
        if (!editor.label.trim()) {
            editor.label = column.label;
        }
    }

    onSummaryDisplayColumnTypeChange(type: 'field' | 'template'): void {
        this.summaryDisplayColumnType = type;
        this.selectedSummaryDisplayColumnField = '';
        this.summaryDisplayColumnSearch = '';
        this.selectedSummaryDisplayColumnTemplate = '';
        if (!this.selectedSummaryDisplayColumnLabel.trim()) {
            this.selectedSummaryDisplayColumnLabel = '';
        }
    }

    onSplitSummaryDisplayColumnTypeChange(target: 'credit' | 'debit', type: 'field' | 'template'): void {
        const editor = this.getSplitDisplayColumnEditor(target);
        editor.type = type;
        editor.field = '';
        editor.search = '';
        editor.template = '';
        if (!editor.label.trim()) {
            editor.label = '';
        }
    }

    displaySummaryDisplayColumn(column?: StatusDisplayColumnConfig | string | null): string {
        if (!column) {
            return '';
        }

        if (typeof column === 'string') {
            const matchingOption = this.availableStatusColumnOptions.find((option) =>
                option.field === column || option.label === column
            );

            if (matchingOption) {
                return `${matchingOption.label} (${matchingOption.field})`;
            }

            return column;
        }

        if (column.type === 'template') {
            return column.label || 'Custom Column';
        }

        const label = column.label || this.getDefaultStatusColumnLabel(column.field);
        const field = column.field || '';
        return field ? `${label} (${field})` : label;
    }

    filterSummaryDisplayColumnOptions(): StatusDisplayColumnConfig[] {
        const search = (this.summaryDisplayColumnSearch || '').trim().toLowerCase();
        return this.availableStatusColumnOptions
            .filter((option) => !this.summaryDisplayColumns.some((column) => column.field === option.field))
            .filter((option) =>
                !search ||
                option.label.toLowerCase().includes(search) ||
                option.field.toLowerCase().includes(search)
            );
    }

    filterSplitSummaryDisplayColumnOptions(target: 'credit' | 'debit'): StatusDisplayColumnConfig[] {
        const editor = this.getSplitDisplayColumnEditor(target);
        const search = (editor.search || '').trim().toLowerCase();
        return this.availableStatusColumnOptions
            .filter((option) => !this.getSplitSummaryDisplayColumns(target).some((column) => column.field === option.field))
            .filter((option) =>
                !search ||
                option.label.toLowerCase().includes(search) ||
                option.field.toLowerCase().includes(search)
            );
    }

    private normalizeStatusDisplayColumns(columns: any[]): StatusDisplayColumnConfig[] {
        const normalized: StatusDisplayColumnConfig[] = (columns || [])
            .map((column): StatusDisplayColumnConfig => {
                const type: 'field' | 'template' =
                    (column?.type || 'field').toString().trim().toLowerCase() === 'template'
                        ? 'template'
                        : 'field';

                const field = (column?.field || '').toString().trim();
                const label = (column?.label || '').toString().trim();
                const template = (column?.template || '').toString().trim();

                return {
                    type,
                    field: type === 'template' ? '' : field,
                    label: label || (type === 'template' ? 'Custom Column' : this.getDefaultStatusColumnLabel(field)),
                    template: type === 'template' ? template : ''
                };
            })
            .filter((column) => column.type === 'template' ? !!column.template : !!column.field);

        return normalized.length > 0 ? normalized : this.getDefaultStatusColumns();
    }

    private getDefaultStatusColumns(): StatusDisplayColumnConfig[] {
        return [
            { type: 'field', field: 'reconDate', label: 'Date', template: '' },
            { type: 'field', field: 'rrn', label: 'Ref No', template: '' },
            { type: 'field', field: 'tranParticular', label: 'Narration', template: '' },
            { type: 'field', field: 'tranAmount', label: 'Amount', template: '' },
            { type: 'field', field: 'aging', label: 'Aging', template: '' }
        ];
    }

    private getDefaultStatusColumnLabel(field: string): string {
        return this.availableStatusColumnOptions.find((option) => option.field === field)?.label || field;
    }

    private loadTransactionFieldOptions(): void {
        this.summaryService.getTransactionAvailableColumns().subscribe({
            next: (response: any) => {
                const apiColumns = Array.isArray(response?.columns) ? response.columns : [];
                const mapped = apiColumns
                    .filter((field: any) => typeof field === 'string' && field.trim().length > 0)
                    .map((field: string) => {
                        const cleaned = field.trim();
                        const existing = DEFAULT_STATUS_COLUMN_OPTIONS.find((option) => option.field === cleaned);
                        return {
                            field: cleaned,
                            label: existing?.label || this.toDisplayLabel(cleaned)
                        };
                    });

                const withSessionName = mapped.some((option) => option.field === 'sessionName')
                    ? mapped
                    : [...mapped, { field: 'sessionName', label: 'Session Name' }];

                const withComputedAging = withSessionName.some((option) => option.field === 'aging')
                    ? withSessionName
                    : [...withSessionName, { field: 'aging', label: 'Aging' }];

                const withGlName = withComputedAging.some((option) => option.field === 'glName')
                    ? withComputedAging
                    : [...withComputedAging, { field: 'glName', label: 'GL Name' }];

                const withGlNumber = withGlName.some((option) => option.field === 'glNumber')
                    ? withGlName
                    : [...withGlName, { field: 'glNumber', label: 'GL Number' }];

                const withGlCurrency = withGlNumber.some((option) => option.field === 'glCurrency')
                    ? withGlNumber
                    : [...withGlNumber, { field: 'glCurrency', label: 'GL Currency' }];

                const withAbsoluteValue = withGlCurrency.some((option) => option.field === 'absoluteValue')
                    ? withGlCurrency
                    : [...withGlCurrency, { field: 'absoluteValue', label: 'Signed Amount' }];

                if (withAbsoluteValue.length > 0) {
                    this.availableStatusColumnOptions = withAbsoluteValue;
                }
            },
            error: () => {
                this.availableStatusColumnOptions = [...DEFAULT_STATUS_COLUMN_OPTIONS];
            }
        });
    }

    private toDisplayLabel(field: string): string {
        const withSpaces = field
            .replace(/_/g, ' ')
            .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
            .trim();

        return withSpaces
            .split(/\s+/)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
    }

    formatStatusColumns(columns: any[]): string {
        return this.normalizeStatusDisplayColumns(columns)
            .map((column) => column.type === 'template'
                ? `${column.label} [Custom]`
                : `${column.label} (${column.field})`)
            .join(', ');
    }

    formatSplitStatusColumns(creditColumns: any[], debitColumns: any[]): string {
        return `Credit: ${this.formatStatusColumns(creditColumns)} | Debit: ${this.formatStatusColumns(debitColumns)}`;
    }

    private resetSummaryDisplayColumns(): void {
        this.summaryDisplayColumns = this.getDefaultStatusColumns();
        this.resetSummaryDisplaySelection();
    }

    private resetSummaryDisplaySelection(): void {
        this.summaryDisplayColumnType = 'field';
        this.selectedSummaryDisplayColumnField = '';
        this.selectedSummaryDisplayColumnLabel = '';
        this.summaryDisplayColumnSearch = '';
        this.selectedSummaryDisplayColumnTemplate = '';
        this.editingSummaryDisplayColumnIndex = null;
    }

    private createStatusDisplayColumnEditorState(): StatusDisplayColumnEditorState {
        return {
            type: 'field',
            field: '',
            label: '',
            search: '',
            template: ''
        };
    }

    private getSplitDisplayColumnEditor(target: 'credit' | 'debit'): StatusDisplayColumnEditorState {
        return target === 'credit' ? this.creditDisplayColumnEditor : this.debitDisplayColumnEditor;
    }

    private getSplitSummaryDisplayColumns(target: 'credit' | 'debit'): StatusDisplayColumnConfig[] {
        return target === 'credit' ? this.creditSummaryDisplayColumns : this.debitSummaryDisplayColumns;
    }

    private setSplitSummaryDisplayColumns(target: 'credit' | 'debit', columns: StatusDisplayColumnConfig[]): void {
        if (target === 'credit') {
            this.creditSummaryDisplayColumns = columns;
            return;
        }
        this.debitSummaryDisplayColumns = columns;
    }

    private resetSplitSummaryDisplaySelection(target: 'credit' | 'debit'): void {
        const editor = this.getSplitDisplayColumnEditor(target);
        editor.type = 'field';
        editor.field = '';
        editor.label = '';
        editor.search = '';
        editor.template = '';
        this.editingSplitSummaryDisplayColumnIndex[target] = null;
    }

    private getMovedIndex(currentIndex: number | null, previousIndex: number, newIndex: number): number | null {
        if (currentIndex === null) {
            return null;
        }
        if (currentIndex === previousIndex) {
            return newIndex;
        }
        if (previousIndex < newIndex && currentIndex > previousIndex && currentIndex <= newIndex) {
            return currentIndex - 1;
        }
        if (previousIndex > newIndex && currentIndex >= newIndex && currentIndex < previousIndex) {
            return currentIndex + 1;
        }
        return currentIndex;
    }

    private onSplitCreditsDebitsChanged(enabled: boolean): void {
        if (!enabled) {
            return;
        }

        const baseColumns = this.normalizeStatusDisplayColumns(this.summaryDisplayColumns);
        if (this.creditSummaryDisplayColumns.length === 0) {
            this.creditSummaryDisplayColumns = [...baseColumns];
        }
        if (this.debitSummaryDisplayColumns.length === 0) {
            this.debitSummaryDisplayColumns = [...baseColumns];
        }
    }

    /** Source Filter is hidden for the Charge status (it's replaced by Charge Basis), but
     * "from" stays a required SourceType on the backend — silently default it so the
     * hidden field still carries a valid value. */
    private onStatusIdChanged(statusId: any): void {
        if (statusId === 'NO_MOVEMENT') {
            // Source Filter still applies (a never-amortized debit can be on either side) —
            // only the pending/charges toggles are meaningless for this computed pseudo-status.
            this.statusForm.patchValue({
                includePending: false,
                outstandingOnly: false,
                includeCharges: false,
                chargeMode: 'RELATED_TXN',
                inlineChargeField: '',
                splitCreditsDebits: false
            }, { emitEvent: false });
            return;
        }

        if (statusId !== 'CHARGE') {
            return;
        }
        if (!this.statusForm.get('from')?.value) {
            this.statusForm.patchValue({ from: 'SOURCE' }, { emitEvent: false });
        }
        // Include Pending / Include Charges / Charge Mode / Inline Charge Field / Split
        // Credits-Debits are hidden for Charge — reset them so a value inherited from
        // editing a different status can't silently ride along unseen.
        this.statusForm.patchValue({
            includePending: false,
            outstandingOnly: false,
            includeCharges: false,
            chargeMode: 'RELATED_TXN',
            inlineChargeField: '',
            splitCreditsDebits: false
        }, { emitEvent: false });
    }

    private normalizeEnumValue(value: any): string {
        return (value || '').toString().trim().toUpperCase();
    }

    /** Source Filter is hidden for the Charge status (replaced by Charge Basis), so the
     * "From" column shows the selected basis for those rows instead of the raw, silently
     * defaulted SOURCE/DESTINATION enum value. */
    private formatSourceLabel(statusId: any, from: any, chargeBasisLabel?: string): string {
        if (statusId === 'CHARGE') {
            return chargeBasisLabel || 'N/A';
        }
        const normalized = (from || '').toString().trim();
        if (!normalized) {
            return 'N/A';
        }
        return normalized.charAt(0).toUpperCase() + normalized.slice(1).toLowerCase();
    }

    private findBalanceIndex(row: any): number {
        const byRef = this.balances.indexOf(row);
        if (byRef > -1) return byRef;

        return this.balances.findIndex((b) =>
            b?.type === row?.type &&
            b?.from === row?.from &&
            (b?.balanceName || '') === (row?.balanceName || '') &&
            (b?.calculation || '') === (row?.calculation || '')
        );
    }

    private findStatusIndex(row: any): number {
        const byRef = this.statuses.indexOf(row);
        if (byRef > -1) return byRef;

        return this.statuses.findIndex((s) =>
            s?.statusId == row?.statusId &&
            s?.from === row?.from &&
            !!s?.includePending === !!row?.includePending &&
            !!s?.outstandingOnly === !!row?.outstandingOnly &&
            !!s?.includeCharges === !!row?.includeCharges &&
            !!s?.splitCreditsDebits === !!row?.splitCreditsDebits
        );
    }

    private normalizeCustomBalanceCalculation(calculation: string): string {
        const raw = (calculation || '').trim();
        if (!raw) return '';

        let normalized = raw;

        // Convert "previous day - (Dealer portal)" => "previous_day_dealer_portal"
        normalized = normalized.replace(/previous\s+day\s*-\s*\(([^)]+)\)/gi, (_match, balanceName) =>
            `previous_day_${this.toSnakeCase(balanceName)}`
        );

        // Normalize known value labels to machine-friendly source tokens.
        normalized = normalized.replace(/\btran\s+amounts\s+source\b/gi, 'tran_amounts_source');
        normalized = normalized.replace(/\btran\s+amount\s+destination\b/gi, 'tran_amount_destination');
        normalized = normalized.replace(/\bfloat\s+source\b/gi, 'float_source');
        normalized = normalized.replace(/\bfloat\s+destination\b/gi, 'float_destination');
        normalized = normalized.replace(/\bclosing\s+balance\s+source\b/gi, 'closing_balance_source');
        normalized = normalized.replace(/\bclosing\s+balance\s+destination\b/gi, 'closing_balance_destination');
        normalized = normalized.replace(/\bclosing\s+balance\s+sweeping\s+summary\b/gi, 'closing_balance_sweeping_summary');
        normalized = normalized.replace(/\bclosing\s+balance\s+revenue\s+collection\b/gi, 'closing_balance_revenue_collection');
        normalized = normalized.replace(/\bopening\s+bal\s+source\b/gi, 'opening_bal_source');
        normalized = normalized.replace(/\bopening\s+balance\s+destination\b/gi, 'opening_balance_destination');
        normalized = normalized.replace(/\bopening\s+balance\s+sweeping\s+summary\b/gi, 'opening_balance_sweeping_summary');
        normalized = normalized.replace(/\bopening\s+balance\s+revenue\s+collection\b/gi, 'opening_balance_revenue_collection');

        return normalized.replace(/\s+/g, ' ').trim();
    }

    private toBalanceSourceSuffix(sourceType: string): string | null {
        const normalized = this.normalizeEnumValue(sourceType);
        if (!STANDARD_BALANCE_SOURCE_TYPES.includes(normalized as StandardBalanceSourceType)) {
            return null;
        }
        return normalized.toLowerCase();
    }

    private toSnakeCase(value: string): string {
        return (value || '')
            .toLowerCase()
            .trim()
            .replace(/[^a-z0-9]+/g, '_')
            .replace(/^_+|_+$/g, '');
    }

    private normalizeCustomBalanceName(name: string): string {
        return (name || '').toLowerCase().replace(/\s+/g, '');
    }

    private hasDuplicateCustomBalanceName(name: string, skipIndex: number = -1): boolean {
        const normalized = this.normalizeCustomBalanceName(name);
        if (!normalized) return false;

        return this.balances.some((balance, idx) =>
            idx !== skipIndex &&
            balance?.type === 'CUSTOM_BALANCE' &&
            this.normalizeCustomBalanceName(balance?.balanceName || '') === normalized
        );
    }

    private hasDuplicateCustomBalanceNameInList(): boolean {
        const seen = new Set<string>();

        for (const balance of this.balances) {
            if (balance?.type !== 'CUSTOM_BALANCE') continue;
            const normalized = this.normalizeCustomBalanceName(balance?.balanceName || '');
            if (!normalized) continue;
            if (seen.has(normalized)) return true;
            seen.add(normalized);
        }

        return false;
    }

    private reconstructCalculationsFromFlat(tree: any): void {
        const calculations: CalculationStep[] = [];
        let index = 1;
        let currentOperands: CalculationOperand[] = [];

        if (tree[`value_${index}`]) {
            currentOperands.push({ source: tree[`value_${index}`] });
        }

        while (tree[`operator_${index}`] && tree[`value_${index + 1}`]) {
            const operator = tree[`operator_${index}`];
            const nextSource = tree[`value_${index + 1}`];

            if (currentOperands.length > 0) {
                currentOperands[currentOperands.length - 1].operator = operator;
            }

            currentOperands.push({ source: nextSource });

            const computedName = tree[`computed_value_name_${index}`];
            if (computedName) {
                calculations.push({
                    computed_name: computedName,
                    expression: this.buildExpressionFromOperands(currentOperands)
                });
                currentOperands = [{ source: computedName }];
            }

            index++;
        }

        this.calculations = calculations;
    }

    private normalizeCalculation(calc: any): CalculationStep | null {
        if (!calc) return null;

        const computedName = calc.computed_name || calc.computedValueName || '';

        if (calc.expression) {
            return {
                computed_name: computedName,
                expression: this.normalizeGroupNode(calc.expression)
            };
        }

        if (calc.operands) {
            return {
                computed_name: computedName,
                expression: this.buildExpressionFromOperands(calc.operands)
            };
        }

        return null;
    }

    private serializeCalculations(): any[] {
        return this.calculations.map((calc) => ({
            computed_name: calc.computed_name,
            expression: this.serializeGroupNode(calc.expression)
        }));
    }

    private serializeGroupNode(group: CalculationGroupNode): any {
        return {
            type: 'group',
            items: group.items.map((item) => {
                if (item.type === 'group') {
                    return this.serializeGroupNode(item);
                }
                if (item.type === 'operator') {
                    return { type: 'operator', operator: item.operator };
                }
                return { type: 'source', source: item.source };
            })
        };
    }

    private normalizeGroupNode(group: any): CalculationGroupNode {
        const items = Array.isArray(group?.items)
            ? group.items
                .map((item: any) => this.normalizeExpressionNode(item))
                .filter((item: CalculationNode | null): item is CalculationNode => !!item)
            : [];

        return {
            id: group?.id || this.createNodeId(),
            type: 'group',
            items
        };
    }

    private normalizeExpressionNode(node: any): CalculationNode | null {
        if (!node) return null;
        if (node.type === 'group') {
            return this.normalizeGroupNode(node);
        }
        if (node.type === 'operator' && node.operator) {
            return {
                id: node.id || this.createNodeId(),
                type: 'operator',
                operator: node.operator
            };
        }
        if (node.type === 'source' && node.source) {
            return {
                id: node.id || this.createNodeId(),
                type: 'source',
                source: node.source
            };
        }
        return null;
    }

    private buildExpressionFromOperands(operands: CalculationOperand[]): CalculationGroupNode {
        const items: CalculationNode[] = [];

        (operands || []).forEach((operand, index) => {
            if (operand?.source) {
                items.push(this.createSourceNode(operand.source));
            }
            if (index < operands.length - 1 && operand?.operator && operand.operator !== 'ASSIGN_RESULT') {
                items.push(this.createOperatorNode(operand.operator as CalculationOperatorValue));
            }
        });

        return this.createGroupNode(items);
    }

    private createGroupNode(items: CalculationNode[] = []): CalculationGroupNode {
        return {
            id: this.createNodeId(),
            type: 'group',
            items
        };
    }

    private createSourceNode(source: string): CalculationSourceNode {
        return {
            id: this.createNodeId(),
            type: 'source',
            source
        };
    }

    private createOperatorNode(operator: CalculationOperatorValue): CalculationOperatorNode {
        return {
            id: this.createNodeId(),
            type: 'operator',
            operator
        };
    }

    private createNodeId(): string {
        return `calc_${Math.random().toString(36).slice(2, 10)}`;
    }

    private resetGroupedDraft(): void {
        this.draftExpression = this.createGroupNode();
        this.selectedGroupId = this.draftExpression.id;
        this.calculationForm.patchValue({ computed_name: '' }, { emitEvent: false });
    }

    private cloneGroupNode(group: CalculationGroupNode): CalculationGroupNode {
        return {
            id: group.id || this.createNodeId(),
            type: 'group',
            items: group.items.map((item) => {
                if (item.type === 'group') {
                    return this.cloneGroupNode(item);
                }
                if (item.type === 'operator') {
                    return { ...item };
                }
                return { ...item };
            })
        };
    }

    private findGroupNode(group: CalculationGroupNode, groupId: string): CalculationGroupNode | null {
        if (group.id === groupId) {
            return group;
        }

        for (const item of group.items) {
            if (item.type !== 'group') continue;
            const match = this.findGroupNode(item, groupId);
            if (match) {
                return match;
            }
        }

        return null;
    }

    private addSourceToGroup(groupId: string, source: string): void {
        const group = this.findGroupNode(this.draftExpression, groupId);
        if (!group || !this.groupExpectsValue(group)) {
            this.notificationService.alertError('Add a value only where a value is expected');
            return;
        }

        group.items.push(this.createSourceNode(source));
        this.selectedGroupId = groupId;
        this.saveDraft();
    }

    private addOperatorToGroup(groupId: string, operator: CalculationOperatorValue): void {
        const group = this.findGroupNode(this.draftExpression, groupId);
        if (!group || this.groupExpectsValue(group)) {
            this.notificationService.alertError('Add an operator only after a value or group');
            return;
        }

        group.items.push(this.createOperatorNode(operator));
        this.selectedGroupId = groupId;
        this.saveDraft();
    }

    private groupExpectsValue(group: CalculationGroupNode): boolean {
        return group.items.length % 2 === 0;
    }

    private removeNodeFromGroup(group: CalculationGroupNode, nodeId: string): boolean {
        const itemIndex = group.items.findIndex((item) => item.id === nodeId);
        if (itemIndex > -1) {
            group.items.splice(itemIndex, 1);

            if (itemIndex < group.items.length && group.items[itemIndex]?.type === 'operator') {
                group.items.splice(itemIndex, 1);
            } else if (itemIndex > 0 && group.items[itemIndex - 1]?.type === 'operator') {
                group.items.splice(itemIndex - 1, 1);
            }

            return true;
        }

        for (const item of group.items) {
            if (item.type !== 'group') continue;
            if (this.removeNodeFromGroup(item, nodeId)) {
                return true;
            }
        }

        return false;
    }

    private isValidExpressionGroup(group: CalculationGroupNode): boolean {
        if (!group.items.length || group.items.length % 2 === 0) {
            return false;
        }

        return group.items.every((item, index) => {
            if (index % 2 === 0) {
                if (item.type === 'source') {
                    return !!item.source;
                }
                return item.type === 'group' && this.isValidExpressionGroup(item);
            }

            return item.type === 'operator' && !!item.operator;
        });
    }

    private formatExpressionGroup(group: CalculationGroupNode): string {
        return group.items.map((item) => {
            if (item.type === 'source') {
                return this.formatSource(item.source);
            }
            if (item.type === 'operator') {
                return this.operatorSymbol(item.operator);
            }
            return `(${this.formatExpressionGroup(item)})`;
        }).join(' ');
    }

    private getBlockedCalculationSourceNames(rootName: string): Set<string> {
        const blocked = new Set<string>();
        if (!rootName) {
            return blocked;
        }

        blocked.add(rootName);

        this.calculations.forEach((calculation) => {
            if (!calculation.computed_name || calculation.computed_name === rootName) {
                return;
            }

            if (this.expressionReferencesCalculation(calculation.expression, rootName, new Set<string>())) {
                blocked.add(calculation.computed_name);
            }
        });

        return blocked;
    }

    private expressionReferencesCalculation(
        group: CalculationGroupNode,
        targetName: string,
        visited: Set<string>
    ): boolean {
        for (const item of group.items) {
            if (item.type === 'source') {
                if (item.source === targetName) {
                    return true;
                }

                const referencedCalculation = this.calculations.find((calculation) => calculation.computed_name === item.source);
                if (!referencedCalculation || visited.has(item.source)) {
                    continue;
                }

                const nextVisited = new Set(visited);
                nextVisited.add(item.source);

                if (this.expressionReferencesCalculation(referencedCalculation.expression, targetName, nextVisited)) {
                    return true;
                }
            }

            if (item.type === 'group' && this.expressionReferencesCalculation(item, targetName, visited)) {
                return true;
            }
        }

        return false;
    }

    get worksheetOutputCells(): WorksheetCell[] {
        return Object.values(this.worksheetCells)
            .filter((cell) => !!cell.outputName)
            .sort((a, b) => a.address.localeCompare(b.address, undefined, { numeric: true }));
    }

    private getAllWorksheetOutputCells(): WorksheetCell[] {
        this.persistActiveWorksheetSheet();
        return this.worksheetSheets
            .flatMap((sheet) => Object.values(sheet.cells || {}))
            .filter((cell) => !!cell.outputName)
            .sort((a, b) => a.address.localeCompare(b.address, undefined, { numeric: true }));
    }

    selectCell(address: string): void {
        this.selectedCellAddress = this.normalizeWorksheetAddress(address);
        this.syncSelectedCellEditor();
    }

    onWorksheetCellClick(address: string): void {
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        if (this.worksheetSelectionMode === 'none') {
            this.selectCell(normalizedAddress);
            return;
        }

        const existingIndex = this.selectedWorksheetCells.indexOf(normalizedAddress);
        if (existingIndex > -1) {
            this.selectedWorksheetCells.splice(existingIndex, 1);
            this.selectedWorksheetCells = [...this.selectedWorksheetCells];
            return;
        }

        this.selectedWorksheetCells = [...this.selectedWorksheetCells, normalizedAddress];
    }

    toggleWorksheetMultiClearMode(): void {
        this.worksheetSelectionMode = this.worksheetSelectionMode === 'clear' ? 'none' : 'clear';
        this.selectedWorksheetCells = [];
    }

    isWorksheetCellSelectedForClear(address: string): boolean {
        return this.worksheetSelectionMode === 'clear'
            && this.selectedWorksheetCells.includes(this.normalizeWorksheetAddress(address));
    }

    toggleWorksheetBranchSplitMode(): void {
        this.worksheetSelectionMode = this.worksheetSelectionMode === 'branchSplit' ? 'none' : 'branchSplit';
        this.selectedWorksheetCells = [];
    }

    isWorksheetCellSelectedForBranchSplit(address: string): boolean {
        return this.worksheetSelectionMode === 'branchSplit'
            && this.selectedWorksheetCells.includes(this.normalizeWorksheetAddress(address));
    }

    isWorksheetEditableCell(address: string): boolean {
        const column = this.extractWorksheetColumn(address);
        return column === 'A' || column === 'D';
    }

    openWorksheetCellConfig(address?: string): void {
        const targetAddress = this.normalizeWorksheetAddress(address || this.selectedCellAddress);
        this.selectCell(targetAddress);

        if (!this.isWorksheetEditableCell(targetAddress)) {
            this.notificationService.alertError('Only columns A and D can be configured.');
            return;
        }

        const cell = this.getWorksheetCell(targetAddress);
        const dialogRef = this.dialog.open(WorksheetCellConfigDialogComponent, {
            disableClose: true,
            width: '900px',
            maxWidth: '96vw',
            data: {
                address: targetAddress,
                kind: cell.kind || 'empty',
                source: cell.source || '',
                formula: cell.formula || '',
                outputName: cell.outputName || '',
                sortByTranAmount: !!cell.sortByTranAmount,
                allowBranchBulkActions: this.isSelectedBranchModule() && !this.isPerBranchSummaryMode(),
                valueOptions: this.availableSources.map((source) => ({
                    value: source,
                    label: this.formatSource(source)
                })),
                sectionOptions: this.transactionSectionSources.map((source) => ({
                    value: source,
                    label: this.formatSource(source)
                })),
                filterField: cell.filterField || '',
                filterMatchType: cell.filterMatchType || 'EQUALS',
                filterValue: cell.filterValue || '',
                filterFieldOptions: this.availableStatusColumnOptions.map((option) => ({
                    value: option.field,
                    label: `${option.label} (${option.field})`
                }))
            }
        });

        dialogRef.afterClosed().subscribe((result: WorksheetCellConfigDialogResult | null) => {
            if (!result) {
                return;
            }

            this.selectCell(targetAddress);
            this.selectedWorksheetCellKind = result.kind;
            this.selectedWorksheetCellSource = result.source || '';
            this.selectedCellFormula = result.formula || '';

            let applied = true;
            if (result.kind === 'source') {
                this.setCellSource(targetAddress, this.selectedWorksheetCellSource);
            } else if (result.kind === 'derived') {
                this.setCellDerived(targetAddress, this.selectedWorksheetCellSource);
            } else if (result.kind === 'section') {
                this.setCellSection(targetAddress, this.selectedWorksheetCellSource);
            } else if (result.kind === 'formula') {
                applied = this.applyFormulaToSelectedCell();
            } else {
                this.clearSelectedWorksheetCell();
            }

            if (!applied) {
                return;
            }

            if (result.kind === 'section' && this.isMergedSectionSource(result.source) && !(result.outputName || '').trim()) {
                this.notificationService.alertError('Output Name is required when combining multiple sections.');
                return;
            }

            const currentCell = this.getWorksheetCell(targetAddress);
            if (result.kind === 'section') {
                currentCell.sortByTranAmount = !!result.sortByTranAmount;
                if (result.filterField) {
                    currentCell.filterField = result.filterField;
                    currentCell.filterMatchType = result.filterMatchType || 'EQUALS';
                    currentCell.filterValue = result.filterValue || '';
                } else {
                    delete currentCell.filterField;
                    delete currentCell.filterMatchType;
                    delete currentCell.filterValue;
                }
            } else {
                delete currentCell.sortByTranAmount;
                delete currentCell.filterField;
                delete currentCell.filterMatchType;
                delete currentCell.filterValue;
            }

            this.calculationForm.patchValue(
                { computed_name: result.outputName || '' },
                { emitEvent: false }
            );
            this.applySelectedCellOutputName();
            if (result.replicateAcrossBranches && result.kind === 'source') {
                this.replicateBranchSelectionAcrossRows(targetAddress, result.source);
            }
            this.refreshCalculationsFromWorksheet();
            this.updateAvailableSources();
            this.saveDraft();
        });
    }

    private isMergedSectionSource(source: string): boolean {
        return (source || '').trim().startsWith('section_merge::');
    }

    allowWorksheetDrop(event: DragEvent): void {
        event.preventDefault();
        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = 'copy';
        }
    }

    onWorksheetCellDrop(event: DragEvent, address: string): void {
        event.preventDefault();
        const raw = event.dataTransfer?.getData('application/json');
        if (!raw) return;

        try {
            const payload = JSON.parse(raw);
            if (payload?.type === 'source' && payload.value) {
                this.setCellSource(address, payload.value);
            }
            if (payload?.type === 'section' && payload.value) {
                this.setCellSection(address, payload.value);
            }
        } catch (error) {
            console.error('Failed to parse worksheet drag payload', error);
        }
    }

    placeSourceInSelectedCell(source: string): void {
        this.setCellSource(this.selectedCellAddress, source);
    }

    setCellSource(address: string, source: string): void {
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        const cell = this.getWorksheetCell(normalizedAddress);
        cell.kind = 'source';
        cell.source = source;
        delete cell.formula;
        delete cell.sheetName;
        this.selectCell(normalizedAddress);
        this.refreshCalculationsFromWorksheet();
        this.saveDraft();
    }

    setCellDerived(address: string, source: string): void {
        if (!this.isValidDerivedSource(source)) {
            this.notificationService.alertError('Derived value is invalid. Please reselect the derived inputs.');
            return;
        }
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        const cell = this.getWorksheetCell(normalizedAddress);
        cell.kind = 'derived';
        cell.source = source;
        delete cell.formula;
        delete cell.sheetName;
        this.selectCell(normalizedAddress);
        this.refreshCalculationsFromWorksheet();
        this.saveDraft();
    }

    setCellSection(address: string, source: string): void {
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        const cell = this.getWorksheetCell(normalizedAddress);
        cell.kind = 'section';
        cell.source = source;
        delete cell.sheetName;
        delete cell.formula;
        this.selectCell(normalizedAddress);
        this.saveDraft();
    }

    applyFormulaToSelectedCell(): boolean {
        const rawFormula = (this.selectedCellFormula || '').trim();
        if (!rawFormula) {
            this.notificationService.alertError('Enter a formula such as =A1-(B1+C1)');
            return false;
        }

        const formula = rawFormula.startsWith('=') ? rawFormula : `=${rawFormula}`;

        try {
            this.parseFormulaToExpression(formula, new Set<string>());
        } catch (error: any) {
            this.notificationService.alertError(error?.message || 'Invalid formula');
            return false;
        }

        const cell = this.getWorksheetCell(this.selectedCellAddress);
        cell.kind = 'formula';
        cell.formula = formula;
        delete cell.source;
        this.selectedWorksheetCellKind = 'formula';
        this.refreshCalculationsFromWorksheet();
        this.saveDraft();
        return true;
    }

    applySelectedWorksheetCell(): void {
        if (this.selectedWorksheetCellKind === 'formula') {
            this.applyFormulaToSelectedCell();
            return;
        }

        if (this.selectedWorksheetCellKind === 'section') {
            if (!this.selectedWorksheetCellSource) {
                this.notificationService.alertError('Select a section before applying.');
                return;
            }
            this.setCellSection(this.selectedCellAddress, this.selectedWorksheetCellSource);
            return;
        }

        if (this.selectedWorksheetCellKind === 'source') {
            if (!this.selectedWorksheetCellSource) {
                this.notificationService.alertError('Select a value before applying.');
                return;
            }
            this.setCellSource(this.selectedCellAddress, this.selectedWorksheetCellSource);
            return;
        }

        if (this.selectedWorksheetCellKind === 'derived') {
            if (!this.selectedWorksheetCellSource) {
                this.notificationService.alertError('Select at least one value for derived value.');
                return;
            }
            this.setCellDerived(this.selectedCellAddress, this.selectedWorksheetCellSource);
            return;
        }

        if (this.selectedWorksheetCellKind === 'empty') {
            this.clearSelectedWorksheetCell();
        }
    }

    onSelectedCellKindChange(kind: WorksheetCellKind): void {
        this.selectedWorksheetCellKind = kind;
        const address = this.selectedCellAddress;

        if (kind === 'empty') {
            this.clearSelectedWorksheetCell();
            return;
        }

        if (kind === 'source') {
            if (this.selectedWorksheetCellSource) {
                this.setCellSource(address, this.selectedWorksheetCellSource);
            } else {
                const cell = this.getWorksheetCell(address);
                cell.kind = 'source';
                delete cell.formula;
                this.saveDraft();
            }
            return;
        }

        if (kind === 'derived') {
            if (this.selectedWorksheetCellSource) {
                this.setCellDerived(address, this.selectedWorksheetCellSource);
            } else {
                const cell = this.getWorksheetCell(address);
                cell.kind = 'empty';
                delete cell.formula;
                delete cell.source;
                this.saveDraft();
            }
            return;
        }

        if (kind === 'section') {
            if (this.selectedWorksheetCellSource) {
                this.setCellSection(address, this.selectedWorksheetCellSource);
            } else {
                const cell = this.getWorksheetCell(address);
                cell.kind = 'section';
                delete cell.formula;
                this.saveDraft();
            }
            return;
        }

        if (kind === 'formula') {
            const cell = this.getWorksheetCell(address);
            cell.kind = 'formula';
            delete cell.source;
            delete cell.sheetName;
            this.saveDraft();
        }
    }

    onSelectedCellSourceChange(source: string): void {
        this.selectedWorksheetCellSource = source;
        if (!source) return;

        if (this.selectedWorksheetCellKind === 'section') {
            this.setCellSection(this.selectedCellAddress, source);
            return;
        }

        if (this.selectedWorksheetCellKind === 'source') {
            this.setCellSource(this.selectedCellAddress, source);
            return;
        }

        if (this.selectedWorksheetCellKind === 'derived') {
            this.setCellDerived(this.selectedCellAddress, source);
        }
    }

    clearSelectedWorksheetCell(): void {
        const current = this.getWorksheetCell(this.selectedCellAddress);
        this.worksheetCells[this.selectedCellAddress] = this.createEmptyWorksheetCell(current.address);
        this.syncSelectedCellEditor();
        this.refreshCalculationsFromWorksheet();
        this.updateAvailableSources();
        this.saveDraft();
    }

    clearMultipleWorksheetCells(): void {
        if (this.selectedWorksheetCells.length === 0) {
            this.notificationService.alertError('Select at least one cell to clear.');
            return;
        }

        this.selectedWorksheetCells.forEach((address) => {
            const current = this.getWorksheetCell(address);
            this.worksheetCells[address] = this.createEmptyWorksheetCell(current.address);
        });

        if (this.selectedWorksheetCells.includes(this.selectedCellAddress)) {
            this.syncSelectedCellEditor();
        }

        this.selectedWorksheetCells = [];
        this.worksheetSelectionMode = 'none';
        this.refreshCalculationsFromWorksheet();
        this.updateAvailableSources();
        this.saveDraft();
    }

    applyBranchSplitToSelectedCells(): void {
        if (!this.isSelectedBranchModule()) {
            this.notificationService.alertError('Split per branch is only available for branch modules.');
            return;
        }

        if (this.selectedWorksheetCells.length === 0) {
            this.notificationService.alertError('Select at least one configured cell.');
            return;
        }

        const validCells = this.selectedWorksheetCells
            .map((address) => this.getWorksheetCell(address))
            .filter((cell) => cell.kind !== 'empty' && (cell.kind !== 'formula' || !!cell.formula) && (cell.kind !== 'section' || !!cell.source));

        if (validCells.length === 0) {
            this.notificationService.alertError('Only configured worksheet cells can be marked for branch split.');
            return;
        }

        const groupId = `branch_split_${Date.now()}`;
        validCells.forEach((cell) => {
            cell.branchSplitGroupId = groupId;
        });

        this.selectedWorksheetCells = [];
        this.worksheetSelectionMode = 'none';
        this.saveDraft();
    }

    removeBranchSplitFromSelectedCells(): void {
        if (this.selectedWorksheetCells.length === 0) {
            this.notificationService.alertError('Select at least one cell.');
            return;
        }

        this.selectedWorksheetCells
            .map((address) => this.getWorksheetCell(address))
            .forEach((cell) => delete cell.branchSplitGroupId);

        this.selectedWorksheetCells = [];
        this.worksheetSelectionMode = 'none';
        this.saveDraft();
    }

    removeWorksheetOutput(address: string): void {
        this.clearWorksheetDependencyChain(address);
        this.refreshCalculationsFromWorksheet();
        this.updateAvailableSources();
        this.saveDraft();
    }

    getWorksheetCellDisplay(address: string): string {
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        const cell = this.getWorksheetCell(normalizedAddress);
        if (this.extractWorksheetColumn(address) === 'A') {
            if (cell.outputName) return cell.outputName;
            if (cell.kind === 'section' && cell.source) return this.formatSource(cell.source);
            if (cell.kind === 'source' && cell.source) return this.formatSource(cell.source);
            if (cell.kind === 'derived' && cell.source) return 'Derived Value';
            if (cell.kind === 'formula' && cell.formula) return this.selectedCellAddress === normalizedAddress ? cell.formula : 'Formula';
            return '';
        }
        if (this.extractWorksheetColumn(address) !== 'D') {
            return '';
        }
        if (cell.kind === 'section') {
            return '';
        }
        if (cell.kind === 'source' && cell.source) {
            return this.formatSampleValue(this.getSampleValueForSource(cell.source));
        }
        if (cell.kind === 'derived' && cell.source) {
            return this.formatSampleValue(this.evaluateDerivedPreview(cell.source));
        }
        if (cell.kind === 'formula' && cell.formula) {
            return this.formatSampleValue(this.evaluateFormulaPreview(normalizedAddress, new Set<string>()));
        }
        return '';
    }

    getWorksheetCellCaption(address: string): string {
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        const cell = this.getWorksheetCell(normalizedAddress);

        if (cell.outputName || cell.kind === 'source' || cell.kind === 'derived' || (cell.kind === 'formula' && !!cell.formula)) {
            return cell.branchSplitGroupId ? 'Split per branch' : '';
        }
        if (cell.kind === 'section') {
            const parts = ['Transaction Section'];
            if (cell.branchSplitGroupId) parts.push('Split per branch');
            if (cell.filterField && cell.filterValue) parts.push('Filtered');
            return parts.join(' • ');
        }

        if (this.extractWorksheetColumn(address) === 'A') {
            return 'Label';
        }
        if (this.extractWorksheetColumn(address) === 'D') {
            return 'Select value or add formula';
        }
        return '';
    }

    getWorksheetCellClasses(address: string): string {
        const normalizedAddress = this.normalizeWorksheetAddress(address);
        const cell = this.getWorksheetCell(normalizedAddress);
        if (this.extractWorksheetColumn(address) !== 'A' && this.extractWorksheetColumn(address) !== 'D') {
            return 'border-gray-100 bg-gray-50/40';
        }
        if (cell.branchSplitGroupId) {
            if (this.isWorksheetCellSelectedForBranchSplit(normalizedAddress)) {
                return 'border-fuchsia-500 bg-fuchsia-100 shadow-sm';
            }
            return 'border-fuchsia-300 bg-fuchsia-50';
        }
        if (this.isWorksheetCellSelectedForClear(normalizedAddress)) {
            return 'border-red-400 bg-red-50 shadow-sm';
        }
        if (this.isWorksheetCellSelectedForBranchSplit(normalizedAddress)) {
            return 'border-fuchsia-500 bg-fuchsia-100 shadow-sm';
        }
        if (this.selectedCellAddress === normalizedAddress) {
            return 'border-[#00A5E4] bg-cyan-50 shadow-sm';
        }
        if (cell.outputName) {
            return 'border-emerald-300 bg-emerald-50';
        }
        if (cell.kind === 'formula') {
            return 'border-blue-200 bg-blue-50';
        }
        if (cell.kind === 'derived') {
            return 'border-teal-200 bg-teal-50';
        }
        if (cell.kind === 'source') {
            return 'border-amber-200 bg-amber-50';
        }
        if (cell.kind === 'section') {
            return 'border-violet-200 bg-violet-50';
        }
        return 'border-gray-200 bg-white';
    }

    getCellFormulaPreview(address: string): string {
        const cell = this.getWorksheetCell(this.normalizeWorksheetAddress(address));
        return cell.formula || '';
    }

    hasNamedOutputs(): boolean {
        return this.worksheetOutputCells.length > 0;
    }

    hasWorksheetEntries(): boolean {
        return this.hasWorksheetContent();
    }

    isSubmitDisabled(): boolean {
        if (this.isLoading) {
            return true;
        }
        if (this.calculationBuilderMode === 'worksheet') {
            return !this.hasWorksheetEntries();
        }
        return this.calculations.length === 0;
    }

    private hasWorksheetContent(): boolean {
        return Object.values(this.worksheetCells).some((cell) => cell.kind !== 'empty' || !!cell.outputName);
    }

    private initializeWorksheet(): void {
        const defaultSheet = this.createWorksheetSheetState('Sheet1');
        this.worksheetSheets = [defaultSheet];
        this.activeWorksheetSheetId = defaultSheet.id;
        this.worksheetCells = this.createEmptyWorksheetCells();
        this.worksheetOutputPreviewByName = {};
        this.selectedCellAddress = 'D1';
        this.selectedCellFormula = '';
        this.selectedCellOutputName = '';
        this.selectedWorksheetCellKind = 'empty';
        this.selectedWorksheetCellSource = '';
    }

    addWorksheetSheet(): void {
        const nextIndex = this.worksheetSheets.length + 1;
        const newSheet = this.createWorksheetSheetState(this.buildNextWorksheetSheetName(nextIndex));
        this.persistActiveWorksheetSheet();
        this.worksheetSheets = [...this.worksheetSheets, newSheet];
        this.selectWorksheetSheet(newSheet.id);
        this.saveDraft();
    }

    selectWorksheetSheet(sheetId: string): void {
        if (!sheetId || this.activeWorksheetSheetId === sheetId) {
            return;
        }
        this.cancelWorksheetSheetRename();
        this.persistActiveWorksheetSheet();
        const target = this.worksheetSheets.find((sheet) => sheet.id === sheetId);
        if (!target) {
            return;
        }
        this.activeWorksheetSheetId = target.id;
        this.worksheetCells = this.cloneWorksheetCells(target.cells);
        this.selectedCellAddress = this.normalizeWorksheetAddress(target.selectedCellAddress || 'D1');
        this.selectedWorksheetCells = [];
        this.worksheetSelectionMode = 'none';
        this.syncSelectedCellEditor();
    }

    get activeWorksheetSheetName(): string {
        const active = this.worksheetSheets.find((sheet) => sheet.id === this.activeWorksheetSheetId);
        return active?.name || 'Sheet';
    }

    updateActiveWorksheetSheetName(rawName: string): void {
        const activeSheet = this.worksheetSheets.find((sheet) => sheet.id === this.activeWorksheetSheetId);
        if (!activeSheet) {
            return;
        }

        const sanitizedName = this.sanitizeWorksheetSheetName(rawName);
        if (!sanitizedName) {
            this.notificationService.alertError('Sheet name is required.');
            return;
        }

        if (this.isWorksheetSheetNameTaken(sanitizedName, activeSheet.id)) {
            this.notificationService.alertError(`Duplicate sheet name detected: ${sanitizedName}`);
            return;
        }

        if (sanitizedName === activeSheet.name) {
            return;
        }

        this.worksheetSheets = this.worksheetSheets.map((sheet) => {
            if (sheet.id !== activeSheet.id) {
                return sheet;
            }
            return {
                ...sheet,
                name: sanitizedName,
                cells: this.applyWorksheetSheetNameToCells(sheet.cells, sanitizedName)
            };
        });
        if (this.activeWorksheetSheetId === activeSheet.id) {
            this.worksheetCells = this.applyWorksheetSheetNameToCells(this.worksheetCells, sanitizedName);
        }
        this.saveDraft();
    }

    beginWorksheetSheetRename(sheetId: string): void {
        const targetSheet = this.worksheetSheets.find((sheet) => sheet.id === sheetId);
        if (!targetSheet || this.mode === 'view') {
            return;
        }

        this.editingWorksheetSheetId = sheetId;
        this.worksheetSheetNameDraft = targetSheet.name;
    }

    commitWorksheetSheetRename(sheetId: string, rawName?: string): void {
        const targetSheet = this.worksheetSheets.find((sheet) => sheet.id === sheetId);
        if (!targetSheet) {
            this.cancelWorksheetSheetRename();
            return;
        }

        this.editingWorksheetSheetId = sheetId;
        this.worksheetSheetNameDraft = rawName ?? this.worksheetSheetNameDraft;
        const previousName = targetSheet.name;
        this.updateActiveWorksheetSheetName(this.worksheetSheetNameDraft);

        const refreshedSheet = this.worksheetSheets.find((sheet) => sheet.id === sheetId);
        if (refreshedSheet?.name === previousName && this.sanitizeWorksheetSheetName(this.worksheetSheetNameDraft) !== previousName) {
            return;
        }

        this.cancelWorksheetSheetRename();
    }

    cancelWorksheetSheetRename(): void {
        this.editingWorksheetSheetId = '';
        this.worksheetSheetNameDraft = '';
    }

    isWorksheetSheetBeingEdited(sheetId: string): boolean {
        return this.editingWorksheetSheetId === sheetId;
    }

    private persistActiveWorksheetSheet(): void {
        const index = this.worksheetSheets.findIndex((sheet) => sheet.id === this.activeWorksheetSheetId);
        if (index < 0) {
            return;
        }
        this.worksheetSheets[index] = {
            ...this.worksheetSheets[index],
            cells: this.cloneWorksheetCells(this.worksheetCells),
            selectedCellAddress: this.selectedCellAddress
        };
    }

    private createWorksheetSheetState(name: string): WorksheetSheetState {
        return {
            id: `sheet_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            name,
            cells: this.createEmptyWorksheetCells(),
            selectedCellAddress: 'D1'
        };
    }

    private applyWorksheetSheetNameToCells(cells: Record<string, WorksheetCell>, sheetName: string): Record<string, WorksheetCell> {
        const nextCells = this.cloneWorksheetCells(cells);
        Object.values(nextCells).forEach((cell) => {
            if (cell.kind === 'empty' && !cell.outputName) {
                return;
            }
            cell.sheetName = sheetName;
        });
        return nextCells;
    }

    private buildNextWorksheetSheetName(nextIndex: number): string {
        let candidate = `Sheet${nextIndex}`;
        let suffix = nextIndex;
        while (this.isWorksheetSheetNameTaken(candidate)) {
            suffix++;
            candidate = `Sheet${suffix}`;
        }
        return candidate;
    }

    private sanitizeWorksheetSheetName(rawName: string): string {
        return (rawName || '')
            .replace(/[\\/*?:[\]]/g, ' ')
            .trim()
            .slice(0, 31);
    }

    private isWorksheetSheetNameTaken(name: string, excludeSheetId?: string): boolean {
        const normalizedName = name.trim().toLowerCase();
        return this.worksheetSheets.some((sheet) =>
            sheet.id !== excludeSheetId && sheet.name.trim().toLowerCase() === normalizedName
        );
    }

    private cloneWorksheetCells(cells: Record<string, WorksheetCell>): Record<string, WorksheetCell> {
        return Object.fromEntries(
            Object.entries(cells || {}).map(([address, cell]) => [address, { ...cell }])
        );
    }

    private createEmptyWorksheetCell(address: string): WorksheetCell {
        return { address, kind: 'empty' };
    }

    private createEmptyWorksheetCells(): Record<string, WorksheetCell> {
        const cells: Record<string, WorksheetCell> = {};
        for (const row of this.worksheetRows) {
            for (const column of this.worksheetColumns) {
                const address = `${column}${row}`;
                cells[address] = this.createEmptyWorksheetCell(address);
            }
        }
        return cells;
    }

    private getWorksheetCell(address: string): WorksheetCell {
        if (!this.worksheetCells[address]) {
            this.worksheetCells[address] = this.createEmptyWorksheetCell(address);
        }
        return this.worksheetCells[address];
    }


    private syncSelectedCellEditor(): void {
        const cell = this.getWorksheetCell(this.selectedCellAddress);
        this.selectedCellFormula = cell.formula || '';
        this.selectedCellOutputName = cell.outputName || '';
        this.selectedWorksheetCellKind = cell.kind || 'empty';
        this.selectedWorksheetCellSource = cell.source || '';
        this.calculationForm.patchValue(
            { computed_name: cell.outputName || '' },
            { emitEvent: false }
        );
    }

    private applySelectedCellOutputName(): void {
        const outputName = (this.calculationForm.get('computed_name')?.value || '').trim();
        const cell = this.getWorksheetCell(this.selectedCellAddress);
        if (outputName) {
            const hasDuplicate = Object.values(this.worksheetCells).some((worksheetCell) =>
                worksheetCell.address !== cell.address
                && !!worksheetCell.outputName
                && this.normalizeOutputNameKey(worksheetCell.outputName) === this.normalizeOutputNameKey(outputName)
            );
            if (hasDuplicate) {
                this.notificationService.alertError(`Duplicate output name detected: ${outputName}`);
                this.calculationForm.patchValue({ computed_name: cell.outputName || '' }, { emitEvent: false });
                return;
            }
        }
        if (outputName) {
            cell.outputName = outputName;
        } else {
            delete cell.outputName;
        }
        this.selectedCellOutputName = outputName;
    }

    private validateNoDuplicateWorksheetOutputNames(showError: boolean = true): boolean {
        const names = Object.values(this.worksheetCells)
            .map((cell) => (cell.outputName || '').trim())
            .filter((name) => !!name);
        const duplicates = this.findDuplicateNames(names);
        if (duplicates.length > 0) {
            if (showError) {
                this.notificationService.alertError(`Duplicate output names detected: ${duplicates.join(', ')}`);
            }
            return false;
        }
        return true;
    }

    private findDuplicateNames(names: string[]): string[] {
        const firstSeen = new Map<string, string>();
        const duplicates = new Set<string>();
        names.forEach((name) => {
            const normalized = this.normalizeOutputNameKey(name);
            if (!normalized) {
                return;
            }
            if (firstSeen.has(normalized)) {
                duplicates.add(firstSeen.get(normalized) || name);
            } else {
                firstSeen.set(normalized, name);
            }
        });
        return Array.from(duplicates);
    }

    private normalizeOutputNameKey(name: string): string {
        return (name || '').trim().toLowerCase().replace(/\s+/g, ' ');
    }

    private serializeWorksheet(): any {
        this.persistActiveWorksheetSheet();
        const serializedSheets = this.worksheetSheets.map((sheet, sheetIndex) => ({
            id: sheet.id,
            name: sheet.name,
            selectedCellAddress: sheet.selectedCellAddress,
            cells: Object.fromEntries(
                Object.entries(sheet.cells)
                    .filter(([, cell]) => cell.kind !== 'empty' || !!cell.outputName)
                    .map(([address, cell]) => [
                        address,
                        {
                            kind: cell.kind,
                            source: cell.source || null,
                            formula: cell.formula || null,
                            outputName: cell.outputName || null,
                            sheetName: sheetIndex > 0 ? (cell.sheetName || sheet.name) : null,
                            sortByTranAmount: cell.kind === 'section' ? !!cell.sortByTranAmount : false,
                            branchSplitGroupId: cell.branchSplitGroupId || null,
                            filterField: cell.kind === 'section' ? (cell.filterField || null) : null,
                            filterMatchType: cell.kind === 'section' ? (cell.filterMatchType || null) : null,
                            filterValue: cell.kind === 'section' ? (cell.filterValue || null) : null
                        }
                    ])
            )
        }));
        const activeSheet = serializedSheets.find((sheet) => sheet.id === this.activeWorksheetSheetId) || serializedSheets[0];
        return {
            columns: this.worksheetColumns,
            rows: this.worksheetRows,
            selectedCellAddress: activeSheet?.selectedCellAddress || this.selectedCellAddress,
            cells: activeSheet?.cells || {},
            activeSheetId: this.activeWorksheetSheetId,
            sheets: serializedSheets
        };
    }

    private loadWorksheet(sheet: any, fallbackCalculations: CalculationStep[] = []): void {
        this.initializeWorksheet();
        const rawSheets = Array.isArray(sheet?.sheets) && sheet.sheets.length > 0
            ? sheet.sheets
            : [{ id: 'sheet_legacy', name: 'Sheet1', cells: sheet?.cells || {}, selectedCellAddress: sheet?.selectedCellAddress || 'D1' }];

        this.worksheetSheets = rawSheets.map((raw: any, index: number) => {
            const cells = this.createEmptyWorksheetCells();
            const rawCells = raw?.cells || {};
            Object.entries(rawCells).forEach(([address, rawCell]: [string, any]) => {
                const cell = cells[address] || this.createEmptyWorksheetCell(address);
                cell.kind = rawCell?.kind || 'empty';
                if (rawCell?.source) cell.source = rawCell.source;
                if (rawCell?.formula) cell.formula = rawCell.formula;
                if (rawCell?.outputName) cell.outputName = rawCell.outputName;
                if (rawCell?.sheetName) cell.sheetName = rawCell.sheetName;
                if (rawCell?.sortByTranAmount != null) cell.sortByTranAmount = !!rawCell.sortByTranAmount;
                if (rawCell?.filterField) cell.filterField = rawCell.filterField;
                if (rawCell?.filterMatchType) cell.filterMatchType = rawCell.filterMatchType;
                if (rawCell?.filterValue) cell.filterValue = rawCell.filterValue;
                if (rawCell?.branchSplitGroupId) cell.branchSplitGroupId = rawCell.branchSplitGroupId;
                if (rawCell?.splitPerBranch) cell.branchSplitGroupId = `legacy_branch_split_${address}`;
                cells[address] = cell;
            });
            return {
                id: raw?.id || `sheet_loaded_${index}`,
                name: (raw?.name || `Sheet${index + 1}`).trim(),
                cells,
                selectedCellAddress: this.normalizeWorksheetAddress(raw?.selectedCellAddress || 'D1')
            } as WorksheetSheetState;
        });

        this.activeWorksheetSheetId = sheet?.activeSheetId || this.worksheetSheets[0]?.id || '';
        const activeSheet = this.worksheetSheets.find((item) => item.id === this.activeWorksheetSheetId) || this.worksheetSheets[0];
        if (activeSheet) {
            this.activeWorksheetSheetId = activeSheet.id;
            this.worksheetCells = this.cloneWorksheetCells(activeSheet.cells);
            this.selectedCellAddress = this.normalizeWorksheetAddress(activeSheet.selectedCellAddress || 'D1');
        }

        if (this.worksheetSheets.every((item) => Object.values(item.cells).every((cell) => cell.kind === 'empty' && !cell.outputName)) && fallbackCalculations.length > 0) {
            this.calculations = fallbackCalculations;
            this.buildWorksheetFromCalculations();
        } else {
            this.refreshCalculationsFromWorksheet();
        }

        this.syncSelectedCellEditor();
    }


    private buildWorksheetFromCalculations(): void {
        this.initializeWorksheet();

        const sourceCellMap = new Map<string, string>();
        const outputCellMap = new Map<string, string>();
        let nextRow = 1;

        const nextAddress = () => {
            const address = `D${nextRow}`;
            nextRow++;
            return address;
        };

        const ensureSourceAddress = (source: string): string => {
            if (outputCellMap.has(source)) {
                return outputCellMap.get(source) as string;
            }

            if (!sourceCellMap.has(source)) {
                const address = nextAddress();
                sourceCellMap.set(source, address);
                this.setWorksheetCellSilently(address, {
                    address,
                    kind: 'source',
                    source
                });
            }

            return sourceCellMap.get(source) as string;
        };

        const expressionToFormula = (group: CalculationGroupNode): string => {
            return '=' + group.items.map((item) => {
                if (item.type === 'operator') return this.toFormulaOperator(item.operator);
                if (item.type === 'group') return `(${expressionToFormula(item).replace(/^=/, '')})`;

                return ensureSourceAddress(item.source);
            }).join('');
        };

        this.calculations.forEach((calc) => {
            const formula = expressionToFormula(calc.expression);
            const address = nextAddress();
            this.setWorksheetCellSilently(address, {
                address,
                kind: 'formula',
                formula,
                outputName: calc.computed_name
            });
            outputCellMap.set(calc.computed_name, address);
        });

        this.refreshCalculationsFromWorksheet();
        this.syncSelectedCellEditor();
        this.persistActiveWorksheetSheet();
    }

    private setWorksheetCellSilently(address: string, partial: WorksheetCell): void {
        this.worksheetCells[address] = {
            address,
            kind: partial.kind,
            source: partial.source,
            formula: partial.formula,
            outputName: partial.outputName,
            sheetName: partial.sheetName,
            sortByTranAmount: partial.sortByTranAmount,
            branchSplitGroupId: partial.branchSplitGroupId
        };
    }

    private isSelectedBranchModule(): boolean {
        const moduleTypeId = Number(this.step1Form.get('moduleTypeId')?.value || 0);
        if (!moduleTypeId) {
            return false;
        }

        const selectedModuleType = this.moduleTypes.find((type) => Number(type.id) === moduleTypeId);
        return this.normalizeEnumValue(selectedModuleType?.reconType) === 'BRANCH';
    }

    /** Gates the "Movement Breakdown" section option — only meaningful for modules that
     * actually run credit amortization (see ModuleType.creditAmortizationEnabled). */
    get supportsCreditAmortization(): boolean {
        const moduleTypeId = Number(this.step1Form.get('moduleTypeId')?.value || 0);
        if (!moduleTypeId) {
            return false;
        }
        const selectedModuleType = this.moduleTypes.find((type) => Number(type.id) === moduleTypeId);
        return !!selectedModuleType?.creditAmortizationEnabled;
    }

    isPerBranchSummaryMode(): boolean {
        return this.isSelectedBranchModule()
            && this.normalizeEnumValue(this.step1Form.get('branchMode')?.value) === 'PER_BRANCH';
    }

    private refreshCalculationsFromWorksheet(): void {
        const nextCalculations: CalculationStep[] = [];
        this.persistActiveWorksheetSheet();
        for (const sheet of this.worksheetSheets) {
            const sheetCells = this.cloneWorksheetCells(sheet.cells);
            const outputCells = Object.values(sheetCells)
                .filter((cell) => !!cell.outputName)
                .sort((a, b) => a.address.localeCompare(b.address, undefined, { numeric: true }));

            for (const cell of outputCells) {
                const calculation = this.convertOutputCellToCalculation(cell.address, cell.outputName || '', new Set<string>(), sheetCells);
                if (calculation) {
                    nextCalculations.push(calculation);
                }
            }
        }
        this.calculations = nextCalculations;
        this.rebuildWorksheetOutputPreviewMap();
    }

    private rebuildWorksheetOutputPreviewMap(): void {
        const previewMap: Record<string, string> = {};
        for (const sheet of this.worksheetSheets) {
            for (const cell of Object.values(sheet.cells || {})) {
                const outputName = (cell.outputName || '').trim();
                if (!outputName) {
                    continue;
                }
                const key = this.normalizeOutputNameKey(outputName);
                previewMap[key] = cell.formula ? `${cell.address} ${cell.formula}` : cell.address;
            }
        }
        this.worksheetOutputPreviewByName = previewMap;
    }

    private convertOutputCellToCalculation(address: string, outputName: string, path: Set<string>, cells: Record<string, WorksheetCell> = this.worksheetCells): CalculationStep | null {
        const expression = this.expressionFromCell(address, path, cells);
        if (!expression) return null;
        return { computed_name: outputName, expression };
    }

    private expressionFromCell(address: string, path: Set<string>, cells: Record<string, WorksheetCell> = this.worksheetCells): CalculationGroupNode | null {
        if (path.has(address)) {
            throw new Error(`Circular reference detected at ${address}`);
        }

        const cell = this.getWorksheetCellFromMap(cells, address);
        if (cell.kind === 'source' && cell.source) {
            return this.createGroupNode([this.createSourceNode(cell.source)]);
        }

        if (cell.kind === 'derived' && cell.source) {
            return this.parseDerivedSourceToExpression(cell.source);
        }

        if (cell.kind === 'formula' && cell.formula) {
            const nextPath = new Set(path);
            nextPath.add(address);
            return this.parseFormulaToExpression(cell.formula, nextPath, cells);
        }

        return null;
    }

    private getWorksheetCellFromMap(cells: Record<string, WorksheetCell>, address: string): WorksheetCell {
        return cells[address] || this.createEmptyWorksheetCell(address);
    }

    private parseFormulaToExpression(formula: string, path: Set<string>, cells: Record<string, WorksheetCell> = this.worksheetCells): CalculationGroupNode {
        const tokens = this.tokenizeFormula(formula);
        let index = 0;

        const parseExpression = (): CalculationGroupNode => {
            let left = parseTerm();
            while (index < tokens.length && (tokens[index] === '+' || tokens[index] === '-')) {
                const operator = tokens[index++] as '+' | '-';
                const right = parseTerm();
                left = this.createGroupNode([
                    ...left.items,
                    this.createOperatorNode(operator === '+' ? 'plus' : 'minus'),
                    right.items.length === 1 && right.items[0].type === 'source' ? right.items[0] : right
                ]);
            }
            return left;
        };

        const parseTerm = (): CalculationGroupNode => {
            let left = parseFactor();
            while (index < tokens.length && (tokens[index] === '*' || tokens[index] === '/')) {
                const operator = tokens[index++] as '*' | '/';
                const right = parseFactor();
                left = this.createGroupNode([
                    ...left.items,
                    this.createOperatorNode(operator === '*' ? 'multiple' : 'divide'),
                    right.items.length === 1 && right.items[0].type === 'source' ? right.items[0] : right
                ]);
            }
            return left;
        };

        const parseFactor = (): CalculationGroupNode => {
            const token = tokens[index++];
            if (!token) throw new Error('Unexpected end of formula');

            if (token === '+' || token === '-') {
                const operand = parseFactor();
                if (token === '+') {
                    return operand;
                }
                const simplifiedOperand = operand.items.length === 1 && operand.items[0].type === 'source'
                    ? operand.items[0]
                    : operand;
                return this.createGroupNode([
                    this.createSourceNode('0'),
                    this.createOperatorNode('minus'),
                    simplifiedOperand
                ]);
            }

            if (token === '(') {
                const expression = parseExpression();
                if (tokens[index++] !== ')') {
                    throw new Error('Missing closing bracket in formula');
                }
                return expression;
            }

            if (/^[A-Z]+\d+$/.test(token)) {
                const refCell = this.getWorksheetCellFromMap(cells, token);
                if (refCell.kind === 'empty') {
                    throw new Error(`Cell ${token} is empty`);
                }

                if (refCell.outputName) {
                    return this.createGroupNode([this.createSourceNode(refCell.outputName)]);
                }

                const referencedExpression = this.expressionFromCell(token, path, cells);
                if (!referencedExpression) {
                    throw new Error(`Cell ${token} cannot be resolved`);
                }
                return referencedExpression;
            }

            throw new Error(`Unsupported token ${token}`);
        };

        const expression = parseExpression();
        if (index < tokens.length) {
            throw new Error('Invalid trailing formula content');
        }

        return expression;
    }

    private tokenizeFormula(formula: string): string[] {
        const normalized = formula.trim().replace(/^=/, '').replace(/\s+/g, '');
        const tokens = normalized.match(/[A-Z]+\d+|[()+\-*/]/g);
        if (!tokens || tokens.join('') !== normalized) {
            throw new Error('Formula may only contain cell references, brackets, and + - * /');
        }
        return tokens;
    }

    private evaluateFormulaPreview(address: string, path: Set<string>): number {
        if (path.has(address)) {
            return 0;
        }

        const cell = this.getWorksheetCell(address);
        if (cell.kind === 'source' && cell.source) {
            return this.getSampleValueForSource(cell.source);
        }
        if (cell.kind === 'derived' && cell.source) {
            return this.evaluateDerivedPreview(cell.source);
        }
        if (cell.kind !== 'formula' || !cell.formula) {
            return 0;
        }

        const tokens = this.tokenizeFormula(cell.formula);
        let index = 0;
        const nextPath = new Set(path);
        nextPath.add(address);

        const parseExpression = (): number => {
            let value = parseTerm();
            while (index < tokens.length && (tokens[index] === '+' || tokens[index] === '-')) {
                const operator = tokens[index++];
                const right = parseTerm();
                value = operator === '+' ? value + right : value - right;
            }
            return value;
        };

        const parseTerm = (): number => {
            let value = parseFactor();
            while (index < tokens.length && (tokens[index] === '*' || tokens[index] === '/')) {
                const operator = tokens[index++];
                const right = parseFactor();
                value = operator === '*' ? value * right : (right === 0 ? 0 : value / right);
            }
            return value;
        };

        const parseFactor = (): number => {
            const token = tokens[index++];
            if (!token) {
                return 0;
            }
            if (token === '+' || token === '-') {
                const unaryValue = parseFactor();
                return token === '-' ? -unaryValue : unaryValue;
            }
            if (token === '(') {
                const value = parseExpression();
                index++;
                return value;
            }
            return /^[A-Z]+\d+$/.test(token) ? this.evaluateFormulaPreview(token, nextPath) : 0;
        };

        return parseExpression();
    }

    private getSampleValueForSource(source: string): number {
        const normalized = (source || '').split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
        return Number((((normalized % 9000) + 1000) / 10).toFixed(2));
    }

    private formatSampleValue(value: number): string {
        return Number.isFinite(value) ? value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '';
    }

    private parseDerivedSourceToExpression(source: string): CalculationGroupNode | null {
        const segments = this.decodeDerivedSource(source);
        if (segments.length === 0) {
            return null;
        }

        const items: CalculationNode[] = [];
        segments.forEach((segment, index) => {
            if (index > 0) {
                items.push(this.createOperatorNode(segment.operator || 'plus'));
            }
            items.push(this.createSourceNode(segment.source));
        });
        return this.createGroupNode(items);
    }

    private evaluateDerivedPreview(source: string): number {
        const segments = this.decodeDerivedSource(source);
        if (segments.length === 0) {
            return 0;
        }

        let total = this.getSampleValueForSource(segments[0].source);
        for (let index = 1; index < segments.length; index++) {
            const value = this.getSampleValueForSource(segments[index].source);
            const operator = segments[index].operator || 'plus';
            if (operator === 'plus') {
                total += value;
            } else if (operator === 'minus') {
                total -= value;
            } else if (operator === 'multiple') {
                total *= value;
            } else {
                total = value === 0 ? 0 : total / value;
            }
        }
        return total;
    }

    private decodeDerivedSource(source: string): Array<{ source: string; operator?: DerivedOperator }> {
        const raw = (source || '').trim();
        if (!raw || !raw.startsWith('derived::')) {
            return [];
        }

        const tokens = raw.substring('derived::'.length).split('||').map((token) => token.trim()).filter(Boolean);
        const segments: Array<{ source: string; operator?: DerivedOperator }> = [];
        let pendingOperator: DerivedOperator | undefined;

        for (const token of tokens) {
            if (token.startsWith('value=')) {
                let decodedSource = '';
                try {
                    decodedSource = decodeURIComponent(token.substring('value='.length));
                } catch {
                    return [];
                }
                if (decodedSource) {
                    segments.push({ source: decodedSource, operator: pendingOperator });
                    pendingOperator = undefined;
                }
                continue;
            }

            if (token.startsWith('op=')) {
                let decodedOperator = '';
                try {
                    decodedOperator = decodeURIComponent(token.substring('op='.length));
                } catch {
                    return [];
                }
                if (!this.isValidDerivedOperator(decodedOperator)) {
                    return [];
                }
                pendingOperator = decodedOperator as DerivedOperator;
            }
        }

        if (segments.length > 0) {
            segments[0].operator = undefined;
        }

        return segments;
    }

    private isValidDerivedOperator(value: string): boolean {
        return value === 'plus' || value === 'minus' || value === 'multiple' || value === 'divide';
    }

    private isValidDerivedSource(source: string): boolean {
        return this.decodeDerivedSource(source).length > 0;
    }

    private replicateBranchSelectionAcrossRows(address: string, source: string): void {
        const baseKey = this.parseBalanceSourceMetadata(source).baseKey;
        const branchVariants = this.availableSources
            .filter((candidate) => {
                const metadata = this.parseBalanceSourceMetadata(candidate);
                return metadata.baseKey === baseKey && (!!metadata.branchCode || !!metadata.branchName);
            });

        if (branchVariants.length <= 1) {
            return;
        }

        const orderedVariants = [
            source,
            ...branchVariants.filter((candidate) => candidate !== source)
        ];
        const startRow = this.extractWorksheetRow(address);
        const maxRows = this.worksheetRows.length;

        orderedVariants.forEach((variant, index) => {
            const row = startRow + index;
            if (row > maxRows) {
                return;
            }

            const branchMetadata = this.parseBalanceSourceMetadata(variant);
            const branchName = (branchMetadata.branchName || branchMetadata.branchCode || '').trim();
            const targetAddress = `D${row}`;
            this.setWorksheetCellSilently(targetAddress, {
                address: targetAddress,
                kind: 'source',
                source: variant,
                outputName: branchName
            });
        });

        this.persistActiveWorksheetSheet();
        this.syncSelectedCellEditor();
    }

    private findOutputCellAddress(outputName: string): string | null {
        this.persistActiveWorksheetSheet();
        const normalizedOutputName = this.normalizeOutputNameKey(outputName);
        const match = this.worksheetSheets
            .flatMap((sheet) => Object.values(sheet.cells || {}))
            .find((cell) => this.normalizeOutputNameKey(cell.outputName || '') === normalizedOutputName);
        return match?.address || null;
    }

    private clearWorksheetDependencyChain(rootAddress: string, visited: Set<string> = new Set<string>()): void {
        const normalizedAddress = this.normalizeWorksheetAddress(rootAddress);
        if (visited.has(normalizedAddress)) {
            return;
        }

        visited.add(normalizedAddress);
        const currentCell = this.getWorksheetCell(normalizedAddress);

        const dependentAddresses = Object.values(this.worksheetCells)
            .filter((cell) => cell.address !== normalizedAddress && cell.kind === 'formula' && !!cell.formula)
            .filter((cell) => this.formulaReferencesAddress(cell.formula || '', normalizedAddress))
            .map((cell) => cell.address);

        const referencedAddresses = currentCell.kind === 'formula' && currentCell.formula
            ? this.getFormulaReferencedAddresses(currentCell.formula)
            : [];

        for (const dependentAddress of dependentAddresses) {
            this.clearWorksheetDependencyChain(dependentAddress, visited);
        }

        for (const referencedAddress of referencedAddresses) {
            this.clearWorksheetDependencyChain(referencedAddress, visited);
        }

        this.worksheetCells[normalizedAddress] = this.createEmptyWorksheetCell(normalizedAddress);

        if (this.selectedCellAddress === normalizedAddress) {
            this.syncSelectedCellEditor();
        }
    }

    private formulaReferencesAddress(formula: string, address: string): boolean {
        try {
            return this.tokenizeFormula(formula).includes(address);
        } catch {
            return false;
        }
    }

    private getFormulaReferencedAddresses(formula: string): string[] {
        try {
            return this.tokenizeFormula(formula)
                .filter((token) => /^[A-Z]+\d+$/.test(token))
                .map((token) => this.normalizeWorksheetAddress(token));
        } catch {
            return [];
        }
    }

    private normalizeWorksheetAddress(address: string): string {
        const row = this.extractWorksheetRow(address);
        return `D${row}`;
    }

    private extractWorksheetColumn(address: string): string {
        const match = (address || '').match(/^[A-Z]+/i);
        return (match?.[0] || '').toUpperCase();
    }

    private extractWorksheetRow(address: string): number {
        const match = (address || '').match(/(\d+)$/);
        return Number(match?.[1] || 1);
    }

    private operatorSymbol(operator: CalculationOperatorValue): string {
        return operator === 'plus' ? '+' : operator === 'minus' ? '-' : operator === 'multiple' ? '×' : '÷';
    }

    private toFormulaOperator(operator: CalculationOperatorValue): string {
        return operator === 'plus' ? '+' : operator === 'minus' ? '-' : operator === 'multiple' ? '*' : '/';
    }
}
