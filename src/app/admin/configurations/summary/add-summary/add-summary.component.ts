import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { SummaryService } from '../summary.service';
import { NotificationService } from 'src/app/data/services/notification.service';
import { MatchingConfigurationsService } from '../../matching-configurations.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ReconService } from '../../recon-status/recon.service';

interface CalculationOperand {
    source: string;
    operator?: string;
}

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

@Component({
    selector: 'app-add-summary',
    templateUrl: './add-summary.component.html',
    styleUrls: ['./add-summary.component.sass'],
    standalone: false
})
export class AddSummaryComponent implements OnInit, OnDestroy {
    currentStep = 1;
    mode: 'add' | 'edit' | 'view' = 'add';
    summaryId: number | null = null;
    moduleTypes: any[] = [];

    // Forms
    step1Form: FormGroup;
    balanceForm: FormGroup;
    statusForm: FormGroup;
    calculationForm: FormGroup;

    // Data Lists
    balances: any[] = [];
    statuses: any[] = [];
    calculations: CalculationStep[] = [];

    // Dynamic Data
    availableStatuses: any[] = [];
    availableSources: string[] = [];
    selectedGroupId: string | null = null;
    draftExpression: CalculationGroupNode;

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
        { label: 'From', field: 'from' },
        { label: 'Include Pending', field: 'includePendingLabel' },
        { label: 'Include Charges', field: 'includeChargesLabel' }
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
        private notificationService: NotificationService,
        private matchingService: MatchingConfigurationsService,
        private reconService: ReconService,
        private cdr: ChangeDetectorRef,
        private dialog: MatDialog
    ) {
        this.draftExpression = this.createGroupNode();
        this.selectedGroupId = this.draftExpression.id;

        this.step1Form = this.fb.group({
            moduleTypeId: ['', Validators.required]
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
            includeCharges: [false]
        });

        this.calculationForm = this.fb.group({
            computed_name: ['', Validators.required]
        });
    }

    onNameInput(): void {
        this.calculationForm.get('computed_name')?.updateValueAndValidity();
        this.calculationForm.updateValueAndValidity({ emitEvent: true });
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
            'float',
            'closing balance source',
            'closing balance destination',
            'opening bal source',
            'opening balance destination'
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
        this.loadModuleTypes();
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
                } else {
                    this.availableStatuses = [];
                }
                this.saveDraft();
            });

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

    loadModuleTypes(): void {
        this.matchingService.getAllModuleTypes(0, 1000, "id", "asc").subscribe({
            next: (types) => this.moduleTypes = types,
            error: () => this.notificationService.alertError('Failed to load module types')
        });
    }

    loadStatuses(moduleTypeId: number): void {
        this.reconService.getReconStatusByModuleType(0, 1000, moduleTypeId).subscribe({
            next: (data) => this.availableStatuses = data || [],
            error: () => console.error('Failed to load statuses')
        });
    }

    loadSummary(id: number): void {
        this.isLoading = true;
        this.summaryService.getById(id).subscribe({
            next: (data) => {
                this.step1Form.patchValue({ moduleTypeId: data.moduleTypeId });
                if (data.moduleTypeId) this.loadStatuses(data.moduleTypeId);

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
                    this.statuses = this.normalizeStatuses(data.statuses);
                    this.includeStatuses = this.statuses.length > 0;
                } else {
                    this.includeStatuses = false;
                }

                if (data.summaryComputationTree) {
                    try {
                        const tree = typeof data.summaryComputationTree === 'string'
                            ? JSON.parse(data.summaryComputationTree)
                            : data.summaryComputationTree;

                        // Handle nested structure: { balances: [], statuses: [], calculations: [] }
                        if (tree && typeof tree === 'object' && !Array.isArray(tree)) {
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
                                this.statuses = this.normalizeStatuses(tree.statuses);
                                this.includeStatuses = this.statuses.length > 0;
                            } else {
                                this.includeStatuses = false;
                            }

                            if (tree.calculations) {
                                this.calculations = (tree.calculations || [])
                                    .map((c: any) => this.normalizeCalculation(c))
                                    .filter((c: CalculationStep | null): c is CalculationStep => !!c);
                            } else {
                                this.reconstructCalculationsFromFlat(tree);
                            }
                        }
                        else if (Array.isArray(tree)) {
                            this.calculations = tree
                                .map((c: any) => this.normalizeCalculation(c))
                                .filter((c: CalculationStep | null): c is CalculationStep => !!c);
                        }
                    } catch (e) {
                        console.error('Error parsing computation tree', e);
                    }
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

        const draft = {
            step1: this.step1Form.value,
            balances: this.balances,
            statuses: this.statuses,
            calculations: this.calculations,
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
                this.balances = (draft.balances || []).map((b: any) => this.withBalanceDisplay({
                    ...b,
                    from: b.from || b.obtainFrom || ''
                }));
                this.statuses = this.normalizeStatuses(draft.statuses || []);
                this.calculations = (draft.calculations || [])
                    .map((c: any) => this.normalizeCalculation(c))
                    .filter((c: CalculationStep | null): c is CalculationStep => !!c);
                this.currentStep = draft.currentStep || 1;
                if (draft.includeBalances !== undefined) this.includeBalances = draft.includeBalances;
                if (draft.includeStatuses !== undefined) this.includeStatuses = draft.includeStatuses;

                this.updateAvailableSources();
                this.resetCalculationForm();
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
        if (next < 1 || next > 4) return;

        if (delta > 0) {
            if (this.currentStep === 1 && this.step1Form.invalid) return;

            // Step 2: Balances Validation
            if (this.currentStep === 2) {
                if (this.includeBalances && this.balances.length === 0) {
                    this.notificationService.alertError('Please add at least one balance or disable balances');
                    return;
                }
            }

            // Step 3: Statuses Validation
            if (this.currentStep === 3) {
                if (this.includeStatuses && this.statuses.length === 0) {
                    this.notificationService.alertError('Please add at least one status or disable statuses');
                    return;
                }

                // Check before entering Step 4: Must have at least one source
                const hasBalances = this.includeBalances && this.balances.length > 0;
                const hasStatuses = this.includeStatuses && this.statuses.length > 0;

                if (!hasBalances && !hasStatuses) {
                    this.notificationService.alertError('You must select at least one data source (Balances or Statuses) to proceed to calculations.');
                    return;
                }
            }
        }

        if (next === 4) {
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
            this.balances[this.editedBalanceIndex] = this.withBalanceDisplay(val);
            this.balances = [...this.balances];
            this.isEditingBalance = false;
            this.editedBalanceIndex = -1;
        } else {
            this.balances = [...this.balances, this.withBalanceDisplay(val)];
        }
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
            this.saveDraft();
        }
    }

    // --- Status Logic ---
    addStatus(): void {
        if (this.statusForm.invalid) return;
        const val = this.statusForm.value;
        const canUpdateExisting = this.isEditingStatus && this.editedStatusIndex > -1;

        // Duplicate Check
        const isDuplicate = this.statuses.some((s, idx) =>
            s.statusId == val.statusId &&
            s.from === val.from &&
            !!s.includePending === !!val.includePending &&
            !!s.includeCharges === !!val.includeCharges &&
            (!canUpdateExisting || idx !== this.editedStatusIndex)
        );

        if (isDuplicate) {
            this.notificationService.alertError('Duplicate status entry: This status and source combination already exists');
            return;
        }

        const selected = this.availableStatuses.find(s => s.id == val.statusId);
        const item = {
            ...val,
            statusName: selected ? selected.statusName : 'Unknown',
            includePendingLabel: val.includePending ? 'Yes' : 'No',
            includeChargesLabel: val.includeCharges ? 'Yes' : 'No'
        };

        if (canUpdateExisting) {
            this.statuses[this.editedStatusIndex] = item;
            this.statuses = [...this.statuses];
            this.isEditingStatus = false;
            this.editedStatusIndex = -1;
        } else {
            this.statuses = [...this.statuses, item];
        }
        this.statusForm.reset({ statusId: '', from: '', includePending: false, includeCharges: false });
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
            includeCharges: !!item?.includeCharges
        });
    }

    removeStatus(row: any): void {
        const actualIndex = this.findStatusIndex(row);
        if (actualIndex > -1) {
            this.statuses.splice(actualIndex, 1);
            this.statuses = [...this.statuses];
            this.saveDraft();
        }
    }

    // --- Calculation Logic ---
    updateAvailableSources(): void {
        this.availableSources = [];
        this.balances.forEach(b => {
            this.availableSources.push(this.getBalanceSourceKey(b));
        });
        this.statuses.forEach(s => {
            this.availableSources.push(this.getStatusSourceKey(s));
        });
        // Include previously computed values from the current chain
        this.calculations.forEach(c => {
            if (c.computed_name) {
                this.availableSources.push(c.computed_name);
            }
        });
    }

    addCalculation(): void {
        this.calculationForm.get('computed_name')?.markAsTouched();
        if (!this.isCalculationDraftValid()) {
            this.notificationService.alertError('Build a valid grouped expression and assign a result name');
            return;
        }

        const newCalc: CalculationStep = {
            expression: this.cloneGroupNode(this.draftExpression),
            computed_name: (this.calculationForm.get('computed_name')?.value || '').trim()
        };

        if (this.isEditingCalculation) {
            this.calculations[this.editedCalculationIndex] = newCalc;
            this.calculations = [...this.calculations];
            this.isEditingCalculation = false;
            this.editedCalculationIndex = -1;
        } else {
            this.calculations = [...this.calculations, newCalc];
        }

        this.updateAvailableSources();
        this.resetCalculationForm();
        this.cdr.detectChanges();
        this.saveDraft();
    }

    resetCalculationForm(): void {
        this.calculationForm.reset({ computed_name: '' });
        this.draftExpression = this.createGroupNode();
        this.selectedGroupId = this.draftExpression.id;
        this.calculationForm.get('computed_name')?.setValidators([Validators.required]);
        this.calculationForm.get('computed_name')?.updateValueAndValidity();
    }

    editCalculation(calc: CalculationStep, index: number): void {
        this.isEditingCalculation = true;
        this.editedCalculationIndex = index;
        this.calculationForm.patchValue({
            computed_name: calc.computed_name || (calc as any).computedValueName || ''
        });
        this.draftExpression = this.cloneGroupNode(calc.expression);
        this.selectedGroupId = this.draftExpression.id;

        const nameControl = this.calculationForm.get('computed_name');
        nameControl?.setValidators([Validators.required]);
        nameControl?.updateValueAndValidity();
        this.calculationForm.updateValueAndValidity();
        this.cdr.detectChanges();
        this.saveDraft();
    }

    removeCalculation(index: number): void {
        this.calculations.splice(index, 1);
        this.calculations = [...this.calculations];

        // Reset edit mode if the currently edited item is removed
        if (this.isEditingCalculation && this.editedCalculationIndex === index) {
            this.isEditingCalculation = false;
            this.editedCalculationIndex = -1;
            this.resetCalculationForm();
        } else if (this.isEditingCalculation && this.editedCalculationIndex > index) {
            this.editedCalculationIndex--;
        }

        this.updateAvailableSources();
        this.saveDraft();
    }

    formatSource(source: string): string {
        if (!source) return '';
        const sourceWithoutPrefix = source.replace(/^(balance|status)_/i, '');
        const sourceMatch = sourceWithoutPrefix.match(/^(.*)_(source|destination)$/i);

        if (sourceMatch) {
            const baseName = (sourceMatch[1] || '')
                .replace(/_/g, ' ')
                .replace(/\b\w/g, l => l.toUpperCase())
                .trim();
            const side = (sourceMatch[2] || '').toLowerCase();
            return baseName ? `${baseName} (${side})` : side;
        }

        return sourceWithoutPrefix.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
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
        this.resetCalculationForm();
        this.saveDraft();
    }

    isCalculationDraftValid(): boolean {
        const name = (this.calculationForm.get('computed_name')?.value || '').trim();
        return !!name && this.isValidExpressionGroup(this.draftExpression);
    }

    formatCalculationExpression(calc: CalculationStep): string {
        return this.formatExpressionGroup(calc.expression);
    }

    onSubmit(): void {
        if (this.hasDuplicateCustomBalanceNameInList()) {
            this.notificationService.alertError('Duplicate custom balance name detected: names must be unique (ignoring case and spaces)');
            return;
        }

        if (this.calculations.length === 0) {
            this.notificationService.alertError('At least one calculation is required');
            return;
        }

        this.isLoading = true;

        const payload: any = {
            moduleTypeId: Number(this.step1Form.value.moduleTypeId),
            summaryComputationTree: {
                version: 2,
                calculations: this.serializeCalculations()
            },
            customBalances: this.buildCustomBalancesPayload(),
            balances: this.balances.map(({ displayType, ...rest }) => rest),
            statuses: this.statuses.map(({ includePendingLabel, includeChargesLabel, ...rest }) => rest)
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
        this.clearDraft();
        this.router.navigate(['/admin/configurations/summary']);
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
            if (fromValue && !['SOURCE', 'DESTINATION'].includes(fromValue)) {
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
        const statusName = (status?.statusName || '').toLowerCase().trim().replace(/\s+/g, '_');
        const from = (status?.from || '').toLowerCase();
        const pendingSegment = status?.includePending ? '_plus_pending' : '';
        const chargesSegment = status?.includeCharges ? '_plus_charges' : '';
        return `status_${statusName}${pendingSegment}${chargesSegment}_${from}`;
    }

    private normalizeStatuses(statuses: any[]): any[] {
        return (statuses || []).map((status) => ({
            ...status,
            from: this.normalizeEnumValue(status?.from || status?.obtainFrom),
            includePending: !!status?.includePending,
            includeCharges: !!status?.includeCharges,
            includePendingLabel: status?.includePending ? 'Yes' : 'No',
            includeChargesLabel: status?.includeCharges ? 'Yes' : 'No'
        }));
    }

    private normalizeEnumValue(value: any): string {
        return (value || '').toString().trim().toUpperCase();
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
            !!s?.includeCharges === !!row?.includeCharges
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
        normalized = normalized.replace(/\bclosing\s+balance\s+source\b/gi, 'closing_balance_source');
        normalized = normalized.replace(/\bclosing\s+balance\s+destination\b/gi, 'closing_balance_destination');
        normalized = normalized.replace(/\bopening\s+bal\s+source\b/gi, 'opening_bal_source');
        normalized = normalized.replace(/\bopening\s+balance\s+destination\b/gi, 'opening_balance_destination');

        return normalized.replace(/\s+/g, ' ').trim();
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

    private operatorSymbol(operator: CalculationOperatorValue): string {
        return operator === 'plus' ? '+' : operator === 'minus' ? '-' : operator === 'multiple' ? '×' : '÷';
    }
}
