import { Component, OnInit, OnDestroy, Inject } from "@angular/core";
import { FormBuilder, FormGroup, Validators, AbstractControl } from "@angular/forms";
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
  id?: number;
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
  hasManualMatching: boolean;
  moduleTypeId: number; // Changed to number
  conditions: Condition[];
}

interface DraftData {
  formData: any;
  preview: ConditionDisplay[];
  timestamp: string;
}

@Component({
  standalone: false,
  selector: 'app-add-status-conditions',
  templateUrl: './add-status-conditions.component.html',
  styleUrls: ['./add-status-conditions.component.scss']
})
export class AddStatusConditionsComponent implements OnInit, OnDestroy {
  statusConditionForm: FormGroup;
  conditionForm: FormGroup;
  operationTypes = Object.values(OperationType);
  conditionCategories = Object.values(ConditionCategory);
  operators = ['>', '>=', '<', '<=', '==', '!='];
  
  moduleTypes: ModuleType[] = [];
  columns: Column[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loading = false;

  conditionsPreview: ConditionDisplay[] = [];
  draftSaved = false;
  showPreview = false;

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

    // Also save when conditions preview changes
    this.conditionForm.valueChanges.pipe(
      debounceTime(1000),
      takeUntil(this.destroy$)
    ).subscribe(() => {
      if (this.conditionForm.dirty) {
        this.saveDraft();
      }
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
      moduleTypeId: [null, [Validators.required]]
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
      this.updateConditionValidators(form, type, form.get('conditionCategory')?.value);
    });

    form.get('conditionCategory')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(category => {
      this.updateConditionValidators(form, form.get('operationType')?.value, category);
    });

    return form;
  }

  private updateConditionValidators(form: FormGroup, operationType: string, conditionCategory: string): void {
    const fieldBControl = form.get('fieldB');
    const literalValueControl = form.get('literalValue');
    const operatorControl = form.get('operator');

    // Reset all controls first
    fieldBControl?.clearValidators();
    literalValueControl?.clearValidators();
    operatorControl?.clearValidators();
    
    // Enable all controls
    fieldBControl?.enable();
    literalValueControl?.enable();
    operatorControl?.enable();

    const categoryContainsVS = conditionCategory?.includes('VS');

    switch (operationType) {
      case 'AMOUNT_DIFF':
        fieldBControl?.setValidators([Validators.required]);
        literalValueControl?.setValidators([Validators.required]);
        operatorControl?.setValidators([Validators.required]);
        break;
        
      case 'TEXT_PREFIX':
      case 'TEXT_SUFFIX':
      case 'TEXT_CONTAINS':
        operatorControl?.disable();
        operatorControl?.setValue('', { emitEvent: false });
        break;
        
      case 'TEXT_EQUALS':
        operatorControl?.disable();
        operatorControl?.setValue('==', { emitEvent: false });
        operatorControl?.setValidators([Validators.required]);
        break;
        
      case 'TEXT_NOT_EQUALS':
        operatorControl?.disable();
        operatorControl?.setValue('!=', { emitEvent: false });
        operatorControl?.setValidators([Validators.required]);
        break;
        
      case 'NUMERIC_COMPARISON':
        operatorControl?.setValidators([Validators.required]);
        // Set custom validator for at least one of fieldB or literalValue
        if (categoryContainsVS) {
          fieldBControl?.setValidators([Validators.required]);
        } else {
          form.setValidators(this.atLeastOneRequiredValidator('fieldB', 'literalValue'));
        }
        break;
        
      case 'DATE_COMPARISON':
      case 'REGEX_PATTERN_MATCH':
        operatorControl?.setValidators([Validators.required]);
        break;
        
      default:
        operatorControl?.setValidators([Validators.required]);
        break;
    }

    // If category contains VS, fieldB is required
    if (categoryContainsVS && operationType !== 'NUMERIC_COMPARISON') {
      fieldBControl?.setValidators([Validators.required]);
      operatorControl?.setValidators([Validators.required]);
    }

    fieldBControl?.updateValueAndValidity();
    literalValueControl?.updateValueAndValidity();
    operatorControl?.updateValueAndValidity();
  }

  private atLeastOneRequiredValidator(...fields: string[]) {
    return (group: AbstractControl) => {
      if (!(group instanceof FormGroup)) return null;
      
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
      
      // Find column display names
      const fieldAColumn = this.columns.find(c => c.columnName === conditionValue.fieldA);
      const fieldBColumn = this.columns.find(c => c.columnName === conditionValue.fieldB);
      
      const conditionDisplay: ConditionDisplay = {
        ...conditionValue,
        fieldADisplay: fieldAColumn?.headerName || conditionValue.fieldA,
        fieldBDisplay: fieldBColumn?.headerName || conditionValue.fieldB
      };
      
      this.conditionsPreview.push(conditionDisplay);
      this.snackBar.open('Condition added to preview', 'Close', { duration: 2000 });
      
      // Reset the form for next condition
      this.resetConditionForm();
      
      // Clear search filters
      this.fieldASearch = '';
      this.fieldBSearch = '';
      
      this.saveDraft();
    } else {
      this.conditionForm.markAllAsTouched();
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
    }
  }

