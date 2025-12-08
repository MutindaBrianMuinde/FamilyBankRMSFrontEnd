import { Component, OnInit, OnDestroy, Inject } from "@angular/core";
import { FormBuilder, FormGroup, FormArray, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, finalize } from 'rxjs/operators';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationService } from "src/app/data/services/notification.service";
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { ReconService } from "../../recon.service";

export enum OperationType {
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

interface StatusConditionData {
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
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
  // Main Form
  statusConditionForm: FormGroup;

  // Enums
  operationTypes = Object.values(OperationType);
  conditionCategories = Object.values(ConditionCategory);

  // Module Types
  moduleTypes: ModuleType[] = [];
  loadingModuleTypes = false;

  // Loading States
  loading = false;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<AddStatusConditionsComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
    private snackBar: MatSnackBar,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.statusConditionForm = this.createForm();
  }

  ngOnInit(): void {
    this.loadModuleTypes();

    if (this.data?.mode === 'edit' && this.data?.statusCondition) {
      this.populateForm(this.data.statusCondition);
    } else {
      // Add one default condition for new forms
      this.addCondition();
    }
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
      moduleTypeId: [null, Validators.required],
      conditions: this.fb.array([])
    });
  }

  private createConditionForm(condition?: Condition): FormGroup {
    return this.fb.group({
      id: [condition?.id || 0],
      sequenceOrder: [condition?.sequenceOrder || 0, [Validators.required, Validators.min(0)]],
      operationType: [condition?.operationType || '', Validators.required],
      conditionCategory: [condition?.conditionCategory || '', Validators.required],
      fieldA: [condition?.fieldA || '', Validators.required],
      operator: [condition?.operator || '', Validators.required],
      fieldB: [condition?.fieldB || ''],
      literalValue: [condition?.literalValue || '']
    });
  }

  get conditions(): FormArray {
    return this.statusConditionForm.get('conditions') as FormArray;
  }

  addCondition(): void {
    const sequenceOrder = this.conditions.length;
    this.conditions.push(this.createConditionForm({ sequenceOrder } as Condition));
  }

  removeCondition(index: number): void {
    if (this.conditions.length > 1) {
      this.conditions.removeAt(index);
      // Update sequence orders
      this.conditions.controls.forEach((control, idx) => {
        control.patchValue({ sequenceOrder: idx });
      });
    } else {
      this.snackBar.open('At least one condition is required', 'Close', { duration: 2000 });
    }
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.reconService.getAllModuleTypes().pipe(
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

  private populateForm(statusCondition: any): void {
    this.statusConditionForm.patchValue({
      statusName: statusCondition.statusName,
      reason: statusCondition.reason,
      priority: statusCondition.priority,
      isCarriedForward: statusCondition.isCarriedForward,
      moduleTypeId: statusCondition.moduleTypeId
    });

    // Populate conditions
    if (statusCondition.conditions && statusCondition.conditions.length > 0) {
      statusCondition.conditions.forEach((condition: Condition) => {
        this.conditions.push(this.createConditionForm(condition));
      });
    } else {
      // Add one default condition if none exist
      this.addCondition();
    }
  }

  // Form submission
  onSubmit(): void {
    if (!this.statusConditionForm.valid) {
      this.statusConditionForm.markAllAsTouched();
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    if (this.conditions.length === 0) {
      this.snackBar.open('At least one condition is required', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    const statusConditionData: StatusConditionData = {
      statusName: this.statusConditionForm.value.statusName,
      reason: this.statusConditionForm.value.reason,
      priority: this.statusConditionForm.value.priority,
      isCarriedForward: this.statusConditionForm.value.isCarriedForward,
      moduleTypeId: this.statusConditionForm.value.moduleTypeId,
      conditions: this.conditions.value
    };

    const apiCall = this.data?.mode === 'edit'
      ? this.reconService.updateStatusCondition(this.data.statusCondition.id, statusConditionData)
      : this.reconService.createStatusCondition(statusConditionData);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        const successMessage = this.data?.mode === 'edit'
          ? 'Status Condition updated successfully!'
          : 'Status Condition created successfully!';
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        this.dialogRef.close(true);
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Failed to save Status Condition:', error);
        const errorMessage = error.error?.message || error.message || 'Failed to save Status Condition';
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  onClose(): void {
    if (this.statusConditionForm.dirty) {
      if (confirm('You have unsaved changes. Are you sure you want to close?')) {
        this.dialogRef.close();
      }
    } else {
      this.dialogRef.close();
    }
  }

  onCancel(): void {
    this.onClose();
  }

  trackByIndex(index: number): number {
    return index;
  }
}