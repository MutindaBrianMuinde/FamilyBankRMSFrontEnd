import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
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

interface CalculationStep {
    operands: CalculationOperand[];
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

    // UI Helpers
    isLoading: boolean = false;
    showExtraOperand: boolean = false;
    isEditingBalance: boolean = false;
    editedBalanceIndex = -1;
    isEditingStatus = false;
    editedStatusIndex = -1;

    isEditingCalculation = false;
    editedCalculationIndex = -1;

    operators = [
        { label: '+', value: 'plus' },
        { label: '-', value: 'minus' },
        { label: '×', value: 'multiple' },
        { label: '÷', value: 'divide' },
        { label: '── Assign Result ──', value: 'ASSIGN_RESULT' }
    ];

    balanceColumns = [
        { label: "#", field: "index" },
        { label: 'Type', field: 'type' },
        { label: 'From', field: 'from' }
    ];
    balanceActions = [
        { label: 'Edit', icon: 'edit', onClick: (row: any, index: number) => this.editBalance(row, index) },
        { label: 'Delete', icon: 'delete', color: 'warn', onClick: (row: any, index: number) => this.removeBalance(row, index) }
    ];

    statusColumns = [
        { label: "#", field: "index" },
        { label: 'Status Name', field: 'statusName' },
        { label: 'From', field: 'from' }
    ];
    statusActions = [
        { label: 'Edit', icon: 'edit', onClick: (row: any, index: number) => this.editStatus(row, index) },
        { label: 'Delete', icon: 'delete', color: 'warn', onClick: (row: any, index: number) => this.removeStatus(row, index) }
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
        this.step1Form = this.fb.group({
            moduleTypeId: ['', Validators.required]
        });

        this.balanceForm = this.fb.group({
            type: ['', Validators.required],
            from: ['', Validators.required]
        });

        this.statusForm = this.fb.group({
            statusId: ['', Validators.required],
            from: ['', Validators.required]
        });

        this.calculationForm = this.fb.group({
            operands: this.fb.array([
                this.fb.group({ source: ['', Validators.required], operator: ['', Validators.required] })
            ]),
            computed_name: [''] // No validator yet, will be added in onOperatorChange
        });
    }

    get operands(): FormArray {
        return this.calculationForm.get('operands') as FormArray;
    }

    // Determine if we should show the "Result Name" input or the "Next Action" dropdown
    get showResultInput(): boolean {
        const operands = this.operands;
        if (operands.length < 1) return false; // Should always have at least one operand
        const lastOperand = operands.at(operands.length - 1);
        return lastOperand.get('operator')?.value === 'ASSIGN_RESULT';
    }

    addOperand(): void {
        const operands = this.operands;
        operands.push(this.fb.group({
            source: ['', Validators.required],
            operator: ['', Validators.required]
        }));
    }

    onOperatorChange(index: number): void {
        const operands = this.operands;
        const opControl = operands.at(index).get('operator');
        const opValue = opControl?.value;
        const nameControl = this.calculationForm.get('computed_name');

        if (opValue === 'ASSIGN_RESULT') {
            // Remove any trailing operands
            while (operands.length > index + 1) {
                operands.removeAt(operands.length - 1);
            }
            nameControl?.setValidators([Validators.required]);
        } else if (opValue && opValue !== 'ASSIGN_RESULT') {
            // Need a next operand for the next value
            if (operands.length === index + 1) {
                this.addOperand();
            }
            nameControl?.clearValidators();
            nameControl?.setValue('');
        }

        // Force thorough validation refresh and UI sync
        nameControl?.markAsTouched();
        nameControl?.updateValueAndValidity({ emitEvent: true });
        operands.updateValueAndValidity({ emitEvent: true });
        this.calculationForm.updateValueAndValidity({ emitEvent: true });

        // Final fallback to ensure button re-evaluates
        this.calculationForm.markAsDirty();
        this.cdr.detectChanges();
        this.saveDraft();
    }

    onNameInput(): void {
        this.calculationForm.get('computed_name')?.updateValueAndValidity();
        this.calculationForm.updateValueAndValidity({ emitEvent: true });
        this.cdr.detectChanges();
        this.saveDraft();
    }

    removeOperand(index: number): void {
        const operands = this.operands;
        if (operands.length > 2) {
            operands.removeAt(index);
        }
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
                    this.balances = data.balances;
                    this.includeBalances = this.balances.length > 0;
                } else {
                    this.includeBalances = false;
                }

                if (data.statuses) {
                    this.statuses = data.statuses;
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
                                this.balances = tree.balances;
                                this.includeBalances = this.balances.length > 0;
                            } else {
                                this.includeBalances = false;
                            }

