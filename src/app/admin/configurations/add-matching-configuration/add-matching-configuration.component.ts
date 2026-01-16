import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { HttpErrorResponse } from "@angular/common/http";
import { takeUntil, finalize, debounceTime } from "rxjs/operators";
import { MatDialog } from "@angular/material/dialog";
import {
  MatchingConfigurationsService,
  MatchingConfig,
  Rule,
  PairIdentifier,
} from "../matching-configurations.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { DeleteConfirmationDialogComponent } from "src/app/shared/components/delete-confirmation-dialog/delete-confirmation-dialog.component";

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

interface RuleDisplay extends Rule {
  sourceColumnDisplay?: string;
  destinationColumnDisplay?: string;
  operatorDisplay?: string;
}

interface PairIdentifierDisplay extends PairIdentifier {
  sourceColumnDisplay?: string;
  destinationColumnDisplay?: string;
  operatorDisplay?: string;
}

interface DuplicateKeysDisplay {
  sourceColumns: string[];
  destinationColumns: string[];
  sourceColumnsDisplay?: string;
  destinationColumnsDisplay?: string;
}

@Component({
  selector: "app-add-matching-configuration",
  templateUrl: "./add-matching-configuration.component.html",
  standalone: false,
})
export class AddMatchingConfigurationComponent implements OnInit, OnDestroy {
  step1Form: FormGroup;
  ruleForm: FormGroup;
  pairIdentifierForm: FormGroup;
  duplicateForm: FormGroup;
  operators: string[] = [
    "Equals",
    "Not Equals",
    "Contains",
    "Not Contains",
    "Empty",
    "Not Empty",
    "Matches Regex",
    "Not Matches Regex",
  ];
  private operatorMap: { [key: string]: string } = {
    Equals: "EQUALS",
    "Not Equals": "NOT_EQUALS",
    Contains: "CONTAINS",
    "Not Contains": "NOT_CONTAINS",
    Empty: "EMPTY",
    "Not Empty": "NOT_EMPTY",
    "Matches Regex": "MATCH_REGEX",
    "Not Matches Regex": "NOT_MATCH_REGEX",
  };
  private reverseOperatorMap: { [key: string]: string } = {
    EQUALS: "Equals",
    NOT_EQUALS: "Not Equals",
    CONTAINS: "Contains",
    NOT_CONTAINS: "Not Contains",
    EMPTY: "Empty",
    NOT_EMPTY: "Not Empty",
    MATCH_REGEX: "Matches Regex",
    NOT_MATCH_REGEX: "Not Matches Regex",
  };
  moduleTypes: ModuleType[] = [];
  columns: Column[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loading = false;
  rulesPreview: RuleDisplay[] = [];
  pairIdentifiersPreview: PairIdentifierDisplay[] = [];
  duplicateKeysPreview: DuplicateKeysDisplay | null = null;
  draftSaved = false;
  currentStep = 1;
  mode: "create" | "edit" | "view" = "create";
  private matchingConfigId: number | null = null;
  private destroy$ = new Subject<void>();
  private DRAFT_KEY = "matching_config_draft";
  alertMessage: string = "";
  alertType: "success" | "error" = "success";
  isEditingRule = false;
  isEditingPair = false;
  isEditingDuplicate = false;

  ruleColumns = [
    { label: "Rule Name", field: "matchingRuleName" },
    {
      label: "Source Column",
      field: "sourceColumnDisplay",
      formatter: (row: RuleDisplay) =>
        row.sourceColumnDisplay || row.sourceColumn,
    },
    {
      label: "Destination Column",
      field: "destinationColumnDisplay",
      formatter: (row: RuleDisplay) =>
        row.destinationColumnDisplay || row.destinationColumn,
    },
    {
      label: "Operator",
      field: "operatorDisplay",
      formatter: (row: RuleDisplay) => row.operatorDisplay || row.operator,
    },
    {
      label: "Value",
      field: "value",
      formatter: (row: RuleDisplay) => row.value || "-",
    },
    { label: "Group", field: "group" },
    { label: "Tolerance", field: "tolerance" },
    { label: "Priority", field: "priority" },
  ];

  pairColumns = [
    {
      label: "Source Column",
      field: "sourceColumnDisplay",
      formatter: (row: PairIdentifierDisplay) =>
        row.sourceColumnDisplay || row.sourceColumn,
    },
    {
      label: "Destination Column",
      field: "destinationColumnDisplay",
      formatter: (row: PairIdentifierDisplay) =>
        row.destinationColumnDisplay || row.destinationColumn,
    },
    {
      label: "Operator",
      field: "operatorDisplay",
      formatter: (row: PairIdentifierDisplay) =>
        row.operatorDisplay || row.operator,
    },
    {
      label: "Value",
      field: "value",
      formatter: (row: PairIdentifierDisplay) => row.value || "-",
    },
    { label: "Group", field: "group" },
  ];

  duplicateColumns = [
    {
      label: "Source Columns",
      field: "sourceColumnsDisplay",
      formatter: (row: DuplicateKeysDisplay) => row.sourceColumnsDisplay || row.sourceColumns.join(', '),
    },
    {
      label: "Destination Columns",
      field: "destinationColumnsDisplay",
      formatter: (row: DuplicateKeysDisplay) => row.destinationColumnsDisplay || row.destinationColumns.join(', '),
    },
  ];

  ruleActions: any[] = [];
  pairActions: any[] = [];
  duplicateActions: any[] = [];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private matchingService: MatchingConfigurationsService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
  ) {
    this.step1Form = this.createStep1Form();
    this.ruleForm = this.createRuleForm();
    this.pairIdentifierForm = this.createPairIdentifierForm();
    this.duplicateForm = this.createDuplicateForm();
  }

