import { Component, OnInit, OnDestroy, Inject } from "@angular/core";
import { FormBuilder, FormGroup, FormArray, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, finalize, debounceTime } from 'rxjs/operators';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from "src/app/data/services/notification.service";
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { ReconService } from "../../recon.service";
import { MatchingRuleConfigsService } from "../../../matching-rules-configs/services/matching-rules-configs.service";

export enum OperationType {
  AMOUNT_DIFF = 'AMOUNT_DIFF',
  DATE_COMPARISON = 'DATE_COMPARISON',
  NUMERIC_COMPARISON = 'NUMERIC_COMPARISON',
  REGEX_PATTERN_MATCH = 'REGEX_PATTERN_MATCH',
  TEXT_CONTAINS = 'TEXT_CONTAINS',
  TEXT_EQUALS = 'TEXT_EQUALS',
  TEXT_NOT_EQUALS = 'TEXT_NOT_EQUALS',
  TEXT_PREFIX = 'TEXT_PREFIX',
  TEXT_SUFFIX = 'TEXT_SUFFIX'
}

export enum ConditionCategory {
  DESTINATION = 'DESTINATION',
  DESTINATION_VS_DESTINATION = 'DESTINATION_VS_DESTINATION',
  SOURCE = 'SOURCE',
  SOURCE_VS_DESTINATION = 'SOURCE_VS_DESTINATION',
  SOURCE_VS_SOURCE = 'SOURCE_VS_SOURCE'
}

interface ModuleType {
  id: number;
  name: string;
}

interface Column {
  id: number;
  columnName: string;
  headerName: string;
  dataType: string;
  status: boolean;
}

interface ColumnResponse {
  id: number;
  columnName: string;
  headerName: string;
  dataType: string;
  status: boolean;
  createdAt?: any[];
  updatedAt?: any[] | null;
  createdBy?: string;
  updatedBy?: string | null;
}

interface ApiResponse<T> {
  success: boolean;
  result: {
    content?: T[];
    data?: T[];
    totalElements?: number;
    totalPages?: number;
  };
}

interface Condition {
  id?: number;
  sequenceOrder: number;
  operationType: OperationType;
  conditionCategory: ConditionCategory;
  fieldA: string;
  operator: string;
  fieldB: string;
  literalValue: string;
}

interface ConditionDisplay extends Condition {
  fieldADisplay?: string;
  fieldBDisplay?: string;
}

interface StatusConditionData {
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
  hasManualMatching: boolean;
  moduleTypeId: number;
  conditions: Condition[];
}

@Component({
  standalone: false,
  selector: 'app-add-status-conditions',
  templateUrl: './add-status-conditions.component.html',
  styleUrls: ['./add-status-conditions.component.scss']
})
export class AddStatusConditionsComponent implements OnInit, OnDestroy {
  statusConditionForm: FormGroup;
  conditionForm: FormGroup; // Single condition form
  operationTypes = Object.values(OperationType);
  conditionCategories = Object.values(ConditionCategory);
  operators = ['>', '>=', '<', '<=', '==', '!='];
  
  moduleTypes: ModuleType[] = [];
  columns: Column[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loading = false;

  // Draft and preview
  conditionsPreview: ConditionDisplay[] = [];
  draftSaved = false;
  showPreview = false; // Accordion toggle state

  // Search filters
  fieldASearch: string = '';
  fieldBSearch: string = '';

  private destroy$ = new Subject<void>();
  private DRAFT_KEY = 'status_condition_draft';

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<AddStatusConditionsComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configService: ConfigshandlerService,
    private columnsService: MatchingRuleConfigsService,
    private reconService: ReconService,
    private snackBar: MatSnackBar,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.statusConditionForm = this.createForm();
    this.conditionForm = this.createConditionForm();
    this.dialogRef.disableClose = true;
  }

