import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import { FormBuilder, FormGroup, Validators, AbstractControl } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil, finalize, debounceTime } from 'rxjs/operators';
import { ReconService } from "../../recon.service";
import { MatchingConfigurationsService } from "../../../matching-configurations.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { MatSnackBar } from "@angular/material/snack-bar";

export enum OperationType {
  AMOUNT_DIFF = "AMOUNT_DIFF",
  DATE_COMPARISON = "DATE_COMPARISON",
  NUMERIC_COMPARISON = "NUMERIC_COMPARISON",
  REGEX_PATTERN_MATCH = "REGEX_PATTERN_MATCH",
  TEXT_CONTAINS = "TEXT_CONTAINS",
  TEXT_EQUALS = "TEXT_EQUALS",
  TEXT_NOT_EQUALS = "TEXT_NOT_EQUALS",
  TEXT_PREFIX = "TEXT_PREFIX",
  TEXT_SUFFIX = "TEXT_SUFFIX",
}

export enum ConditionCategory {
  DESTINATION = "DESTINATION",
  DESTINATION_VS_DESTINATION = "DESTINATION_VS_DESTINATION",
  SOURCE = "SOURCE",
  SOURCE_VS_DESTINATION = "SOURCE_VS_DESTINATION",
  SOURCE_VS_SOURCE = "SOURCE_VS_SOURCE",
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
  moduleTypeId: number;
  conditions: Condition[];
}

@Component({
  selector: 'app-add-status-conditions',
  standalone: false,
  templateUrl: './add-status-conditions.component.html',
  styleUrls: ['./add-status-conditions.component.scss']
})
export class AddStatusConditionsComponent implements OnInit, OnDestroy {
  step1Form: FormGroup;
  conditionForm: FormGroup;
  operationTypes = Object.values(OperationType);
  conditionCategories = Object.values(ConditionCategory);
  operators = [">", ">=", "<", "<=", "==", "!="];

  moduleTypes: ModuleType[] = [];
  columns: Column[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loading = false;
  conditionsPreview: ConditionDisplay[] = [];
  draftSaved = false;
  mode: 'create' | 'edit' | 'view' = 'create';
  private statusConditionId: number | null = null;
  private destroy$ = new Subject<void>();
  private DRAFT_KEY = 'status_condition_draft';
  alertMessage: string = '';
  alertType: 'success' | 'error' = 'success';
  isEditingCondition = false;
  showPreview = true;

  conditionColumns = [
    { label: "Order", field: "sequenceOrder" },
    { label: "Operation", field: "operationType", formatter: (row: ConditionDisplay) => this.formatEnumValue(row.operationType) },
    { label: "Category", field: "conditionCategory", formatter: (row: ConditionDisplay) => this.formatEnumValue(row.conditionCategory) },
    { label: "Field A", field: "fieldADisplay", formatter: (row: ConditionDisplay) => row.fieldADisplay || row.fieldA },
    { label: "Operator", field: "operator", formatter: (row: ConditionDisplay) => row.operator || '-' },
    { label: "Field B", field: "fieldBDisplay", formatter: (row: ConditionDisplay) => row.fieldBDisplay || row.fieldB || '-' },
    { label: "Literal", field: "literalValue", formatter: (row: ConditionDisplay) => row.literalValue || '-' }
  ];

  conditionActions: any[] = [];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar,
    private reconService: ReconService,
    private configService: ConfigshandlerService,
    private columnsService: MatchingConfigurationsService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog
  ) {
    this.step1Form = this.createStep1Form();
    this.conditionForm = this.createConditionForm();
  }

