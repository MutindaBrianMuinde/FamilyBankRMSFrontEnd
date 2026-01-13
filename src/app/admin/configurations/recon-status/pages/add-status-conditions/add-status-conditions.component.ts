import { Component, OnInit, OnDestroy } from "@angular/core";
import {
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
} from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, finalize, debounceTime } from "rxjs/operators";
import { NotificationService } from "src/app/data/services/notification.service";
import { MatSnackBar } from "@angular/material/snack-bar";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { ReconService } from "../../recon.service";
import { MatchingRuleConfigsService } from "../../../matching-rules-configs/services/matching-rules-configs.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";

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

interface DraftData {
  formData: any;
  preview: ConditionDisplay[];
  currentStep: number;
  timestamp: string;
}

@Component({
  standalone: false,
  selector: "app-add-status-conditions",
  templateUrl: "./add-status-conditions.component.html",
  styleUrls: ["./add-status-conditions.component.scss"],
})
export class AddStatusConditionsComponent implements OnInit, OnDestroy {
  statusConditionForm: FormGroup;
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
  showPreview = false;

  fieldASearch: string = "";
  fieldBSearch: string = "";

  // Step navigation
  currentStep: number = 1;
  mode: "create" | "edit" | "view" = "create";
  data: any = null;
  statusData?: StatusConditionData;

  private destroy$ = new Subject<void>();
  private DRAFT_KEY = "status_condition_draft";

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService,
    private configService: ConfigshandlerService,
    private columnsService: MatchingRuleConfigsService,
    private reconService: ReconService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {
    this.statusConditionForm = this.createForm();
    this.conditionForm = this.createConditionForm();
  }

  // ngOnInit(): void {
  //   this.loadModuleTypes();
  //   this.loadColumns();
  //   this.loadDraft();

  //   // Check for edit mode
  //   const idParam = this.route.snapshot.paramMap.get('id');
  //   if (idParam) {
  //     this.mode = 'edit';
  //     this.data = { mode: 'edit' };
  //     // this.loadStatusCondition(+idParam);
  //   }

  //   // Auto-save draft
  //   this.statusConditionForm.valueChanges.pipe(
  //     debounceTime(1000),
  //     takeUntil(this.destroy$)
  //   ).subscribe(() => {
  //     this.saveDraft();
  //   });

  //   this.conditionForm.valueChanges.pipe(
  //     debounceTime(1000),
  //     takeUntil(this.destroy$)
  //   ).subscribe(() => {
  //     if (this.conditionForm.dirty) {
  //       this.saveDraft();
  //     }
  //   });
  // }

 async ngOnInit(): Promise<void> {
    this.loadModuleTypes();
    await this.loadColumns();
    this.loadDraft();

    // Handle navigation state (view/edit/add)
    const navState = history.state;
    console.log("Navigation state:", navState);

    if (navState && navState.data) {
      const funcType = navState.function_type;
      const data = navState.data;

      this.mode =
        funcType === "VIEW" ? "view" : funcType === "EDIT" ? "edit" : "create";
      this.statusData = data;

      // populate form with passed data
      this.populateForm(this.statusData);

      // disable form if view mode
      if (this.mode === "view") {
        this.statusConditionForm.disable();
        this.conditionForm.disable();
      }
    } else {
      this.mode = "create";
    }

    // Auto-save draft (optional)
    this.statusConditionForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraft());