  ngOnInit(): void {
    this.loadModuleTypes();
    this.loadColumns();
    this.loadDraft();

    if (this.data?.mode === 'edit' && this.data?.statusCondition) {
      this.populateForm(this.data.statusCondition);
    }

    // Auto-save draft
    this.statusConditionForm.valueChanges.pipe(
      debounceTime(1000),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      this.saveDraft();
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      statusName: ['', [Validators.required, Validators.maxLength(100)]],
      reason: ['', [Validators.required, Validators.maxLength(500)]],
      priority: [0, [Validators.required, Validators.min(0), Validators.max(10)]],
      isCarriedForward: [false, Validators.required],
      hasManualMatching: [false, Validators.required],
      moduleTypeId: [null, Validators.required]
    });
  }

  private createConditionForm(condition?: Condition): FormGroup {
    const form = this.fb.group({
      id: [condition?.id || 0],
      sequenceOrder: [condition?.sequenceOrder || 0, [Validators.required, Validators.min(0)]],
      operationType: [condition?.operationType || '', Validators.required],
      conditionCategory: [condition?.conditionCategory || '', Validators.required],
      fieldA: [condition?.fieldA || '', Validators.required],
      operator: [condition?.operator || ''],
      fieldB: [condition?.fieldB || ''],
      literalValue: [condition?.literalValue || '']
    });

    // Listen to operation type and category changes
    form.get('operationType')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(type => {
      this.updateValidators(form, type, form.get('conditionCategory')?.value);
    });

    form.get('conditionCategory')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(category => {
      this.updateValidators(form, form.get('operationType')?.value, category);
    });

    return form;
  }

  private updateValidators(form: FormGroup, operationType: string, conditionCategory: string): void {
    const fieldBControl = form.get('fieldB');
    const literalValueControl = form.get('literalValue');
    const operatorControl = form.get('operator');

    // Reset validators
    fieldBControl?.clearValidators();
    literalValueControl?.clearValidators();
    operatorControl?.clearValidators();

    // Check if category contains VS
    const categoryContainsVS = conditionCategory?.includes('VS');

    // AMOUNT_DIFF requires both fieldB and literalValue
    if (operationType === 'AMOUNT_DIFF') {
      fieldBControl?.setValidators([Validators.required]);
      literalValueControl?.setValidators([Validators.required]);
      operatorControl?.setValidators([Validators.required]);
    }
    // TEXT_PREFIX, TEXT_SUFFIX, TEXT_CONTAINS - disable operator
    else if (['TEXT_PREFIX', 'TEXT_SUFFIX', 'TEXT_CONTAINS'].includes(operationType)) {
      operatorControl?.disable();
      form.patchValue({ operator: '' }, { emitEvent: false });
    }
    // TEXT_EQUALS - auto-select ==
    else if (operationType === 'TEXT_EQUALS') {
      operatorControl?.disable();
      form.patchValue({ operator: '==' }, { emitEvent: false });
      operatorControl?.setValidators([Validators.required]);
    }
    // TEXT_NOT_EQUALS - auto-select !=
    else if (operationType === 'TEXT_NOT_EQUALS') {
      operatorControl?.disable();
      form.patchValue({ operator: '!=' }, { emitEvent: false });
      operatorControl?.setValidators([Validators.required]);
    }
    // NUMERIC_COMPARISON - fieldB or literalValue required
    else if (operationType === 'NUMERIC_COMPARISON') {
      operatorControl?.enable();
      operatorControl?.setValidators([Validators.required]);
      // At least one of fieldB or literalValue required
      form.setValidators(this.atLeastOneRequired('fieldB', 'literalValue'));
    }
    else {
      operatorControl?.enable();
      operatorControl?.setValidators([Validators.required]);
    }

    // If category contains VS, fieldB is required
    if (categoryContainsVS) {
      fieldBControl?.setValidators([Validators.required]);
      operatorControl?.setValidators([Validators.required]);
      operatorControl?.enable();
    }

    fieldBControl?.updateValueAndValidity();
    literalValueControl?.updateValueAndValidity();
    operatorControl?.updateValueAndValidity();
  }

  private atLeastOneRequired(...fields: string[]) {
    return (group: FormGroup) => {
      const hasValue = fields.some(field => {
        const control = group.get(field);
        return control && control.value && control.value.toString().trim() !== '';
      });
      return hasValue ? null : { atLeastOneRequired: true };
    };
  }

  addConditionToPreview(): void {
    if (this.conditionForm.valid) {
      const conditionValue = this.conditionForm.value;
      
      // Set sequence order based on preview length
      conditionValue.sequenceOrder = this.conditionsPreview.length;
      
      // Map columnName to headerName for display
      const fieldAColumn = this.columns.find(c => c.columnName === conditionValue.fieldA);
      const fieldBColumn = this.columns.find(c => c.columnName === conditionValue.fieldB);
      
      const conditionDisplay: ConditionDisplay = {
        ...conditionValue,
        fieldADisplay: fieldAColumn?.headerName || conditionValue.fieldA,
        fieldBDisplay: fieldBColumn?.headerName || conditionValue.fieldB
      };
      
      this.conditionsPreview.push(conditionDisplay);
      this.snackBar.open('Condition added to preview', 'Close', { duration: 2000 });
      
      // Reset the form but keep the sequence order incremented
      this.conditionForm.reset({
        id: 0,
        sequenceOrder: this.conditionsPreview.length,
        operationType: '',
        conditionCategory: '',
        fieldA: '',
        operator: '',
        fieldB: '',
        literalValue: ''
      });
      
      // Clear search filters
      this.fieldASearch = '';
      this.fieldBSearch = '';
      
      this.saveDraft();
    } else {
      this.conditionForm.markAllAsTouched();
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
    }
  }

  removeFromPreview(index: number): void {
    this.conditionsPreview.splice(index, 1);
    // Update sequence orders
    this.conditionsPreview.forEach((cond, idx) => {
      cond.sequenceOrder = idx;
    });
    // Update form sequence order
    this.conditionForm.patchValue({ sequenceOrder: this.conditionsPreview.length });
    this.snackBar.open('Condition removed from preview', 'Close', { duration: 2000 });
    this.saveDraft();
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.configService.getAllModuleTypes(0, 1000, 'id', 'asc').pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response;
        this.moduleTypes = Array.isArray(data) ? data.map((item: any) => ({
          id: item.id,
          name: item.name || item.moduleName
        })) : [];
      },
      error: (error) => {
        console.error('Error loading module types:', error);
        this.snackBar.open('Failed to load module types', 'Close', { duration: 2000 });
      }
    });
  }

  private loadColumns(): void {
    this.loadingColumns = true;
    this.columnsService.getAllColumns().pipe(
      finalize(() => this.loadingColumns = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response.content || [];
        this.columns = Array.isArray(data) ? data.map((item: any) => ({
          id: item.id,
          columnName: item.columnName,
          headerName: item.headerName,
          dataType: item.dataType,
          status: item.status
        })) : [];
      },
      error: (error) => {
        console.error('Error loading columns:', error);
        this.snackBar.open('Failed to load columns', 'Close', { duration: 2000 });
      }
    });
  }

  getFilteredColumns(searchTerm: string): Column[] {
    if (!searchTerm) return this.columns;
    const term = searchTerm.toLowerCase();
    return this.columns.filter(col => 
      col.headerName.toLowerCase().includes(term) || 
      col.columnName.toLowerCase().includes(term)
    );
  }

  private saveDraft(): void {
    const draft = {
      formData: this.statusConditionForm.value,
      preview: this.conditionsPreview,
      timestamp: new Date().toISOString()
    };
    localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

  private loadDraft(): void {
    const draft = localStorage.getItem(this.DRAFT_KEY);
    if (draft && !this.data?.mode) {
      const parsed = JSON.parse(draft);
      this.statusConditionForm.patchValue(parsed.formData);
      this.conditionsPreview = parsed.preview || [];
      
      // Update sequence order in condition form
      this.conditionForm.patchValue({ 
        sequenceOrder: this.conditionsPreview.length 
      });
      
      this.draftSaved = true;
      this.snackBar.open('Draft restored', 'Close', { duration: 2000 });
    }
  }

  private clearDraft(): void {
    localStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
  }

  private populateForm(statusCondition: any): void {
    this.statusConditionForm.patchValue({
      statusName: statusCondition.statusName,
      reason: statusCondition.reason,
      priority: statusCondition.priority,
      isCarriedForward: statusCondition.isCarriedForward,
      hasManualMatching: statusCondition.hasManualMatching,
      moduleTypeId: statusCondition.moduleTypeId
    });

    if (statusCondition.conditions && statusCondition.conditions.length > 0) {
      statusCondition.conditions.forEach((condition: Condition) => {
        const fieldAColumn = this.columns.find(c => c.columnName === condition.fieldA);
        const fieldBColumn = this.columns.find(c => c.columnName === condition.fieldB);
        
        this.conditionsPreview.push({
          ...condition,
          fieldADisplay: fieldAColumn?.headerName || condition.fieldA,
          fieldBDisplay: fieldBColumn?.headerName || condition.fieldB
        });
      });
      
      // Update sequence order
      this.conditionForm.patchValue({ 
        sequenceOrder: this.conditionsPreview.length 
      });
    }
  }

  onSubmit(): void {
    if (!this.statusConditionForm.valid) {
      this.statusConditionForm.markAllAsTouched();
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    if (this.conditionsPreview.length === 0) {
      this.snackBar.open('Please add at least one condition to the preview', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    
    // Clean conditions - remove display fields and ensure proper structure
    const cleanedConditions: Condition[] = this.conditionsPreview.map(cond => ({
      id: cond.id || 0,
      sequenceOrder: cond.sequenceOrder,
      operationType: cond.operationType,
      conditionCategory: cond.conditionCategory,
      fieldA: cond.fieldA,
      operator: cond.operator || '',
      fieldB: cond.fieldB || '',
      literalValue: cond.literalValue || ''
    }));

    const statusConditionData: StatusConditionData = {
      ...this.statusConditionForm.value,
      conditions: cleanedConditions
    };

    console.log('Submitting payload:', JSON.stringify(statusConditionData, null, 2));

    const apiCall = this.data?.mode === 'edit'
      ? this.reconService.updateStatusCondition(this.data.statusCondition.id, statusConditionData)
      : this.reconService.createStatusCondition(statusConditionData);

    apiCall.pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        const successMessage = this.data?.mode === 'edit'
          ? 'Status Condition updated successfully!'
          : 'Status Condition created successfully!';
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        this.clearDraft();
        this.dialogRef.close(true);
      },
      error: (error: any) => {
        console.error('Failed to save Status Condition:', error);
        const errorMessage = error.error?.message || error.message || 'Failed to save Status Condition';
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  onClose(): void {
    if (this.statusConditionForm.dirty || this.conditionsPreview.length > 0) {
      if (confirm('You have unsaved changes. Your draft has been saved. Are you sure you want to close?')) {
        this.dialogRef.close();
      }
    } else {
      this.dialogRef.close();
    }
  }

  onCancel(): void {
    this.onClose();
  }

  formatEnumValue(value: string): string {
    return value.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  trackByIndex(index: number): number {
    return index;
  }
}