  ngOnInit(): void {
    this.loadModuleTypes();
    this.loadColumns();
    this.loadDraft();

    const modeParam = this.route.snapshot.url[0]?.path;
    const idParam = this.route.snapshot.paramMap.get('id');

    if (modeParam === 'edit' && idParam) {
      this.mode = 'edit';
      this.statusConditionId = +idParam;
      this.loadStatusCondition(this.statusConditionId);
    } else if (modeParam === 'view' && idParam) {
      this.mode = 'view';
      this.statusConditionId = +idParam;
      this.loadStatusCondition(this.statusConditionId);
      this.disableForms();
    }

    if (this.mode !== 'view') {
      this.conditionActions = [
        { label: "Edit", icon: "edit", onClick: (row: ConditionDisplay) => this.editCondition(row) },
        { label: "Delete", icon: "delete", color: "warn", onClick: (row: ConditionDisplay) => this.removeFromPreview(row) }
      ];
    }

    this.step1Form.valueChanges.pipe(debounceTime(1000), takeUntil(this.destroy$)).subscribe(() => this.saveDraftIfNotView());
    this.conditionForm.valueChanges.pipe(debounceTime(1000), takeUntil(this.destroy$)).subscribe(() => this.saveDraftIfNotView());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createStep1Form(): FormGroup {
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

    form.get('operationType')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((type) => {
      this.updateConditionValidators(form, type, form.get('conditionCategory')?.value);
    });

    form.get('conditionCategory')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((category) => {
      this.updateConditionValidators(form, form.get('operationType')?.value, category);
    });

    return form;
  }

  private disableForms(): void {
    this.step1Form.disable();
    this.conditionForm.disable();
  }

  private saveDraftIfNotView(): void {
    if (this.mode !== 'view') {
      this.saveDraft();
    }
  }

  isOperatorInputField(): boolean {
    return this.conditionForm.get('operationType')?.value === 'REGEX_PATTERN_MATCH';
  }

  isLiteralValueHidden(): boolean {
    return this.conditionForm.get('operationType')?.value === 'REGEX_PATTERN_MATCH';
  }

  isLiteralValueDatePicker(): boolean {
    return this.conditionForm.get('operationType')?.value === 'DATE_COMPARISON';
  }

  isLiteralValueNumeric(): boolean {
    const operationType = this.conditionForm.get('operationType')?.value;
    return operationType === 'AMOUNT_DIFF' || operationType === 'NUMERIC_COMPARISON';
  }

  addConditionToPreview(): void {
    if (this.conditionForm.valid) {
      const conditionValue = this.conditionForm.value;
      
      if (this.isLiteralValueDatePicker() && conditionValue.literalValue) {
        conditionValue.literalValue = this.formatDateToISO(conditionValue.literalValue);
      }

      const sourceCol = this.columns.find(c => c.columnName === conditionValue.fieldA);
      const destCol = this.columns.find(c => c.columnName === conditionValue.fieldB);

      const conditionDisplay: ConditionDisplay = {
        ...conditionValue,
        fieldADisplay: sourceCol?.headerName || conditionValue.fieldA,
        fieldBDisplay: destCol?.headerName || conditionValue.fieldB
      };

      if (this.isEditingCondition) {
        this.conditionsPreview = this.conditionsPreview.filter(c => c !== this.editedConditionTemp);
      }

      this.conditionsPreview = [...this.conditionsPreview, conditionDisplay];
      this.cdr.detectChanges();

      this.showAlert('Condition ' + (this.isEditingCondition ? 'updated' : 'added') + ' successfully', 'success');
      this.resetConditionForm();
      this.saveDraft();
    } else {
      this.conditionForm.markAllAsTouched();
      this.showAlert('Please complete all required fields for condition', 'error');
    }
  }

  private editedConditionTemp: any = null;

  editCondition(row: ConditionDisplay): void {
    this.editedConditionTemp = row;
    this.conditionForm.patchValue({
      id: row.id,
      sequenceOrder: row.sequenceOrder,
      operationType: row.operationType,
      conditionCategory: row.conditionCategory,
      fieldA: row.fieldA,
      operator: row.operator,
      fieldB: row.fieldB,
      literalValue: row.literalValue
    });
    this.removeFromPreview(row);
    this.isEditingCondition = true;
    this.cdr.detectChanges();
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
    this.isEditingCondition = false;
    this.editedConditionTemp = null;
  }

  removeFromPreview(row: ConditionDisplay): void {
    this.conditionsPreview = this.conditionsPreview.filter(c => c !== row);
    this.conditionsPreview.forEach((cond, idx) => {
      cond.sequenceOrder = idx;
    });
    this.cdr.detectChanges();
    this.showAlert('Condition removed successfully', 'success');
    this.saveDraft();
  }

  private formatDateToISO(date: Date | string): string {
    if (!date) return '';
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private updateConditionValidators(form: FormGroup, operationType: string, conditionCategory: string): void {
    const fieldBControl = form.get('fieldB');
    const literalValueControl = form.get('literalValue');
    const operatorControl = form.get('operator');

    fieldBControl?.clearValidators();
    literalValueControl?.clearValidators();
    operatorControl?.clearValidators();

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
        if (categoryContainsVS) {
          fieldBControl?.setValidators([Validators.required]);
        } else {
          form.setValidators(this.atLeastOneRequiredValidator('fieldB', 'literalValue'));
        }
        break;

      case 'REGEX_PATTERN_MATCH':
        operatorControl?.setValidators([Validators.required]);
        literalValueControl?.clearValidators();
        literalValueControl?.setValue('', { emitEvent: false });
        break;

      case 'DATE_COMPARISON':
        operatorControl?.setValidators([Validators.required]);
        literalValueControl?.setValidators([Validators.required]);
        break;

      default:
        operatorControl?.setValidators([Validators.required]);
        break;
    }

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
      const hasValue = fields.some((field) => {
        const control = group.get(field);
        return control && control.value && control.value.toString().trim() !== '';
      });
      return hasValue ? null : { atLeastOneRequired: true };
    };
  }