  private resetConditionForm(): void {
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
    const draft: DraftData = {
      formData: this.statusConditionForm.value,
      preview: this.conditionsPreview,
      timestamp: new Date().toISOString()
    };
    sessionStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

  private loadDraft(): void {
    const draft = sessionStorage.getItem(this.DRAFT_KEY);
    if (draft && !this.data?.mode) {
      try {
        const parsed: DraftData = JSON.parse(draft);
        
        // Check if draft is not too old (optional, e.g., 24 hours)
        const draftDate = new Date(parsed.timestamp);
        const now = new Date();
        const hoursDiff = (now.getTime() - draftDate.getTime()) / (1000 * 60 * 60);
        
        if (hoursDiff <= 24) { // Keep draft for 24 hours
          this.statusConditionForm.patchValue(parsed.formData);
          this.conditionsPreview = parsed.preview || [];
          
          // Update sequence order in condition form
          this.conditionForm.patchValue({ 
            sequenceOrder: this.conditionsPreview.length 
          });
          
          this.draftSaved = true;
          this.snackBar.open('Draft restored from session storage', 'Close', { duration: 2000 });
        } else {
          // Clear expired draft
          this.clearDraft();
        }
      } catch (error) {
        console.error('Error loading draft:', error);
        this.clearDraft();
      }
    }
  }

  private clearDraft(): void {
    sessionStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
  }

  private populateForm(statusCondition: any): void {
    // Clear any existing draft when editing
    this.clearDraft();
    
    this.statusConditionForm.patchValue({
      statusName: statusCondition.statusName,
      reason: statusCondition.reason,
      priority: statusCondition.priority,
      isCarriedForward: statusCondition.isCarriedForward,
      hasManualMatching: statusCondition.hasManualMatching,
      moduleTypeId: Number(statusCondition.moduleTypeId) // Ensure it's a number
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
    const cleanedConditions: Condition[] = this.conditionsPreview.map(cond => {
      // For operation types that don't use operator, ensure it's empty string
      let operator = cond.operator || '';
      if (['TEXT_PREFIX', 'TEXT_SUFFIX', 'TEXT_CONTAINS'].includes(cond.operationType)) {
        operator = '';
      }
      
      return {
        id: cond.id || 0,
        sequenceOrder: cond.sequenceOrder,
        operationType: cond.operationType,
        conditionCategory: cond.conditionCategory,
        fieldA: cond.fieldA,
        operator: operator,
        fieldB: cond.fieldB || '',
        literalValue: cond.literalValue || ''
      };
    });

    const statusConditionData: StatusConditionData = {
      ...this.statusConditionForm.value,
      moduleTypeId: Number(this.statusConditionForm.value.moduleTypeId), // Ensure it's a number
      conditions: cleanedConditions
    };

    // Add id for edit mode
    if (this.data?.mode === 'edit' && this.data?.statusCondition?.id) {
      statusConditionData.id = this.data.statusCondition.id;
    }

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
        this.clearDraft(); // Clear draft after successful submission
        this.dialogRef.close(true);
      },
      error: (error: any) => {
        console.error('Failed to save Status Condition:', error);
        
        // Log detailed error information
        if (error.error) {
          console.error('Error details:', error.error);
        }
        
        let errorMessage = 'Failed to save Status Condition';
        if (error.error?.message) {
          errorMessage = error.error.message;
        } else if (error.message) {
          errorMessage = error.message;
        } else if (error.status === 400) {
          errorMessage = 'Bad Request: Please check your input data';
        }
        
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  onClose(): void {
    if (this.statusConditionForm.dirty || this.conditionsPreview.length > 0 || this.conditionForm.dirty) {
      const confirmClose = confirm('You have unsaved changes. Your draft has been saved in session storage. Are you sure you want to close?');
      if (confirmClose) {
        this.dialogRef.close();
      }
    } else {
      this.dialogRef.close();
    }
  }

  onCancel(): void {
    this.onClose();
  }

  clearAllDrafts(): void {
    if (confirm('Are you sure you want to clear all saved drafts? This action cannot be undone.')) {
      this.clearDraft();
      this.statusConditionForm.reset();
      this.conditionsPreview = [];
      this.resetConditionForm();
      this.snackBar.open('All drafts cleared', 'Close', { duration: 2000 });
    }
  }

  formatEnumValue(value: string): string {
    return value.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }

  trackByIndex(index: number): number {
    return index;
  }
}