                            if (tree.statuses) {
                                this.statuses = tree.statuses;
                                this.includeStatuses = this.statuses.length > 0;
                            } else {
                                this.includeStatuses = false;
                            }

                            if (tree.calculations) {
                                // Existing nested format
                                const calcs = tree.calculations || [];
                                this.calculations = calcs.map((c: any) => {
                                    if (c.operands) return { ...c, computed_name: c.computed_name || c.computedValueName };
                                    // Legacy conversion within nested
                                    const operands: CalculationOperand[] = [
                                        { source: c.value1 || c.source1, operator: c.operator1 || c.operator },
                                        { source: c.value2 || c.source2, operator: c.operator2 }
                                    ];
                                    if (c.source3 || c.value3) {
                                        operands.push({ source: c.source3 || c.value3 });
                                    } else {
                                        operands[1].operator = undefined;
                                    }
                                    return {
                                        operands,
                                        computed_name: c.computed_name || c.computedValueName
                                    };
                                });
                            } else {
                                // NEW FLATTENED FORMAT DETECTED
                                this.reconstructCalculationsFromFlat(tree);
                            }
                        }
                        // Fallback for legacy array format
                        else if (Array.isArray(tree)) {
                            this.calculations = tree.map((c: any) => {
                                if (c.operands) return { ...c, computed_name: c.computed_name || c.computedValueName };
                                const operands: CalculationOperand[] = [
                                    { source: c.value1 || c.source1, operator: c.operator1 || c.operator },
                                    { source: c.value2 || c.source2, operator: c.operator2 }
                                ];
                                if (c.source3 || c.value3) {
                                    operands.push({ source: c.source3 || c.value3 });
                                } else {
                                    operands[1].operator = undefined;
                                }
                                return {
                                    operands,
                                    computed_name: c.computed_name || c.computedValueName
                                };
                            });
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
                this.balances = draft.balances || [];
                this.statuses = draft.statuses || [];
                this.calculations = (draft.calculations || []).map((c: any) => ({
                    ...c,
                    computed_name: c.computed_name || c.computedValueName
                }));
                this.currentStep = draft.currentStep || 1;
                if (draft.includeBalances !== undefined) this.includeBalances = draft.includeBalances;
                if (draft.includeStatuses !== undefined) this.includeStatuses = draft.includeStatuses;

                this.updateAvailableSources();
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

        // Duplicate Check
        const isDuplicate = this.balances.some((b, idx) =>
            b.type === val.type && b.from === val.from && (!this.isEditingBalance || idx !== this.editedBalanceIndex)
        );

        if (isDuplicate) {
            this.notificationService.alertError('Duplicate balance entry: This type and source combination already exists');
            return;
        }

        if (this.isEditingBalance) {
            this.balances[this.editedBalanceIndex] = val;
            this.balances = [...this.balances];
            this.isEditingBalance = false;
            this.editedBalanceIndex = -1;
        } else {
            this.balances = [...this.balances, val];
        }
        this.balanceForm.reset({ type: '', from: '' });
        this.saveDraft();
    }

    editBalance(row: any, index: number): void {
        this.isEditingBalance = true;
        this.editedBalanceIndex = index;
        this.balanceForm.patchValue(row);
    }

    removeBalance(row: any, index: number): void {
        // Since dynamic-tables might pass wrong index if filtered, we find it
        const actualIndex = this.balances.indexOf(row);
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

        // Duplicate Check
        const isDuplicate = this.statuses.some((s, idx) =>
            s.statusId == val.statusId && s.from === val.from && (!this.isEditingStatus || idx !== this.editedStatusIndex)
        );

        if (isDuplicate) {
            this.notificationService.alertError('Duplicate status entry: This status and source combination already exists');
            return;
        }

        const selected = this.availableStatuses.find(s => s.id == val.statusId);
        const item = { ...val, statusName: selected ? selected.statusName : 'Unknown' };

        if (this.isEditingStatus) {
            this.statuses[this.editedStatusIndex] = item;
            this.statuses = [...this.statuses];
            this.isEditingStatus = false;
            this.editedStatusIndex = -1;
        } else {
            this.statuses = [...this.statuses, item];
        }
        this.statusForm.reset({ statusId: '', from: '' });
        this.saveDraft();
    }

    editStatus(row: any, index: number): void {
        this.isEditingStatus = true;
        this.editedStatusIndex = index;
        this.statusForm.patchValue(row);
    }

    removeStatus(row: any, index: number): void {
        const actualIndex = this.statuses.indexOf(row);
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
            this.availableSources.push(`balance_${b.type.toLowerCase()}_${b.from.toLowerCase()}`);
        });
        this.statuses.forEach(s => {
            this.availableSources.push(`status_${s.statusName.toLowerCase().replace(/ /g, '_')}_${s.from.toLowerCase()}`);
        });
        // Include previously computed values from the current chain
        this.calculations.forEach(c => {
            if (c.computed_name) {
                this.availableSources.push(c.computed_name);
            }
        });
    }

    addCalculation(): void {
        if (this.calculationForm.invalid) {
            this.notificationService.alertError('Please fill all calculation fields');
            return;
        }

        const formVal = this.calculationForm.getRawValue();
        const newCalc: CalculationStep = {
            operands: [...formVal.operands],
            computed_name: formVal.computed_name || ''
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
        this.calculationForm.reset({
            computed_name: ''
        });
        const operands = this.operands;
        while (operands.length > 0) {
            operands.removeAt(0);
        }
        // Start with just 1 operand. The next will be added when Op1 is selected.
        operands.push(this.fb.group({ source: ['', Validators.required], operator: ['', Validators.required] }));
        this.calculationForm.get('computed_name')?.clearValidators();
        this.calculationForm.get('computed_name')?.updateValueAndValidity();
    }

    editCalculation(calc: CalculationStep, index: number): void {
        this.isEditingCalculation = true;
        this.editedCalculationIndex = index;

        const operands = this.operands;
        while (operands.length > 0) {
            operands.removeAt(0);
        }

        // Reconstruct operands
        (calc.operands || []).forEach((op) => {
            operands.push(this.fb.group({
                source: [op.source, Validators.required],
                operator: [op.operator || 'plus', Validators.required]
            }));
        });

        const nameControl = this.calculationForm.get('computed_name');
        const lastOp = calc.operands ? calc.operands[calc.operands.length - 1]?.operator : null;

        if (lastOp === 'ASSIGN_RESULT') {
            nameControl?.setValidators([Validators.required]);
        } else {
            nameControl?.clearValidators();
        }

        // Patch the result name
        this.calculationForm.patchValue({
            computed_name: calc.computed_name || (calc as any).computedValueName || ''
        });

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
        return source.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }

    onSubmit(): void {
        if (this.calculations.length === 0) {
            this.notificationService.alertError('At least one calculation is required');
            return;
        }

        this.isLoading = true;

        const payload: any = {
            moduleTypeId: Number(this.step1Form.value.moduleTypeId),
            summaryComputationTree: {
                ...this.flattenCalculations()
            },
            balances: this.balances,
            statuses: this.statuses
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

    private flattenCalculations(): any {
        const result: any = {};
        let valueCounter = 1;
        let operatorCounter = 1;
        let computedNameCounter = 1;
        let previousResultName: string | null = null;

        this.calculations.forEach((calc, calcIndex) => {
            const operands = calc.operands || [];
            if (operands.length === 0) return;

            operands.forEach((op, opIndex) => {
                if (opIndex === 0) {
                    // First operand: check if it's a continuation from previous result
                    if (calcIndex > 0 && previousResultName && op.source === previousResultName) {
                        // Skip emitting value_N if it matches previous result
                    } else {
                        result[`value_${valueCounter++}`] = op.source;
                    }
                } else {
                    // Subsequent operands: add operator and value
                    const prevOp = operands[opIndex - 1];

                    result[`operator_${operatorCounter++}`] = prevOp.operator;
                    result[`value_${valueCounter++}`] = op.source;

                    // Only add computed_value_name for the LAST operand if it has a user-assigned name
                    if (opIndex === operands.length - 1 && calc.computed_name) {
                        result[`computed_value_name_${computedNameCounter++}`] = calc.computed_name;
                        previousResultName = calc.computed_name;
                    }
                    // No more intermediate names - only user-assigned result names
                }
            });
        });

        return result;
    }

    // Helper to reconstruct UI model from flattened backend payload
    private reconstructCalculationsFromFlat(tree: any): void {
        this.calculations = [];
        let i = 1;
        const operands: CalculationOperand[] = [];

        if (tree[`value_${i}`]) {
            operands.push({ source: tree[`value_${i}`] });
        }

        while (tree[`operator_${i}`] && tree[`value_${i + 1}`]) {
            const op = tree[`operator_${i}`];
            const nextSource = tree[`value_${i + 1}`];

            if (operands.length > 0) {
                operands[operands.length - 1].operator = op;
            }

            operands.push({ source: nextSource });
            i++;
        }

        let finalName = '';
        if (i > 1 && tree[`computed_value_name_${i - 1}`]) {
            finalName = tree[`computed_value_name_${i - 1}`];
        }

        if (operands.length > 0) {
            this.calculations.push({
                operands: operands,
                computed_name: finalName
            });
        }
    }
}