  ngOnInit(): void {
    this.loadModuleTypes();
    this.loadColumns();
    this.loadDraft();
    const modeParam = this.route.snapshot.paramMap.get("mode");
    const idParam = this.route.snapshot.paramMap.get("id");
    if (modeParam === "edit" && idParam) {
      this.mode = "edit";
      this.matchingConfigId = +idParam;
      this.loadMatchingConfig(this.matchingConfigId);
    } else if (modeParam === "view" && idParam) {
      this.mode = "view";
      this.matchingConfigId = +idParam;
      this.loadMatchingConfig(this.matchingConfigId);
      this.disableForms();
    }

    // Set actions as stable properties based on mode
    if (this.mode !== "view") {
      this.ruleActions = [
        {
          label: "Edit",
          icon: "edit",
          onClick: (row: RuleDisplay) => this.editRule(row),
        },
        {
          label: "Delete",
          icon: "delete",
          color: "warn",
          onClick: (row: RuleDisplay) => this.confirmDeleteRule(row),
        },
      ];

      this.pairActions = [
        {
          label: "Edit",
          icon: "edit",
          onClick: (row: PairIdentifierDisplay) => this.editPairIdentifier(row),
        },
        {
          label: "Delete",
          icon: "delete",
          color: "warn",
          onClick: (row: PairIdentifierDisplay) => this.confirmDeletePair(row),
        },
      ];

      this.duplicateActions = [
        {
          label: "Edit",
          icon: "edit",
          onClick: (row: DuplicateKeysDisplay) => this.editDuplicate(row),
        },
        {
          label: "Delete",
          icon: "delete",
          color: "warn",
          onClick: (row: DuplicateKeysDisplay) => this.confirmDeleteDuplicate(row),
        },
      ];
    }

    this.step1Form.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());
    this.ruleForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());
    this.pairIdentifierForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());
    this.duplicateForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createStep1Form(): FormGroup {
    return this.fb.group({
      matchingConfigName: [
        "",
        [Validators.required, Validators.maxLength(100)],
      ],
      moduleTypeId: ["", Validators.required],
    });
  }

  private createRuleForm(rule?: Rule): FormGroup {
    const defaultOperatorDisplay = this.operators[0];
    return this.fb.group({
      matchingRuleName: [rule?.matchingRuleName || "", Validators.required],
      sourceColumn: [rule?.sourceColumn || "", Validators.required],
      destinationColumn: [rule?.destinationColumn || "", Validators.required],
      operator: [
        rule
          ? this.reverseOperatorMap[rule.operator] || defaultOperatorDisplay
          : defaultOperatorDisplay,
        Validators.required,
      ],
      value: [rule?.value || ""],
      group: [rule?.group || 0, [Validators.required, Validators.min(0)]],
      tolerance: [
        rule?.tolerance || 0,
        [Validators.required, Validators.min(0)],
      ],
      priority: [rule?.priority || 0, [Validators.required, Validators.min(0)]],
    });
  }

  private createPairIdentifierForm(pair?: PairIdentifier): FormGroup {
    const defaultOperatorDisplay = this.operators[0];
    return this.fb.group({
      sourceColumn: [pair?.sourceColumn || "", Validators.required],
      destinationColumn: [pair?.destinationColumn || "", Validators.required],
      operator: [
        pair
          ? this.reverseOperatorMap[pair.operator] || defaultOperatorDisplay
          : defaultOperatorDisplay,
        Validators.required,
      ],
      value: [pair?.value || ""],
      group: [pair?.group || 0, [Validators.required, Validators.min(0)]],
    });
  }

  private createDuplicateForm(duplicate?: DuplicateKeysDisplay): FormGroup {
    return this.fb.group({
      sourceColumns: [duplicate?.sourceColumns || [], Validators.minLength(1)],
      destinationColumns: [duplicate?.destinationColumns || [], Validators.minLength(1)],
    });
  }

  private disableForms(): void {
    this.step1Form.disable();
    this.ruleForm.disable();
    this.pairIdentifierForm.disable();
    this.duplicateForm.disable();
  }

  private saveDraftIfNotView(): void {
    if (this.mode !== "view") {
      this.saveDraft();
    }
  }

  addRuleToPreview(): void {
    if (this.ruleForm.valid) {
      const ruleValue = this.ruleForm.value;
      const sourceCol = this.columns.find(
        (c) => c.columnName === ruleValue.sourceColumn,
      );
      const destCol = this.columns.find(
        (c) => c.columnName === ruleValue.destinationColumn,
      );
      const backendOperator = this.operatorMap[ruleValue.operator];
      const ruleDisplay: RuleDisplay = {
        matchingRuleName: ruleValue.matchingRuleName,
        sourceColumn: ruleValue.sourceColumn,
        destinationColumn: ruleValue.destinationColumn,
        operator: backendOperator,
        value: ruleValue.value,
        group: ruleValue.group,
        tolerance: ruleValue.tolerance,
        priority: ruleValue.priority,
        sourceColumnDisplay: sourceCol?.headerName || ruleValue.sourceColumn,
        destinationColumnDisplay:
          destCol?.headerName || ruleValue.destinationColumn,
        operatorDisplay: ruleValue.operator,
      };

      if (this.isEditingRule) {
        this.rulesPreview = this.rulesPreview.filter(
          (r) => r !== this.editedRuleTemp,
        );
      }

      this.rulesPreview = [...this.rulesPreview, ruleDisplay];
      this.cdr.detectChanges();

      this.showAlert(
        "Rule " + (this.isEditingRule ? "updated" : "added") + " successfully",
        "success",
      );
      this.resetRuleForm();
      this.saveDraft();
    } else {
      this.ruleForm.markAllAsTouched();
      this.showAlert("Please complete all required fields for rule", "error");
    }
  }

  private editedRuleTemp: any = null;

  editRule(row: RuleDisplay): void {
    this.editedRuleTemp = row;
    this.ruleForm.patchValue({
      matchingRuleName: row.matchingRuleName,
      sourceColumn: row.sourceColumn,
      destinationColumn: row.destinationColumn,
      operator: row.operatorDisplay,
      value: row.value,
      group: row.group,
      tolerance: row.tolerance,
      priority: row.priority,
    });
    this.removeRuleFromPreview(row);
    this.isEditingRule = true;
    this.cdr.detectChanges();
  }

  private resetRuleForm(): void {
    this.ruleForm.reset({
      matchingRuleName: "",
      sourceColumn: "",
      destinationColumn: "",
      operator: this.operators[0],
      value: "",
      group: 0,
      tolerance: 0,
      priority: 0,
    });
    this.isEditingRule = false;
    this.editedRuleTemp = null;
  }

  removeRuleFromPreview(row: RuleDisplay): void {
    this.rulesPreview = this.rulesPreview.filter((r) => r !== row);
    this.cdr.detectChanges();
    this.showAlert("Rule removed successfully", "success");
    this.saveDraft();
  }

  addPairIdentifierToPreview(): void {
    if (this.pairIdentifierForm.valid) {
      const pairValue = this.pairIdentifierForm.value;
      const sourceCol = this.columns.find(
        (c) => c.columnName === pairValue.sourceColumn,
      );
      const destCol = this.columns.find(
        (c) => c.columnName === pairValue.destinationColumn,
      );
      const backendOperator = this.operatorMap[pairValue.operator];
      const pairDisplay: PairIdentifierDisplay = {
        sourceColumn: pairValue.sourceColumn,
        destinationColumn: pairValue.destinationColumn,
        operator: backendOperator,
        value: pairValue.value,
        group: pairValue.group,
        sourceColumnDisplay: sourceCol?.headerName || pairValue.sourceColumn,
        destinationColumnDisplay:
          destCol?.headerName || pairValue.destinationColumn,
        operatorDisplay: pairValue.operator,
      };

      if (this.isEditingPair) {
        this.pairIdentifiersPreview = this.pairIdentifiersPreview.filter(
          (p) => p !== this.editedPairTemp,
        );
      }

      this.pairIdentifiersPreview = [
        ...this.pairIdentifiersPreview,
        pairDisplay,
      ];
      this.cdr.detectChanges();

      this.showAlert(
        "Pair Identifier " +
          (this.isEditingPair ? "updated" : "added") +
          " successfully",
        "success",
      );
      this.resetPairForm();
      this.saveDraft();
    } else {
      this.pairIdentifierForm.markAllAsTouched();
      this.showAlert(
        "Please complete all required fields for pair identifier",
        "error",
      );
    }
  }

  private editedPairTemp: any = null;

  editPairIdentifier(row: PairIdentifierDisplay): void {
    this.editedPairTemp = row;
    this.pairIdentifierForm.patchValue({
      sourceColumn: row.sourceColumn,
      destinationColumn: row.destinationColumn,
      operator: row.operatorDisplay,
      value: row.value,
      group: row.group,
    });
    this.removePairIdentifierFromPreview(row);
    this.isEditingPair = true;
    this.cdr.detectChanges();
  }

  private resetPairForm(): void {
    this.pairIdentifierForm.reset({
      sourceColumn: "",
      destinationColumn: "",
      operator: this.operators[0],
      value: "",
      group: 0,
    });
    this.isEditingPair = false;
    this.editedPairTemp = null;
  }

  removePairIdentifierFromPreview(row: PairIdentifierDisplay): void {
    this.pairIdentifiersPreview = this.pairIdentifiersPreview.filter(
      (p) => p !== row,
    );
    this.cdr.detectChanges();
    this.showAlert("Pair Identifier removed successfully", "success");
    this.saveDraft();
  }

  addDuplicateToPreview(): void {
    if (this.duplicateForm.valid) {
      const duplicateValue = this.duplicateForm.value;
      const sourceColumns = duplicateValue.sourceColumns as string[];
      const destinationColumns = duplicateValue.destinationColumns as string[];
      const sourceDisplay = sourceColumns
        .map((sc) => this.columns.find((c) => c.columnName === sc)?.headerName || sc)
        .join(', ');
      const destinationDisplay = destinationColumns
        .map((dc) => this.columns.find((c) => c.columnName === dc)?.headerName || dc)
        .join(', ');
      this.duplicateKeysPreview = {
        sourceColumns,
        destinationColumns,
        sourceColumnsDisplay: sourceDisplay,
        destinationColumnsDisplay: destinationDisplay,
      };
      this.cdr.detectChanges();

      this.showAlert(
        "Duplicate Keys " + (this.isEditingDuplicate ? "updated" : "added") + " successfully",
        "success",
      );
      this.resetDuplicateForm();
      this.saveDraft();
    } else {
      this.duplicateForm.markAllAsTouched();
      this.showAlert("Please select at least one source and destination column", "error");
    }
  }

  editDuplicate(row: DuplicateKeysDisplay): void {
    this.duplicateForm.patchValue({
      sourceColumns: row.sourceColumns,
      destinationColumns: row.destinationColumns,
    });
    this.duplicateKeysPreview = null;
    this.isEditingDuplicate = true;
    this.cdr.detectChanges();
  }

  private resetDuplicateForm(): void {
    this.duplicateForm.reset({
      sourceColumns: [],
      destinationColumns: [],
    });
    this.isEditingDuplicate = false;
  }

  removeDuplicateFromPreview(): void {
    this.duplicateKeysPreview = null;
    this.cdr.detectChanges();
    this.showAlert("Duplicate Keys removed successfully", "success");
    this.saveDraft();
  }

  private confirmDeleteRule(row: RuleDisplay) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "600px",
      data: {
        title: "Delete rule",
        message: `Are you sure you want to delete the rule "${row.matchingRuleName}"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
        // isWarning: true   // makes the confirm button red
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.removeRuleFromPreview(row);
        this.showAlert("Rule deleted successfully", "success");
        this.saveDraft();
      }
    });
  }

  private confirmDeletePair(row: PairIdentifierDisplay) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "600px",
      data: {
        title: "Delete Pair Identifier",
        message: `Are you sure you want to delete the pair identifier "${row.sourceColumn} → ${row.destinationColumn}"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
        // isWarning: true   // makes the confirm button red
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.removePairIdentifierFromPreview(row);
        this.showAlert("Pair identifier deleted successfully", "success");
        this.saveDraft();
      }
    });
  }

  private confirmDeleteDuplicate(row: DuplicateKeysDisplay) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "600px",
      data: {
        title: "Delete Duplicate Keys",
        message: `Are you sure you want to delete the duplicate keys configuration? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
        // isWarning: true   // makes the confirm button red
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.removeDuplicateFromPreview();
        this.showAlert("Duplicate keys deleted successfully", "success");
        this.saveDraft();
      }
    });
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.matchingService
      .getAllModuleTypes(0, 1000, "id", "asc")
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (moduleTypes) => (this.moduleTypes = moduleTypes),
        error: () => this.showAlert("Failed to load module types", "error"),
      });
  }

  private loadColumns(): void {
    this.loadingColumns = true;
    this.matchingService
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

  getFilteredColumns(): Column[] {
    return this.columns;
  }

  private saveDraft(): void {
    const draft = {
      step1: this.step1Form.value,
      rulesPreview: this.rulesPreview,
      pairIdentifiersPreview: this.pairIdentifiersPreview,
      duplicateKeysPreview: this.duplicateKeysPreview,
      timestamp: new Date().toISOString(),
    };
    localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

  private loadDraft(): void {
    const draft = localStorage.getItem(this.DRAFT_KEY);
    if (draft && this.mode === "create") {
      const parsed = JSON.parse(draft);
      this.step1Form.patchValue(parsed.step1);
      this.rulesPreview = parsed.rulesPreview || [];
      this.pairIdentifiersPreview = parsed.pairIdentifiersPreview || [];
      this.duplicateKeysPreview = parsed.duplicateKeysPreview || null;
      this.draftSaved = true;
      this.showAlert("Draft restored", "success");
    }
  }

  private clearDraft(): void {
    localStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
  }

  private loadMatchingConfig(id: number): void {
    this.loading = true;
    this.matchingService
      .getById(id)
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (config) => this.populateForm(config),
        error: () => this.showAlert("Failed to load configuration", "error"),
      });
  }

  private populateForm(config: MatchingConfig): void {
    this.rulesPreview = [];
    this.pairIdentifiersPreview = [];
    this.duplicateKeysPreview = null;

    this.step1Form.patchValue({
      matchingConfigName: config.matchingConfigName,
      moduleTypeId: config.moduleTypeId,
    });

    config.rules?.forEach((rule) => {
      const s = this.columns.find((c) => c.columnName === rule.sourceColumn);
      const d = this.columns.find(
        (c) => c.columnName === rule.destinationColumn,
      );
      this.rulesPreview.push({
        ...rule,
        sourceColumnDisplay: s?.headerName || rule.sourceColumn,
        destinationColumnDisplay: d?.headerName || rule.destinationColumn,
        operatorDisplay: this.reverseOperatorMap[rule.operator],
      });
    });

    config.pairIdentifiers?.forEach((pair) => {
      const s = this.columns.find((c) => c.columnName === pair.sourceColumn);
      const d = this.columns.find(
        (c) => c.columnName === pair.destinationColumn,
      );
      this.pairIdentifiersPreview.push({
        ...pair,
        sourceColumnDisplay: s?.headerName || pair.sourceColumn,
        destinationColumnDisplay: d?.headerName || pair.destinationColumn,
        operatorDisplay: this.reverseOperatorMap[pair.operator],
      });
    });

    if (config.duplicateKeys) {
      const sd = config.duplicateKeys.sourceColumns
        .map((sc) => this.columns.find((c) => c.columnName === sc)?.headerName || sc)
        .join(', ');
      const dd = config.duplicateKeys.destinationColumns
        .map((dc) => this.columns.find((c) => c.columnName === dc)?.headerName || dc)
        .join(', ');
      this.duplicateKeysPreview = {
        ...config.duplicateKeys,
        sourceColumnsDisplay: sd,
        destinationColumnsDisplay: dd,
      };
    }

    this.cdr.detectChanges();
  }

  onSubmit(): void {
    if (!this.step1Form.valid) {
      this.step1Form.markAllAsTouched();
      this.showAlert("Please complete Step 1 fields", "error");
      return;
    }
    if (
      this.rulesPreview.length === 0 &&
      this.pairIdentifiersPreview.length === 0
    ) {
      this.showAlert(
        "Please add at least one rule or pair identifier",
        "error",
      );
      return;
    }

    const formValue = this.step1Form.value;

    if (this.mode === "create") {
      this.loading = true;
      this.matchingService.getAll().subscribe({
        next: (allConfigs) => {
          // Updated check: Only check for existing config with same moduleTypeId (name can differ)
          const exists = allConfigs.some(
            (c) => c.moduleTypeId === formValue.moduleTypeId,
          );
          if (exists) {
            this.loading = false;
            // Show dialog for duplicate module type
            const dialogRef = this.dialog.open(ConfirmDialogComponent, {
              disableClose: true,
              width: "520px",
              maxWidth: "90vw",
              panelClass: "app-confirm-dialog",
              data: {
                title: "Duplicate Configuration",
                message:
                  "A matching configuration for this module type already exists.",
                confirmText: "OK",
                cancelText: "",
              },
            });
            dialogRef.afterClosed().subscribe(() => {
              // No action needed after close
            });
            return;
          }
          this.proceedWithSubmit();
        },
        error: () => {
          this.loading = false;
          this.showAlert("Failed to validate uniqueness", "error");
        },
      });
    } else {
      this.proceedWithSubmit();
    }
  }

  private proceedWithSubmit(): void {
    this.loading = true;
    const cleanedRules: Rule[] = this.rulesPreview.map((r) => ({
      matchingRuleName: r.matchingRuleName,
      sourceColumn: r.sourceColumn,
      destinationColumn: r.destinationColumn,
      operator: r.operator,
      value: r.value || "",
      group: r.group,
      tolerance: r.tolerance,
      priority: r.priority,
    }));

    const cleanedPairs: PairIdentifier[] = this.pairIdentifiersPreview.map(
      (p) => ({
        sourceColumn: p.sourceColumn,
        destinationColumn: p.destinationColumn,
        operator: p.operator,
        value: p.value || "",
        group: p.group,
      }),
    );

    const payload: MatchingConfig = {
      ...this.step1Form.value,
      rules: cleanedRules,
      pairIdentifiers: cleanedPairs,
    };

    if (this.duplicateKeysPreview) {
      payload.duplicateKeys = {
        sourceColumns: this.duplicateKeysPreview.sourceColumns,
        destinationColumns: this.duplicateKeysPreview.destinationColumns,
      };
    }

    const call =
      this.mode === "edit"
        ? this.matchingService.update(this.matchingConfigId!, payload)
        : this.matchingService.create(payload);

    call
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: () => {
          this.showAlert(
            `Matching Configuration ${this.mode === "edit" ? "updated" : "created"} successfully!`,
            "success",
          );
          this.clearDraft();
          // Use full absolute path with reload trick
          this.router
            .navigateByUrl("/admin/configurations", {
              skipLocationChange: true,
            })
            .then(() => {
              this.router.navigate([
                "/admin/configurations/matching-configurations",
              ]);
            });
        },
        error: (err: any) => {
          console.error("Full error in component:", err);

          let errorCode: string | undefined;
          let msg = "Failed to save configuration";

          // Handle original HttpErrorResponse
          if (err instanceof HttpErrorResponse) {
            errorCode = err.error?.errorCode;
            msg = err.error?.message || err.message || msg;
          }
          // Handle if interceptor or something wrapped it
          else if (err.error) {
            errorCode = err.error.errorCode;
            msg = err.error.message || msg;
          } else if (typeof err === "string") {
            msg = err;
          }

          console.log(
            "Parsed → status:",
            err.status,
            "code:",
            errorCode,
            "msg:",
            msg,
          );

          // Broader condition – catches 409 even if errorCode is missing
          if (
            err.status === 409 ||
            errorCode === "DUPLICATE_RECORD_EXISTS" ||
            (msg &&
              (msg.toLowerCase().includes("duplicate") ||
                msg.toLowerCase().includes("already exists")))
          ) {
            console.log("Detected duplicate – opening dialog");
            const dialogRef = this.dialog.open(ConfirmDialogComponent, {
              disableClose: true,
              width: "520px",
              maxWidth: "90vw",
              panelClass: "app-confirm-dialog",
              data: {
                title: "Duplicate Configuration",
                message:
                  "A matching configuration for this module type already exists.",
                confirmText: "OK",
                cancelText: "",
              },
            });
            dialogRef.afterClosed().subscribe(() => {
              console.log("Duplicate dialog closed");
            });
          } else {
            console.log("Non-duplicate error – showing alert");
            this.showAlert(msg, "error");
          }
        },
      });
  }

  changeStep(dir: number): void {
    const next = this.currentStep + dir;
    if (next >= 1 && next <= 4) this.currentStep = next;
  }

  onCancel(): void {
    const hasUnsavedChanges =
      this.step1Form?.dirty ||
      this.ruleForm?.dirty ||
      this.pairIdentifierForm?.dirty ||
      this.duplicateForm?.dirty ||
      (this.rulesPreview?.length ?? 0) > 0 ||
      (this.pairIdentifiersPreview?.length ?? 0) > 0 ||
      !!this.duplicateKeysPreview;

    if (hasUnsavedChanges) {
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
          this.router.navigate([
            "/admin/configurations/matching-configurations",
          ]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/matching-configurations"]);
    }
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