    this.conditionForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => {
        if (this.conditionForm.dirty) this.saveDraft();
      });
  }

  private loadStatusConditionById(id: number): void {
    this.loading = true;
    this.reconService
      .getStatusConditionsByModuleType(id)
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: (res: any) => {
          this.statusData = res.result || res;
          this.populateForm(this.statusData);
          if (this.mode === "view") {
            this.statusConditionForm.disable();
            this.conditionForm.disable();
          }
        },
        error: (err) => {
          console.error("Failed to load status condition", err);
          this.snackBar.open("Failed to load status condition", "Close", {
            duration: 3000,
          });
        },
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      statusName: ["", [Validators.required, Validators.maxLength(100)]],
      reason: ["", [Validators.required, Validators.maxLength(500)]],
      priority: [
        0,
        [Validators.required, Validators.min(0), Validators.max(10)],
      ],
      isCarriedForward: [false, Validators.required],
      hasManualMatching: [false, Validators.required],
      moduleTypeId: [null, [Validators.required]],
    });
  }

  // private createConditionForm(condition?: Condition): FormGroup {
  //   const form = this.fb.group({
  //     id: [condition?.id || 0],
  //     sequenceOrder: [condition?.sequenceOrder || 0, [Validators.required, Validators.min(0)]],
  //     operationType: [condition?.operationType || '', Validators.required],
  //     conditionCategory: [condition?.conditionCategory || '', Validators.required],
  //     fieldA: [condition?.fieldA || '', Validators.required],
  //     operator: [condition?.operator || ''],
  //     fieldB: [condition?.fieldB || ''],
  //     literalValue: [condition?.literalValue || '']
  //   });

  //   form.get('operationType')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(type => {
  //     this.updateConditionValidators(form, type, form.get('conditionCategory')?.value);
  //   });

  //   form.get('conditionCategory')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(category => {
  //     this.updateConditionValidators(form, form.get('operationType')?.value, category);
  //   });

  //   return form;
  // }

  // Helper method to check if operator should be an input field
  isOperatorInputField(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return operationType === "REGEX_PATTERN_MATCH";
  }

  // Helper method to check if literal value should be a date picker// Add this helper method to check if literal value should be hidden
  isLiteralValueHidden(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return operationType === "REGEX_PATTERN_MATCH";
  }

  // Add this helper method to check if literal value should accept only numbers
  isLiteralValueNumeric(): boolean {
    const operationType = this.conditionForm.get("operationType")?.value;
    return (
      operationType === "AMOUNT_DIFF" || operationType === "NUMERIC_COMPARISON"
    );
  }

  // Update the createConditionForm method to set proper validators
  private createConditionForm(condition?: Condition): FormGroup {
    const form = this.fb.group({
      id: [condition?.id || 0],
      sequenceOrder: [
        condition?.sequenceOrder || 0,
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

    form
      .get("operationType")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((type) => {
        this.updateConditionValidators(
          form,
          type,
          form.get("conditionCategory")?.value
        );
      });

    form
      .get("conditionCategory")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((category) => {
        this.updateConditionValidators(
          form,
          form.get("operationType")?.value,
          category
        );
      });

    return form;
  }

  // Add method to format date to yyyy-MM-dd
  private formatDateToISO(date: Date | string): string {
    if (!date) return "";
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  // Update the addConditionToPreview method to format date values
  addConditionToPreview(): void {
    if (this.conditionForm.valid) {
      const conditionValue = this.conditionForm.value;
      conditionValue.sequenceOrder = this.conditionsPreview.length;

      // Format date if operation type is DATE_COMPARISON
      if (
        conditionValue.operationType === "DATE_COMPARISON" &&
        conditionValue.literalValue
      ) {
        conditionValue.literalValue = this.formatDateToISO(
          conditionValue.literalValue
        );
      }

      const fieldAColumn = this.columns.find(
        (c) => c.columnName === conditionValue.fieldA
      );
      const fieldBColumn = this.columns.find(
        (c) => c.columnName === conditionValue.fieldB
      );

      const conditionDisplay: ConditionDisplay = {
        ...conditionValue,
        fieldADisplay: fieldAColumn?.headerName || conditionValue.fieldA,
        fieldBDisplay: fieldBColumn?.headerName || conditionValue.fieldB,
      };

      this.conditionsPreview.push(conditionDisplay);
      this.snackBar.open("Condition added to preview", "Close", {
        duration: 2000,
      });

      this.resetConditionForm();
      this.fieldASearch = "";
      this.fieldBSearch = "";
      this.saveDraft();
      this.showPreview = true;
    } else {
      this.conditionForm.markAllAsTouched();
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
    }
  }

  private updateConditionValidators(
    form: FormGroup,
    operationType: string,
    conditionCategory: string
  ): void {
    const fieldBControl = form.get("fieldB");
    const literalValueControl = form.get("literalValue");
    const operatorControl = form.get("operator");

    fieldBControl?.clearValidators();
    literalValueControl?.clearValidators();
    operatorControl?.clearValidators();

    fieldBControl?.enable();
    literalValueControl?.enable();
    operatorControl?.enable();

    const categoryContainsVS = conditionCategory?.includes("VS");

    switch (operationType) {
      case "AMOUNT_DIFF":
        fieldBControl?.setValidators([Validators.required]);
        literalValueControl?.setValidators([Validators.required]);
        operatorControl?.setValidators([Validators.required]);
        break;

      case "TEXT_PREFIX":
      case "TEXT_SUFFIX":
      case "TEXT_CONTAINS":
        operatorControl?.disable();
        operatorControl?.setValue("", { emitEvent: false });
        break;

      case "TEXT_EQUALS":
        operatorControl?.disable();
        operatorControl?.setValue("==", { emitEvent: false });
        operatorControl?.setValidators([Validators.required]);
        break;

      case "TEXT_NOT_EQUALS":
        operatorControl?.disable();
        operatorControl?.setValue("!=", { emitEvent: false });
        operatorControl?.setValidators([Validators.required]);
        break;

      case "NUMERIC_COMPARISON":
        operatorControl?.setValidators([Validators.required]);
        if (categoryContainsVS) {
          fieldBControl?.setValidators([Validators.required]);
        } else {
          form.setValidators(
            this.atLeastOneRequiredValidator("fieldB", "literalValue")
          );
        }
        break;

      case "REGEX_PATTERN_MATCH":
        // For regex, operator is required and will be an input field
        operatorControl?.setValidators([Validators.required]);
        break;

      case "DATE_COMPARISON":
        operatorControl?.setValidators([Validators.required]);
        break;

      default:
        operatorControl?.setValidators([Validators.required]);
        break;
    }

    if (categoryContainsVS && operationType !== "NUMERIC_COMPARISON") {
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

  goToStep(step: number): void {
    if (step === 2 && !this.statusConditionForm.valid) {
      this.statusConditionForm.markAllAsTouched();
      this.snackBar.open(
        "Please complete all required fields in Step 1",
        "Close",
        { duration: 2000 }
      );
      return;
    }
    this.currentStep = step;
    this.saveDraft();
    window.scrollTo(0, 0);
  }

  // addConditionToPreview(): void {
  //   if (this.conditionForm.valid) {
  //     const conditionValue = this.conditionForm.value;
  //     conditionValue.sequenceOrder = this.conditionsPreview.length;

  //     const fieldAColumn = this.columns.find(c => c.columnName === conditionValue.fieldA);
  //     const fieldBColumn = this.columns.find(c => c.columnName === conditionValue.fieldB);

  //     const conditionDisplay: ConditionDisplay = {
  //       ...conditionValue,
  //       fieldADisplay: fieldAColumn?.headerName || conditionValue.fieldA,
  //       fieldBDisplay: fieldBColumn?.headerName || conditionValue.fieldB
  //     };

  //     this.conditionsPreview.push(conditionDisplay);
  //     this.snackBar.open('Condition added to preview', 'Close', { duration: 2000 });

  //     this.resetConditionForm();
  //     this.fieldASearch = '';
  //     this.fieldBSearch = '';
  //     this.saveDraft();
  //     this.showPreview = true;
  //   } else {
  //     this.conditionForm.markAllAsTouched();
  //     this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
  //   }
  // }

  private resetConditionForm(): void {
    this.conditionForm.reset({
      id: 0,
      sequenceOrder: this.conditionsPreview.length,
      operationType: "",
      conditionCategory: "",
      fieldA: "",
      operator: "",
      fieldB: "",
      literalValue: "",
    });
  }

  removeFromPreview(index: number): void {
    this.conditionsPreview.splice(index, 1);
    this.conditionsPreview.forEach((cond, idx) => {
      cond.sequenceOrder = idx;
    });
    this.conditionForm.patchValue({
      sequenceOrder: this.conditionsPreview.length,
    });
    this.snackBar.open("Condition removed from preview", "Close", {
      duration: 2000,
    });
    this.saveDraft();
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

  // private loadColumns(): void {
  //   this.loadingColumns = true;
  //   this.columnsService
  //     .getAllColumns()
  //     .pipe(
  //       finalize(() => (this.loadingColumns = false)),
  //       takeUntil(this.destroy$)
  //     )
  //     .subscribe({
  //       next: (response) => {
  //         const data = response.result?.data || response.content || [];
  //         this.columns = Array.isArray(data)
  //           ? data.map((item: any) => ({
  //               id: item.id,
  //               columnName: item.columnName,
  //               headerName: item.headerName,
  //               dataType: item.dataType,
  //               status: item.status,
  //             }))
  //           : [];
  //       },
  //       error: (error) => {
  //         console.error("Error loading columns:", error);
  //         this.snackBar.open("Failed to load columns", "Close", {
  //           duration: 2000,
  //         });
  //       },
  //     });
  // }

  private loadColumns(): Promise<void> {
  this.loadingColumns = true;
  return new Promise((resolve) => {
    this.columnsService.getAllColumns()
      .pipe(finalize(() => (this.loadingColumns = false)))
      .subscribe({
        next: (response) => {
          const data = response.result?.data || response.content || [];
          this.columns = Array.isArray(data)
            ? data.map((item: any) => ({
                id: item.id,
                columnName: item.columnName,
                headerName: item.headerName,
                dataType: item.dataType,
                status: item.status,
              }))
            : [];
          resolve();
        },
        error: (error) => {
          console.error("Error loading columns:", error);
          this.snackBar.open("Failed to load columns", "Close", { duration: 2000 });
          resolve();
        },
      });
  });
}

  getFilteredColumns(searchTerm: string): Column[] {
    if (!searchTerm) return this.columns;
    const term = searchTerm.toLowerCase();
    return this.columns.filter(
      (col) =>
        col.headerName.toLowerCase().includes(term) ||
        col.columnName.toLowerCase().includes(term)
    );
  }

  private saveDraft(): void {
    const draft: DraftData = {
      formData: this.statusConditionForm.value,
      preview: this.conditionsPreview,
      currentStep: this.currentStep,
      timestamp: new Date().toISOString(),
    };
    sessionStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

  private loadDraft(): void {
    const draft = sessionStorage.getItem(this.DRAFT_KEY);
    if (draft && this.mode !== "edit") {
      try {
        const parsed: DraftData = JSON.parse(draft);

        const draftDate = new Date(parsed.timestamp);
        const now = new Date();
        const hoursDiff =
          (now.getTime() - draftDate.getTime()) / (1000 * 60 * 60);

        if (hoursDiff <= 24) {
          this.statusConditionForm.patchValue(parsed.formData);
          this.conditionsPreview = parsed.preview || [];
          this.currentStep = parsed.currentStep || 1;

          this.conditionForm.patchValue({
            sequenceOrder: this.conditionsPreview.length,
          });

          this.draftSaved = true;
          this.snackBar.open("Draft restored from session storage", "Close", {
            duration: 2000,
          });
        } else {
          this.clearDraft();
        }
      } catch (error) {
        console.error("Error loading draft:", error);
        this.clearDraft();
      }
    }
  }

  private clearDraft(): void {
    sessionStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
  }

  private populateForm(statusCondition: any): void {
    this.clearDraft();

    this.statusConditionForm.patchValue({
      statusName: statusCondition.statusName,
      reason: statusCondition.reason,
      priority: statusCondition.priority,
      isCarriedForward: statusCondition.isCarriedForward,
      hasManualMatching: statusCondition.hasManualMatching,
      moduleTypeId: Number(statusCondition.moduleTypeId),
    });

    if (statusCondition.conditions && statusCondition.conditions.length > 0) {
      statusCondition.conditions.forEach((condition: Condition) => {
        const fieldAColumn = this.columns.find(
          (c) => c.columnName === condition.fieldA
        );
        const fieldBColumn = this.columns.find(
          (c) => c.columnName === condition.fieldB
        );

        this.conditionsPreview.push({
          ...condition,
          fieldADisplay: fieldAColumn?.headerName || condition.fieldA,
          fieldBDisplay: fieldBColumn?.headerName || condition.fieldB,
        });
      });

      this.conditionForm.patchValue({
        sequenceOrder: this.conditionsPreview.length,
      });
    }
  }

  onSubmit(): void {
    if (this.mode === "view") return;

    if (!this.statusConditionForm.valid) {
      this.statusConditionForm.markAllAsTouched();
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
      this.goToStep(1);
      return;
    }

    if (this.conditionsPreview.length === 0) {
      this.snackBar.open("Please add at least one condition", "Close", {
        duration: 2000,
      });
      return;
    }

    this.loading = true;

    const cleanedConditions: Condition[] = this.conditionsPreview.map(
      (cond) => {
        let operator = cond.operator || "";
        if (
          ["TEXT_PREFIX", "TEXT_SUFFIX", "TEXT_CONTAINS"].includes(
            cond.operationType
          )
        ) {
          operator = "";
        }

        return {
          id: cond.id || 0,
          sequenceOrder: cond.sequenceOrder,
          operationType: cond.operationType,
          conditionCategory: cond.conditionCategory,
          fieldA: cond.fieldA,
          operator: operator,
          fieldB: cond.fieldB || "",
          literalValue: cond.literalValue || "",
        };
      }
    );

    const statusConditionData: StatusConditionData = {
      ...this.statusConditionForm.value,
      moduleTypeId: Number(this.statusConditionForm.value.moduleTypeId),
      conditions: cleanedConditions,
    };

    if (this.mode === "edit" && this.data?.statusCondition?.id) {
      statusConditionData.id = this.data.statusCondition.id;
    }

    console.log(
      "Submitting payload:",
      JSON.stringify(statusConditionData, null, 2)
    );

    const statusConditionId = this.statusData?.id;

    const apiCall =
  this.mode === "edit" && statusConditionId
    ? this.reconService.updateStatusCondition(statusConditionId, statusConditionData)
    : this.reconService.createStatusCondition(statusConditionData);

if (this.mode === "edit" && statusConditionId) {
  statusConditionData.id = statusConditionId;
}

    // const apiCall =
    //   this.mode === "edit"
    //     ? this.reconService.updateStatusCondition(
    //         this.data.statusCondition.id,
    //         statusConditionData
    //       )
    //     : this.reconService.createStatusCondition(statusConditionData);

    apiCall
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: () => {
          const successMessage =
            this.mode === "edit"
              ? "Status Condition updated successfully!"
              : "Status Condition created successfully!";
          this.snackBar.open(successMessage, "Close", { duration: 2000 });
          this.clearDraft();
          this.router.navigate(["/admin/configurations/recon-status/view"]);
        },
        error: (error: any) => {
          console.error("Failed to save Status Condition:", error);

          if (error.error) {
            console.error("Error details:", error.error);
          }

          let errorMessage = "Failed to save Status Condition";
          if (error.error?.message) {
            errorMessage = error.error.message;
          } else if (error.message) {
            errorMessage = error.message;
          } else if (error.status === 400) {
            errorMessage = "Bad Request: Please check your input data";
          }

          this.snackBar.open(errorMessage, "Close", { duration: 5000 });
        },
      });
  }

  onCancel(): void {
    if (this.statusConditionForm.dirty || this.statusConditionForm.dirty) {
      console.log("Form is dirty, showing confirmation dialog.");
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

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate(["/admin/configurations/recon-status/view"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/recon-status/view"]);
    }
  }

  formatEnumValue(value: string): string {
    return value.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }

  trackByIndex(index: number): number {
    return index;
  }
}