   private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.configService
      .getAllModuleTypes(0, 1000, "id", "asc")
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response) => {
          const data = response.result?.data || response;
          this.moduleTypes = Array.isArray(data)
            ? data.map((item: any) => ({
                id: item.id,
                name: item.name || item.moduleName,
              }))
            : [];
        },
        error: (error) => {
          console.error("Error loading module types:", error);
          this.snackBar.open("Failed to load module types", "Close", {
            duration: 2000,
          });
        },
      });
  }

  private loadColumns(): void {
    this.loadingColumns = true;
    this.columnsService.getAllColumns().pipe(
      finalize(() => this.loadingColumns = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (columns) => this.columns = columns,
      error: () => this.showAlert('Failed to load columns', 'error')
    });
  }

  getFilteredColumns(searchTerm?: string): Column[] {
    if (!searchTerm) return this.columns;
    const term = searchTerm.toLowerCase();
    return this.columns.filter(col =>
      col.headerName.toLowerCase().includes(term) ||
      col.columnName.toLowerCase().includes(term)
    );
  }

  private saveDraft(): void {
    const draft = {
      formData: this.step1Form.value,
      conditionsPreview: this.conditionsPreview,
      timestamp: new Date().toISOString()
    };
    localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

  private loadDraft(): void {
    const draft = localStorage.getItem(this.DRAFT_KEY);
    if (draft && this.mode === 'create') {
      const parsed = JSON.parse(draft);
      this.step1Form.patchValue(parsed.formData);
      this.conditionsPreview = parsed.conditionsPreview || [];
      this.draftSaved = true;
      this.showAlert('Draft restored', 'success');
    }
  }

  private clearDraft(): void {
    localStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
  }

  private loadStatusCondition(id: number): void {
    this.loading = true;
    this.reconService.searchStatusCondition(id).pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (config) => this.populateForm(config),
      error: () => this.showAlert('Failed to load status condition', 'error')
    });
  }

  private populateForm(config: StatusConditionData): void {
    this.conditionsPreview = [];
    
    this.step1Form.patchValue({
      statusName: config.statusName,
      reason: config.reason,
      priority: config.priority,
      isCarriedForward: config.isCarriedForward,
      hasManualMatching: config.hasManualMatching,
      moduleTypeId: config.moduleTypeId
    });

    config.conditions?.forEach(condition => {
      const s = this.columns.find(c => c.columnName === condition.fieldA);
      const d = this.columns.find(c => c.columnName === condition.fieldB);
      this.conditionsPreview.push({
        ...condition,
        fieldADisplay: s?.headerName || condition.fieldA,
        fieldBDisplay: d?.headerName || condition.fieldB
      });
    });

    this.cdr.detectChanges();
  }

  onSubmit(): void {
    if (!this.step1Form.valid) {
      this.step1Form.markAllAsTouched();
      this.showAlert('Please complete all required fields', 'error');
      return;
    }
    if (this.conditionsPreview.length === 0) {
      this.showAlert('Please add at least one condition', 'error');
      return;
    }

    this.loading = true;

    const cleanedConditions: Condition[] = this.conditionsPreview.map((c, idx) => ({
      id: c.id || 0,
      sequenceOrder: idx,
      operationType: c.operationType,
      conditionCategory: c.conditionCategory,
      fieldA: c.fieldA,
      operator: c.operator || '',
      fieldB: c.fieldB || '',
      literalValue: c.literalValue || ''
    }));

    const payload: StatusConditionData = {
      ...this.step1Form.value,
      moduleTypeId: Number(this.step1Form.value.moduleTypeId),
      conditions: cleanedConditions
    };

    const call = this.mode === 'edit'
      ? this.reconService.updateStatusCondition(this.statusConditionId!, payload)
      : this.reconService.createStatusCondition(payload);

    call.pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.showAlert(`Status Condition ${this.mode === 'edit' ? 'updated' : 'created'} successfully!`, 'success');
        this.clearDraft();
        this.router.navigateByUrl('/admin/configurations', { skipLocationChange: true }).then(() => {
          this.router.navigate(['/admin/configurations/recon-status']);
        });
      },
      error: (err: any) => {
        const msg = err.error?.message || 'Failed to save status condition';
        this.showAlert(msg, 'error');
      }
    });
  }

  onCancel(): void {
    const dirty = this.step1Form.dirty || this.conditionForm.dirty || this.conditionsPreview.length > 0;

    if (dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message: "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed: boolean) => {
        if (confirmed) {
          this.router.navigateByUrl("/admin/configurations", { skipLocationChange: true }).then(() => {
            this.router.navigate(["/admin/configurations/recon-status"]);
          });
        }
      });
    } else {
      this.router.navigateByUrl("/admin/configurations", { skipLocationChange: true }).then(() => {
        this.router.navigate(["/admin/configurations/recon-status"]);
      });
    }
  }

  showAlert(message: string, type: 'success' | 'error'): void {
    this.alertMessage = message;
    this.alertType = type;
    setTimeout(() => this.alertMessage = '', 5000);
  }

  formatEnumValue(value: string): string {
    return value.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase());
  }

  trackByIndex(i: number): number {
    return i;
  }
}