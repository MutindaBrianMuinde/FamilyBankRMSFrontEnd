import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import {
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
} from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil, finalize, debounceTime } from "rxjs/operators";
import {
  ReconService,
  StatusCondition,
  Condition,
  OperationType,
  ConditionCategory,
} from "../../recon.service";
import { MatchingConfigurationsService } from "../../../matching-configurations.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";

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

interface ConditionDisplay extends Condition {
  fieldADisplay?: string;
  fieldBDisplay?: string;
  operationTypeDisplay?: string;
  conditionCategoryDisplay?: string;
}

@Component({
  selector: "app-add-status-conditions",
  templateUrl: "./add-status-conditions.component.html",
  standalone: false,
})
export class AddStatusConditionsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  statusConditionForm: FormGroup;
  conditionForm: FormGroup;
  operators: string[] = [">", ">=", "<", "<=", "==", "!=", "=", "<>"];
  operationTypes = Object.values(OperationType);
  conditionCategories = Object.values(ConditionCategory);

  moduleTypes: ModuleType[] = [];
  selectedModule: ModuleType | null = null;
  columns: Column[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loading = false;

  conditionsPreview: ConditionDisplay[] = [];
  draftSaved = false;
  draftRestored = false; 
  currentStep = 1;
  mode: "create" | "edit" | "view" = "create";
  private statusConditionId: number | null = null;
  private destroy$ = new Subject<void>();
  private DRAFT_KEY = "status_condition_draft";
  alertMessage: string = "";
  alertType: "success" | "error" = "success";
  isEditingCondition = false;
  showPreview = true;

  conditionColumns = [
    { label: "Sequence", field: "sequenceOrder" },
    {
      label: "Operation Type",
      field: "operationTypeDisplay",
      formatter: (row: ConditionDisplay) =>
        this.formatEnumValue(row.operationType),
    },
    {
      label: "Category",
      field: "conditionCategoryDisplay",
      formatter: (row: ConditionDisplay) =>
        this.formatEnumValue(row.conditionCategory),
    },
    {
      label: "Field A",
      field: "fieldADisplay",
      formatter: (row: ConditionDisplay) => row.fieldADisplay || row.fieldA,
    },
    { label: "Operator", field: "operator" },
    {
      label: "Field B",
      field: "fieldBDisplay",
      formatter: (row: ConditionDisplay) =>
        row.fieldBDisplay || row.fieldB || "-",
    },
    {
      label: "Literal Value",
      field: "literalValue",
      formatter: (row: ConditionDisplay) => row.literalValue || "-",
    },
  ];

  conditionActions: any[] = [];

  private editedConditionTemp: any = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private reconService: ReconService,
    private configService: ConfigshandlerService,
    private columnsService: MatchingConfigurationsService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
  ) {
    console.log("AddStatusConditionsComponent constructor");
    console.log("Router URL:", this.router.url);
    this.statusConditionForm = this.createStatusConditionForm();
    this.conditionForm = this.createConditionForm();
  }

  ngOnInit(): void {
    console.log("AddStatusConditionsComponent ngOnInit");
    console.log("Current URL:", this.router.url);
    console.log("Route params:", this.route.snapshot.params);

    this.loadModuleTypes();
    this.loadColumns();

    // Get mode and id from route parameters
    const modeParam = this.route.snapshot.paramMap.get("mode");
    const idParam = this.route.snapshot.paramMap.get("id");

    // Try to get data from navigation state
    const navigationState =
      this.router.getCurrentNavigation()?.extras.state || history.state;
    const statusConditionData = navigationState?.["statusCondition"];

    console.log("Mode parameter:", modeParam);
    console.log("ID parameter:", idParam);
    console.log("Navigation state data:", statusConditionData);

    // Determine mode based on route parameters and URL
    if (modeParam === "edit" && idParam) {
      this.mode = "edit";
      this.statusConditionId = +idParam;
      console.log("Loading edit mode with ID:", this.statusConditionId);

      if (statusConditionData) {
        // Use data from navigation state
        this.populateForm(statusConditionData);
      } else {
        // Fallback to API call if state is lost (e.g., page refresh)
        this.loadStatusCondition(this.statusConditionId);
      }
    } else if (modeParam === "view" && idParam) {
      this.mode = "view";
      this.statusConditionId = +idParam;
      console.log("Loading view mode with ID:", this.statusConditionId);

      if (statusConditionData) {
        // Use data from navigation state
        this.populateForm(statusConditionData);
        this.disableForms();
      } else {
        // Fallback to API call if state is lost
        this.loadStatusCondition(this.statusConditionId);
        this.disableForms();
      }
    } else if (this.router.url.includes("/add")) {
      this.mode = "create";
      console.log("Create mode detected");
      this.loadDraft();
    } else {
      this.mode = "create";
      console.log("Defaulting to create mode");
      this.loadDraft();
    }

    // Set up actions
    if (this.mode !== "view") {
      this.conditionActions = [
        {
          label: "Edit",
          icon: "edit",
          onClick: (row: ConditionDisplay) => this.editCondition(row),
        },
        {
          label: "Delete",
          icon: "delete",
          color: "warn",
          onClick: (row: ConditionDisplay) =>
            this.removeConditionFromPreview(row),
        },
      ];
    }

    // Auto-save draft
    this.statusConditionForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());

    this.conditionForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createStatusConditionForm(): FormGroup {
    return this.fb.group({
      statusName: ["", [Validators.required, Validators.maxLength(100)]],
      reason: ["", [Validators.required, Validators.maxLength(500)]],
      priority: [
        0,
        [Validators.required, Validators.min(0), Validators.max(10)],
      ],
      isCarriedForward: [false],
      isUsedToProcessOtherStatuses: [false],
      hasManualMatching: [false],
      moduleTypeId: ["", Validators.required],
    });
  }

  private createConditionForm(condition?: Condition): FormGroup {
    const form = this.fb.group({
      sequenceOrder: [
        condition?.sequenceOrder || this.conditionsPreview.length,
        [Validators.required, Validators.min(0)],
      ],
      operationType: [condition?.operationType || "", Validators.required],
      conditionCategory: [
        condition?.conditionCategory || "",
        Validators.required,
      ],
      fieldA: [condition?.fieldA || "", Validators.required],
      operator: [condition?.operator || ""],
      fieldB: [condition?.fieldB || ""],
      literalValue: [condition?.literalValue || ""],
    });

    // Add validators based on operation type
    form
      .get("operationType")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((type) => {
        this.updateConditionValidators(
          form,
          type,
          form.get("conditionCategory")?.value,
        );
      });

    form
      .get("conditionCategory")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((category) => {
        this.updateConditionValidators(
          form,
          form.get("operationType")?.value,
          category,
        );
      });

    return form;
  }

  private updateConditionValidators(
    form: FormGroup,
    operationType: string,
    conditionCategory: string,
  ): void {
    const fieldBControl = form.get("fieldB");
    const literalValueControl = form.get("literalValue");
    const operatorControl = form.get("operator");

    fieldBControl?.enable({ emitEvent: false });
    literalValueControl?.enable({ emitEvent: false });
    operatorControl?.enable({ emitEvent: false });

    fieldBControl?.clearValidators();
    literalValueControl?.clearValidators();
    operatorControl?.clearValidators();

    const categoryContainsVS = conditionCategory?.includes("_VS_");

    switch (operationType) {
      case OperationType.REGEX_PATTERN_MATCH:
        operatorControl?.setValidators([Validators.required]);
        break;

      case OperationType.TEXT_CONTAINS:
      case OperationType.TEXT_PREFIX:
      case OperationType.TEXT_SUFFIX:
        operatorControl?.setValue("");
        operatorControl?.disable();
        break;

      case OperationType.TEXT_EQUALS:
        operatorControl?.setValue("==");
        operatorControl?.disable();
        break;

      case OperationType.TEXT_NOT_EQUALS:
        operatorControl?.setValue("!=");
        operatorControl?.disable();
        break;

      case OperationType.AMOUNT_DIFF:
        fieldBControl?.setValidators([Validators.required]);
        literalValueControl?.setValidators([Validators.required]);
        operatorControl?.setValidators([Validators.required]);
        break;

      case OperationType.DATE_COMPARISON:
        literalValueControl?.setValidators([]);
        operatorControl?.setValidators([Validators.required]);
        break;

      case OperationType.NUMERIC_COMPARISON:
        operatorControl?.setValidators([Validators.required]);
        if (categoryContainsVS) {
          fieldBControl?.setValidators([Validators.required]);
        } else {
          form.setValidators(
            this.atLeastOneRequiredValidator("fieldB", "literalValue"),
          );
        }
        break;
    }

    if (
      categoryContainsVS &&
      operationType !== OperationType.NUMERIC_COMPARISON
    ) {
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
        return (
          control && control.value && control.value.toString().trim() !== ""
        );
      });

      return hasValue ? null : { atLeastOneRequired: true };
    };
  }

  // Helper methods for template
  isOperatorInputField(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return operationType === OperationType.REGEX_PATTERN_MATCH;
  }

  isLiteralValueHidden(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return operationType === OperationType.REGEX_PATTERN_MATCH;
  }

  isLiteralValueDatePicker(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return operationType === OperationType.DATE_COMPARISON;
  }

  isLiteralValueNumeric(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return (
      operationType === OperationType.AMOUNT_DIFF ||
      operationType === OperationType.NUMERIC_COMPARISON
    );
  }

  private disableForms(): void {
    this.statusConditionForm.disable();
    this.conditionForm.disable();
  }

  private saveDraftIfNotView(): void {
    if (this.mode === "create") {
      this.saveDraft();
    }
  }

  addConditionToPreview(): void {
    if (this.conditionForm.valid) {
      const conditionValue = this.conditionForm.getRawValue();

      const fieldAColumn = this.columns.find(
        (c) => c.columnName === conditionValue.fieldA,
      );
      const fieldBColumn = this.columns.find(
        (c) => c.columnName === conditionValue.fieldB,
      );

      const conditionDisplay: ConditionDisplay = {
        ...conditionValue,
        fieldADisplay: fieldAColumn?.headerName || conditionValue.fieldA,
        fieldBDisplay: fieldBColumn?.headerName || conditionValue.fieldB,
        operationTypeDisplay: this.formatEnumValue(
          conditionValue.operationType,
        ),
        conditionCategoryDisplay: this.formatEnumValue(
          conditionValue.conditionCategory,
        ),
      };

      this.conditionsPreview = [...this.conditionsPreview, conditionDisplay];
      this.conditionsPreview.sort((a, b) => a.sequenceOrder - b.sequenceOrder);

      this.cdr.detectChanges();

      this.showAlert(
        "Condition " +
          (this.isEditingCondition ? "updated" : "added") +
          " successfully",
        "success",
      );
      this.resetConditionForm();
      this.saveDraftIfNotView();
    } else {
      this.conditionForm.markAllAsTouched();
      this.showAlert(
        "Please complete all required fields for condition",
        "error",
      );
    }
  }

  editCondition(row: ConditionDisplay): void {
    this.editedConditionTemp = row;
    this.conditionForm.patchValue({
      sequenceOrder: row.sequenceOrder,
      operationType: row.operationType,
      conditionCategory: row.conditionCategory,
      fieldA: row.fieldA,
      operator: row.operator,
      fieldB: row.fieldB,
      literalValue: row.literalValue,
    });
    // this.removeConditionFromPreview(row);
    this.conditionsPreview = this.conditionsPreview.filter((c) => c !== row);
    this.isEditingCondition = true;
    this.cdr.detectChanges();
  }

  private resetConditionForm(): void {
    this.conditionForm.get("operator")?.enable({ emitEvent: false });
    this.conditionForm.get("fieldB")?.enable({ emitEvent: false });
    this.conditionForm.get("literalValue")?.enable({ emitEvent: false });

    this.conditionForm.reset({
      sequenceOrder: this.conditionsPreview.length,
      operationType: "",
      conditionCategory: "",
      fieldA: "",
      operator: "",
      fieldB: "",
      literalValue: "",
    });
    this.isEditingCondition = false;
    this.editedConditionTemp = null;
  }

  removeConditionFromPreview(row: ConditionDisplay): void {
    this.conditionsPreview = this.conditionsPreview.filter((c) => c !== row);

    this.cdr.detectChanges();
    this.showAlert("Condition removed successfully", "success");
    this.saveDraftIfNotView();
  }

  private loadModuleTypes(searchTerm?: string) {
    this.loadingModuleTypes = true;

    const params = {
      page: 0,
      size: 1000,
      direction: 'asc',
      sortBy: 'moduleName',
      keyword: searchTerm ? searchTerm : ''
    };

    this.configService
      .searchAllModuleTypes(params)
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res?.data || []).filter((m: any) => m.status === true && m.processType === 'RECONCILIATION').map((m: any) => ({
            id: m.id,
            moduleName: m.moduleName,
          }));

          this.loading = false;
        },
        error: () => this.showAlert("Failed to load module types", "error"),
      });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.moduleTypes.find(m => m.id === moduleId) || null;
  }

  private loadColumns(): void {
    this.loadingColumns = true;
    this.columnsService
      .getAllColumns()
      .pipe(
        finalize(() => (this.loadingColumns = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (columns) => (this.columns = columns),
        error: () => this.showAlert("Failed to load columns", "error"),
      });
  }

  checkColumnsOnClick() {
    if (this.columns.length === 0 && !this.loadingColumns) {
      this.showAlert("No columns found", "error");
    }
  }

  getFilteredColumns(searchTerm: string = ""): Column[] {
    if (!searchTerm) return this.columns;
    const term = searchTerm.toLowerCase();
    return this.columns.filter(
      (col) =>
        col.headerName.toLowerCase().includes(term) ||
        col.columnName.toLowerCase().includes(term),
    );
  }

  private saveDraft(): void {
    const draft = {
      statusCondition: this.statusConditionForm.value,
      conditionsPreview: this.conditionsPreview,
      currentStep: this.currentStep,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

private loadDraft(): void {
  if (this.mode === 'create') {
    const draft = localStorage.getItem(this.DRAFT_KEY);
    if (draft) {
      const parsed = JSON.parse(draft);
      this.statusConditionForm.patchValue(parsed.statusCondition);
      this.conditionsPreview = parsed.conditionsPreview || [];
      this.currentStep = parsed.currentStep || 1;
      this.draftSaved = true;
      this.draftRestored = true; 
      this.showAlert('Draft restored', 'success');
    }
  }
}

clearDraft(): void {
  localStorage.removeItem(this.DRAFT_KEY);
  this.draftSaved = false;
  this.draftRestored = false; //hides the button
  this.statusConditionForm.reset();
  this.conditionsPreview = [];
  this.currentStep = 1;
  this.showAlert('Draft cleared', 'success');
}

  private loadStatusCondition(id: number): void {
    this.loading = true;
    this.reconService
      .getStatusConditionById(id)
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (config) => {
          console.log("Loaded status condition:", config);
          this.populateForm(config);
        },
        error: (err) => {
          console.error("Error loading status condition:", err);
          this.showAlert("Failed to load status condition", "error");
        },
      });
  }

  private populateForm(config: StatusCondition): void {
    this.conditionsPreview = [];

    this.statusConditionForm.patchValue({
      statusName: config.statusName,
      reason: config.reason,
      priority: config.priority,
      isCarriedForward: config.isCarriedForward,
      hasManualMatching: config.hasManualMatching || false,
      isUsedToProcessOtherStatuses:
        config.isUsedToProcessOtherStatuses || false,
      moduleTypeId: config.moduleTypeId,
    });

    if (config.conditions && config.conditions.length > 0) {
      config.conditions.forEach((condition: Condition) => {
        const fieldA = this.columns.find(
          (c) => c.columnName === condition.fieldA,
        );
        const fieldB = this.columns.find(
          (c) => c.columnName === condition.fieldB,
        );
        this.conditionsPreview.push({
          ...condition,
          fieldADisplay: fieldA?.headerName || condition.fieldA,
          fieldBDisplay: fieldB?.headerName || condition.fieldB,
          operationTypeDisplay: this.formatEnumValue(condition.operationType),
          conditionCategoryDisplay: this.formatEnumValue(
            condition.conditionCategory,
          ),
        });
      });
    }

    this.conditionForm.patchValue({
      sequenceOrder: this.conditionsPreview.length,
    });

    this.cdr.detectChanges();
  }

  // changeStep(dir: number): void {
  //   const next = this.currentStep + dir;
  //   if (next >= 1 && next <= 2) {
  //     if (next === 2 && !this.statusConditionForm.valid) {
  //       this.statusConditionForm.markAllAsTouched();
  //       this.showAlert('Please complete all required fields in Step 1', 'error');
  //       return;
  //     }
  //     this.currentStep = next;
  //     window.scrollTo(0, 0);
  //   }
  // }

  changeStep(dir: number): void {
    const next = this.currentStep + dir;

    // Prevent going forward if already at last step
    if (next > 2) return;
    // Prevent going back if already at first step
    if (next < 1) return;

    // ────────────────────────────────────────────────
    // Only validate when moving forward AND not in view mode
    // ────────────────────────────────────────────────
    if (next === 2 && this.mode !== "view") {
      if (!this.statusConditionForm.valid) {
        this.statusConditionForm.markAllAsTouched();
        this.showAlert(
          "Please complete all required fields in Step 1",
          "error",
        );
        return;
      }
    }

    this.currentStep = next;
    window.scrollTo(0, 0);
  }

  onSubmit(): void {
    if (!this.statusConditionForm.valid) {
      this.statusConditionForm.markAllAsTouched();
      this.showAlert("Please complete Step 1 fields", "error");
      this.currentStep = 1;
      return;
    }

    if (this.conditionsPreview.length === 0) {
      this.showAlert("Please add at least one condition", "error");
      return;
    }

    this.loading = true;

    const cleanedConditions: Condition[] = this.conditionsPreview.map(
      (cond) => ({
        sequenceOrder: cond.sequenceOrder,
        operationType: cond.operationType,
        conditionCategory: cond.conditionCategory,
        fieldA: cond.fieldA,
        operator: cond.operator || "",
        fieldB: cond.fieldB || "",
        literalValue: cond.literalValue || "",
      }),
    );

    const payload: StatusCondition = {
      ...this.statusConditionForm.value,
      conditions: cleanedConditions,
    };

    const call =
      this.mode === "edit"
        ? this.reconService.updateStatusCondition(
            this.statusConditionId,
            payload,
          )
        : this.reconService.createStatusCondition(payload);

    call
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: () => {
          this.showAlert(
            `Status Condition ${this.mode === "edit" ? "updated" : "created"} successfully!`,
            "success",
          );
          this.clearDraft();
          // Navigate back to parent
          this.router
            .navigate(
              ["/admin/configurations/recon-status/recon-configurations"],
              { relativeTo: this.route },
            )
            .then((success) =>
              console.log("Back navigation successful:", success),
            )
            .catch((error) => console.error("Back navigation failed:", error));
        },
        error: (err: any) => {
          const msg = err.error?.message || "Failed to save status condition";
          this.showAlert(msg, "error");
        },
      });
  }

  onCancel(): void {
    const dirty =
      this.statusConditionForm.dirty ||
      this.conditionForm.dirty ||
      this.conditionsPreview.length > 0;

    if (dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message:
            "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed: boolean) => {
        if (confirmed) {
          // Use your original navigation trick to reload the page
          this.router
            .navigateByUrl("/admin/configurations", {
              skipLocationChange: true,
            })
            .then(() => {
              this.router.navigate([
                "/admin/configurations/recon-status/recon-configurations",
              ]);
            });
        }
      });
    } else {
      // If not dirty, just navigate
      this.router
        .navigateByUrl("/admin/configurations", { skipLocationChange: true })
        .then(() => {
          this.router.navigate([
            "/admin/configurations/recon-status/recon-configurations",
          ]);
        });
    }
  }

  formatEnumValue(value: string): string {
    return value.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }

  showAlert(message: string, type: "success" | "error"): void {
    this.alertMessage = message;
    this.alertType = type;
    setTimeout(() => (this.alertMessage = ""), 5000);
  }

  trackByIndex(i: number): number {
    return i;
  }
}
