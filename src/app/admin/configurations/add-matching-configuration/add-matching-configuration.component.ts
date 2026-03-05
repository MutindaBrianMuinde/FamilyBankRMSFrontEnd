import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Observable, Subject } from "rxjs";
import { HttpErrorResponse } from "@angular/common/http";
import { takeUntil, finalize, debounceTime, startWith, map } from "rxjs/operators";
import { MatDialog } from "@angular/material/dialog";
import {
  MatchingConfigurationsService,
  MatchingConfig,
  Rule,
  PairIdentifier,
  ChargeIdentifier,
  GlMaintenance
} from "../matching-configurations.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { DeleteConfirmationDialogComponent } from "src/app/shared/components/delete-confirmation-dialog/delete-confirmation-dialog.component";
// New import for pseudo checkbox (add to your module if not present)
import { MatPseudoCheckboxState } from '@angular/material/core';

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
  id?: number;
  sourceColumnDisplay?: string;
  destinationColumnDisplay?: string;
  operatorDisplay?: string;
  status?: boolean;
}
interface PairIdentifierDisplay extends PairIdentifier {
  id?: number;
  sourceColumnDisplay?: string;
  destinationColumnDisplay?: string;
  operatorDisplay?: string;
  status?: boolean;
}
interface DuplicateKeysDisplay {
  id?: number;
  sourceColumns: string[];
  destinationColumns: string[];
  sourceColumnsDisplay?: string;
  destinationColumnsDisplay?: string;

}
interface ChargeIdentifierDisplay extends ChargeIdentifier {
  id?: number;
  glName?: string;
  column?: string;
  operator?: string;
  value?: string;
  conditions?: { [key: string]: any };
  conditionsDisplay?: string;
  status?: boolean;
}
@Component({
  selector: "app-add-matching-configuration",
  templateUrl: "./add-matching-configuration.component.html",
  standalone: false,
  styleUrls: ['./add-matching-configuration.component.scss']
})
export class AddMatchingConfigurationComponent implements OnInit, OnDestroy {
  step1Form: FormGroup;
  ruleForm: FormGroup;
  pairIdentifierForm: FormGroup;
  duplicateForm: FormGroup;
  chargeForm: FormGroup;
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
  glMaintenances: GlMaintenance[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loadingGlMaintenances = false;
  loading = false;
  rulesPreview: RuleDisplay[] = [];
  pairIdentifiersPreview: PairIdentifierDisplay[] = [];
  duplicateKeysPreview: DuplicateKeysDisplay | null = null;
  chargeIdentifiersPreview: ChargeIdentifierDisplay[] = [];
  hasCharges = false;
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
  isEditingCharge = false;
  ruleColumns = [
    { label: "ID", field: "index" },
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
    // {
    //   label: "Value",
    //   field: "value",
    //   formatter: (row: RuleDisplay) => row.value || "-",
    // },
    { label: "Group", field: "group" },
    { label: "Tolerance", field: "tolerance" },
    { label: "Priority", field: "priority" },
  ];
  pairColumns = [
    { label: "ID", field: "index" },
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
    // {
    //   label: "Value",
    //   field: "value",
    //   formatter: (row: PairIdentifierDisplay) => row.value || "-",
    // },
    { label: "Group", field: "group" },
  ];
  duplicateColumns = [
    { label: "ID", field: "index" },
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
  chargeColumns = [
    { label: "ID", field: "index" },
    // { label: "Charge ID", field: "id"},
    // { label: "GL Maintenance ID", field: "glMaintenanceId" },
    { label: "GL Account", field: "glName", formatter: (row: ChargeIdentifierDisplay) => row.glName || '-' },
    { label: "Column", field: "column", formatter: (row: ChargeIdentifierDisplay) => row.column || '-' },
    // { label: "Operator", field: "operator", formatter: (row: ChargeIdentifierDisplay) => row.operator || '-' },
    // { label: "Value", field: "value", formatter: (row: ChargeIdentifierDisplay) => row.value || '-' },
    { label: "Apply On", field: "sourceType" },
    { label: "Identification Type", field: "identificationType" },
    {
      label: "Conditions",
      field: "conditionsDisplay",

    },
  ];
  ruleActions: any[] = [];
  pairActions: any[] = [];
  duplicateActions: any[] = [];
  chargeActions: any[] = [];
  private editedChargeTemp: any = null;

  filteredRuleSourceColumns$!: Observable<Column[]>;
  filteredRuleDestinationColumns$!: Observable<Column[]>;
  filteredPairSourceColumns$!: Observable<Column[]>;
  filteredPairDestinationColumns$!: Observable<Column[]>;


  // New variables for select all and search (reusable pattern: duplicate for other controls if needed)
  sourceFilter: string = '';
  destinationFilter: string = '';
  markAsInput: string = ''; // temporary input holder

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
    this.chargeForm = this.createChargeForm();
  }
  ngOnInit(): void {
    this.loadModuleTypes();
    this.loadColumns();
    this.loadGlMaintenances();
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
      this.chargeForm.disable();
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
      this.chargeActions = [
        {
          label: "Edit",
          icon: "edit",
          onClick: (row: ChargeIdentifierDisplay) => this.editCharge(row),
        },
        {
          label: "Delete",
          icon: "delete",
          color: "warn",
          onClick: (row: ChargeIdentifierDisplay) => this.confirmDeleteCharge(row),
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
    this.chargeForm.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftIfNotView());

    // New: Listen to value changes for indeterminate state (optional for performance, but helps if manual selections change state)
    this.duplicateForm.get('sourceColumns')?.valueChanges.subscribe(() => this.cdr.detectChanges());
    this.duplicateForm.get('destinationColumns')?.valueChanges.subscribe(() => this.cdr.detectChanges());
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

  displayColumn = (col: Column | string): string => {
    if (!col) return '';
    if (typeof col === 'string') return col;
    return `${col.headerName} (${col.columnName})`;
  };
  private createRuleForm(rule?: Rule): FormGroup {
    const defaultOperatorDisplay = this.operators[0];
    return this.fb.group({
      matchingRuleName: [rule?.matchingRuleName || "", Validators.required],
      sourceColumn: [rule?.sourceColumn || "", Validators.required],
      sourceColumnSearch: ['', Validators.required],
      destinationColumn: [rule?.destinationColumn || "", Validators.required],
      destinationColumnSearch: ['', Validators.required],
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
    return this.fb.group({
      sourceColumn: [pair?.sourceColumn || '', Validators.required],
      sourceColumnSearch: ['', Validators.required],

      destinationColumn: [pair?.destinationColumn || '', Validators.required],
      destinationColumnSearch: ['', Validators.required],

      operator: [this.operators[0], Validators.required],
      value: [pair?.value || ''],
      group: [pair?.group || 0, [Validators.required, Validators.min(0)]],
    });
  }

  private initColumnAutocomplete(): void {
    // Rule form
    this.filteredRuleSourceColumns$ =
      this.ruleForm.get('sourceColumnSearch')!.valueChanges.pipe(
        startWith(''),
        map(value => this.filterColumns(value))
      );

    this.filteredRuleDestinationColumns$ =
      this.ruleForm.get('destinationColumnSearch')!.valueChanges.pipe(
        startWith(''),
        map(value => this.filterColumns(value))
      );

    // Pair identifier form
    this.filteredPairSourceColumns$ =
      this.pairIdentifierForm.get('sourceColumnSearch')!.valueChanges.pipe(
        startWith(''),
        map(value => this.filterColumns(value))
      );

    this.filteredPairDestinationColumns$ =
      this.pairIdentifierForm.get('destinationColumnSearch')!.valueChanges.pipe(
        startWith(''),
        map(value => this.filterColumns(value))
      );
  }

  private filterColumns(value: string | Column): Column[] {
    if (!value) return this.columns;

    // When a Column object is passed (e.g. patched during edit or just selected),
    // return ALL columns so the user can immediately browse and pick a different one.
    if (typeof value === 'object') return this.columns;

    const filterValue = value.toLowerCase();

    // If the search value exactly matches a column's full display string
    // (e.g. it was just patched in during edit as a string), show ALL columns.
    const exactMatch = this.columns.some(
      col => `${col.headerName} (${col.columnName})`.toLowerCase() === filterValue
    );
    if (exactMatch) return this.columns;

    return this.columns.filter(col =>
      col.headerName.toLowerCase().includes(filterValue) ||
      col.columnName.toLowerCase().includes(filterValue)
    );
  }
  private createDuplicateForm(duplicate?: DuplicateKeysDisplay): FormGroup {
    return this.fb.group({
      sourceColumns: [duplicate?.sourceColumns || [], Validators.minLength(1)],
      destinationColumns: [duplicate?.destinationColumns || [], Validators.minLength(1)],
    });
  }
  private createChargeForm(charge?: ChargeIdentifier): FormGroup {
    return this.fb.group({
      glMaintenanceId: [charge?.glMaintenanceId || '', Validators.required], // New required field
      sourceType: [charge?.sourceType || '', Validators.required],
      identificationType: [charge?.identificationType || '', Validators.required],
      column: [''],
      operator: [''],
      value: [''],
      status: [charge?.conditions?.status || '']
    });
  }
  private disableForms(): void {
    this.step1Form.disable();
    this.ruleForm.disable();
    this.pairIdentifierForm.disable();
    this.duplicateForm.disable();
    this.chargeForm.disable();
  }
  private saveDraftIfNotView(): void {
    if (this.mode !== "view") {
      this.saveDraft();
    }
  }
  onSourceColumnSelected(event: any): void {
    const col: Column = event.option.value;

    this.ruleForm.patchValue({
      sourceColumn: col.columnName,              // backend value
      sourceColumnSearch: this.displayColumn(col) // UI display
    });
  }

  onDestinationColumnSelected(event: any): void {
    const col: Column = event.option.value;

    this.ruleForm.patchValue({
      destinationColumn: col.columnName,
      destinationColumnSearch: this.displayColumn(col)
    });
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
        status: this.isEditingRule ? this.editedRuleTemp.status : true,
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
    // Find the full Column objects so displayColumn() renders them correctly
    // and filterColumns() can show all options when the user opens the dropdown.
    const sourceCol = this.columns.find(c => c.columnName === row.sourceColumn);
    const destCol = this.columns.find(c => c.columnName === row.destinationColumn);
    this.ruleForm.patchValue({
      matchingRuleName: row.matchingRuleName,
      sourceColumn: row.sourceColumn,
      sourceColumnSearch: sourceCol ? this.displayColumn(sourceCol) : row.sourceColumnDisplay || row.sourceColumn,
      destinationColumn: row.destinationColumn,
      destinationColumnSearch: destCol ? this.displayColumn(destCol) : row.destinationColumnDisplay || row.destinationColumn,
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
      sourceColumnSearch: "",
      destinationColumn: "",
      destinationColumnSearch: "",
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

  onPairSourceSelected(col: Column) {
    this.pairIdentifierForm.patchValue({
      sourceColumn: col.columnName, // store string
      sourceColumnSearch: this.displayColumn(col) // optional, to update input
    });
  }

  onPairDestinationSelected(col: Column) {
    this.pairIdentifierForm.patchValue({
      destinationColumn: col.columnName,
      destinationColumnSearch: this.displayColumn(col)
    });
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
        status: this.isEditingPair ? this.editedPairTemp.status : true,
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
    // Patch with the full Column object so filterColumns() returns all columns
    // when the user clicks the field, allowing them to pick a different column.
    const sourceColObj = this.columns.find(c => c.columnName === row.sourceColumn) || null;
    const destColObj = this.columns.find(c => c.columnName === row.destinationColumn) || null;
    this.pairIdentifierForm.patchValue({
      sourceColumn: row.sourceColumn,
      sourceColumnSearch: sourceColObj,
      destinationColumn: row.destinationColumn,
      destinationColumnSearch: destColObj,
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
      sourceColumnSearch: "",
      destinationColumn: "",
      destinationColumnSearch: "",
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
      let sourceColumns = duplicateValue.sourceColumns as string[];
      let destinationColumns = duplicateValue.destinationColumns as string[];
      // New: Filter out any potential 'all' (though not used in value)
      sourceColumns = sourceColumns.filter(sc => sc !== 'all');
      destinationColumns = destinationColumns.filter(dc => dc !== 'all');
      const sourceDisplay = sourceColumns
        .map((sc) => this.columns.find((c) => c.columnName === sc)?.headerName || sc)
        .join(', ');
      const destinationDisplay = destinationColumns
        .map((dc) => this.columns.find((c) => c.columnName === dc)?.headerName || dc)
        .join(', ');
      this.duplicateKeysPreview = {
        id: this.isEditingDuplicate ? this.editedDuplicateTemp?.id : undefined,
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
  private editedDuplicateTemp: DuplicateKeysDisplay | null = null;
  editDuplicate(row: DuplicateKeysDisplay): void {
    this.editedDuplicateTemp = row;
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
    this.editedDuplicateTemp = null;
  }
  removeDuplicateFromPreview(): void {
    this.duplicateKeysPreview = null;
    this.cdr.detectChanges();
    this.showAlert("Duplicate Keys removed successfully", "success");
    this.saveDraft();
  }
  addChargeToPreview(): void {
    if (this.chargeForm.valid) {
      const chargeValue = this.chargeForm.value;
      const conditionsObj: any = {
        status: chargeValue.status?.trim() || '' // <-- store here
      };
      if (chargeValue.identificationType === 'COLUMN_MATCH') {
        if (chargeValue.column && chargeValue.operator && chargeValue.value) {
          conditionsObj.column = chargeValue.column;
          conditionsObj.operator = this.operatorMap[chargeValue.operator];
          conditionsObj.value = chargeValue.value;
        } else {
          this.showAlert("Please complete all conditions for COLUMN_MATCH", "error");
          return;
        }
      } else if (chargeValue.identificationType === 'GROUP_AMOUNT') {
        if (chargeValue.column) {
          conditionsObj.column = chargeValue.column;
        } else {
          this.showAlert("Please select Group By Column for GROUP_AMOUNT", "error");
          return;
        }
      }
      const selectedGl = this.glMaintenances.find(
        gl => gl.id === Number(chargeValue.glMaintenanceId)
      );
      // Create display-friendly string right
      let conditionsDisplay = '-';
      if (chargeValue.identificationType === 'COLUMN_MATCH') {
        const friendlyOp = this.reverseOperatorMap[conditionsObj.operator] || conditionsObj.operator;
        conditionsDisplay = `${conditionsObj.column || ''} ${friendlyOp || ''} ${conditionsObj.value || ''}`.trim() || conditionsObj.status || '[No conditions]';
      } else if (chargeValue.identificationType === 'GROUP_AMOUNT') {
        conditionsDisplay = `GROUP_BY ${conditionsObj.column || ''}`.trim() || '[No conditions]';
      }
      const chargeDisplay: ChargeIdentifierDisplay = {
        glMaintenanceId: Number(chargeValue.glMaintenanceId),
        glName: selectedGl ? selectedGl.glName : '',
        sourceType: chargeValue.sourceType,
        identificationType: chargeValue.identificationType,
        column: chargeValue.column,
        operator: chargeValue.operator,
        value: chargeValue.value,
        conditions: conditionsObj,
        status: this.isEditingCharge ? this.editedChargeTemp.status : true,
        conditionsDisplay,
      };
      if (this.isEditingCharge) {
        this.chargeIdentifiersPreview = this.chargeIdentifiersPreview.filter(
          c => c !== this.editedChargeTemp
        );
      }
      this.chargeIdentifiersPreview = [...this.chargeIdentifiersPreview, chargeDisplay];
      this.cdr.detectChanges();
      this.showAlert(
        `Charge Identifier ${this.isEditingCharge ? "updated" : "added"} successfully`,
        "success"
      );
      this.resetChargeForm(); 
      this.saveDraft();
      this.markAsInput = '';
    } else {
      this.chargeForm.markAllAsTouched();
      this.showAlert("Please complete all required fields for charge identifier", "error");
    }
  }
  editCharge(row: ChargeIdentifierDisplay): void {
    this.editedChargeTemp = row;
    const parsed = this.parseConditions(row.conditions, row.identificationType);
    this.chargeForm.patchValue({
      glMaintenanceId: row.glMaintenanceId,
      sourceType: row.sourceType,
      identificationType: row.identificationType,
      column: parsed.column,
      operator: this.reverseOperatorMap[parsed.operator || ''] || '',
      value: parsed.value,
      status: row.conditions?.status 
    });
    this.removeChargeFromPreview(row);
    this.isEditingCharge = true;
    this.cdr.detectChanges();
  }
  private resetChargeForm(): void {
    this.chargeForm.reset({
      glMaintenanceId: '',
      sourceType: '',
      identificationType: '',
      column: '',
      operator: '',
      value: '',

    });
    this.isEditingCharge = false;
    this.editedChargeTemp = null;
  }
  removeChargeFromPreview(row: ChargeIdentifierDisplay): void {
    this.chargeIdentifiersPreview = this.chargeIdentifiersPreview.filter(
      (c) => c !== row,
    );
    this.cdr.detectChanges();
    this.showAlert("Charge Identifier removed successfully", "success");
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
  private confirmDeleteCharge(row: ChargeIdentifierDisplay) {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "600px",
      data: {
        title: "Delete Charge Identifier",
        message: `Are you sure you want to delete this charge identifier? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });
    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.removeChargeFromPreview(row);
        this.showAlert("Charge identifier deleted successfully", "success");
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
        next: (columns) => {
          this.columns = columns;
          this.initColumnAutocomplete();
        },
        error: () => this.showAlert("Failed to load columns", "error"),
      });
  }
  private loadGlMaintenances(): void {
    this.loadingGlMaintenances = true;
    this.matchingService
      .getAllGlMaintenances(0, 1000, 'id', 'asc') // ← start with 'id'
      .pipe(finalize(() => (this.loadingGlMaintenances = false)))
      .subscribe({
        next: (data) => {
          console.log('GL loaded successfully:', data);
          const allGLAccounts = data;
          this.glMaintenances = allGLAccounts.filter((sub: any) => sub.status === true);
        },
        error: (err: HttpErrorResponse) => {
          console.error('GL load failed:', {
            status: err.status,
            message: err.message,
            errorBody: err.error
          });
          this.showAlert('Failed to load GL maintenances', 'error');
        }
      });
  }
  // Updated: Now takes optional type, but we use separate getters for source/destination
  getFilteredColumns(): Column[] {
    return this.columns;
  }

  // New: Filtered columns for source (reusable: copy pattern for other selects)
  getFilteredSourceColumns(): Column[] {
    if (!this.sourceFilter) {
      return this.columns;
    }
    return this.columns.filter(col =>
      col.headerName.toLowerCase().includes(this.sourceFilter) ||
      col.columnName.toLowerCase().includes(this.sourceFilter)
    );
  }

  // New: Filtered columns for destination (reusable: copy pattern)
  getFilteredDestinationColumns(): Column[] {
    if (!this.destinationFilter) {
      return this.columns;
    }
    return this.columns.filter(col =>
      col.headerName.toLowerCase().includes(this.destinationFilter) ||
      col.columnName.toLowerCase().includes(this.destinationFilter)
    );
  }

  // New: Toggle all for source (reusable: copy and rename for other controls)
  toggleAllSource(): void {
    const control = this.duplicateForm.get('sourceColumns');
    if (!control) return;

    const allValues = this.columns.map(c => c.columnName);
    const current = control.value as string[] || [];

    // If already exactly all values are selected → clear
    const allSelected = allValues.every(val => current.includes(val));

    if (allSelected) {
      control.patchValue([]);
    } else {
      control.patchValue([...allValues]);
    }

    // Force UI update in case change detection misses it
    control.markAsTouched();
    control.updateValueAndValidity();
  }

  // New: Get state for source select all checkbox (reusable: copy and rename)
  getSourceAllState(): 'unchecked' | 'checked' | 'indeterminate' {
    const values = this.duplicateForm.get('sourceColumns')?.value as string[] || [];
    const selectedCount = values.length;
    const total = this.columns.length;

    if (selectedCount === 0) return 'unchecked';
    if (selectedCount === total) return 'checked';
    return 'indeterminate';
  }

  toggleAllDestination(): void {
    const control = this.duplicateForm.get('destinationColumns');
    if (!control) return;

    const allValues = this.columns.map(c => c.columnName);
    const current = control.value as string[] || [];

    const allSelected = allValues.every(val => current.includes(val));

    if (allSelected) {
      control.patchValue([]);
    } else {
      control.patchValue([...allValues]);
    }

    control.markAsTouched();
    control.updateValueAndValidity();
  }

  // New: Get state for destination select all checkbox (reusable)
  getDestinationAllState(): 'unchecked' | 'checked' | 'indeterminate' {
    const values = this.duplicateForm.get('destinationColumns')?.value as string[] || [];
    const selectedCount = values.length;
    const total = this.columns.length;

    if (selectedCount === 0) return 'unchecked';
    if (selectedCount === total) return 'checked';
    return 'indeterminate';
  }

  private parseConditions(conditions: string | { [key: string]: string }, type: string): any {
    let parsedConditions = typeof conditions === 'string' ? JSON.parse(conditions) : conditions;
    if (type === 'COLUMN_MATCH') {
      return {
        column: parsedConditions.column,
        operator: parsedConditions.operator,
        value: parsedConditions.value,
      };
    } else if (type === 'GROUP_AMOUNT') {
      return {
        column: parsedConditions.column,
      };
    }
    return {};
  }
  private saveDraft(): void {
    const draft = {
      step1: this.step1Form.value,
      rulesPreview: this.rulesPreview,
      pairIdentifiersPreview: this.pairIdentifiersPreview,
      duplicateKeysPreview: this.duplicateKeysPreview,
      chargeIdentifiersPreview: this.chargeIdentifiersPreview,
      hasCharges: this.hasCharges,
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
      this.chargeIdentifiersPreview = parsed.chargeIdentifiersPreview || [];
      this.hasCharges = parsed.hasCharges || false;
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
    this.chargeIdentifiersPreview = [];
    this.hasCharges = !!config.chargeIdentifiers && config.chargeIdentifiers.length > 0;
    this.step1Form.patchValue({
      matchingConfigName: config.matchingConfigName,
      moduleTypeId: config.moduleTypeId,
    });
    config.rules?.forEach((rule) => {
      const s = this.columns.find((c) => c.columnName === rule.sourceColumn);
      const d = this.columns.find((c) => c.columnName === rule.destinationColumn);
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
    config.chargeIdentifiers?.forEach((charge) => {
      let conditionsObj: any = {};
      try {
        conditionsObj = typeof charge.conditions === 'string'
          ? JSON.parse(charge.conditions)
          : charge.conditions || {};
      } catch (e) {
        console.warn('Failed to parse conditions', e);
      }
      const parsed = this.parseConditions(conditionsObj, charge.identificationType);
      const selectedGl = this.glMaintenances.find(
        gl => gl.id === Number(charge.glMaintenanceId)
      );
      let conditionsDisplay = '-';
      if (charge.identificationType === 'COLUMN_MATCH') {
        const friendlyOp = this.reverseOperatorMap[conditionsObj.operator] || conditionsObj.operator || '';
        conditionsDisplay = `${conditionsObj.column || ''} ${friendlyOp} ${conditionsObj.value || ''}`.trim() || '[No conditions]';
      } else if (charge.identificationType === 'GROUP_AMOUNT') {
        conditionsDisplay = `GROUP_BY ${conditionsObj.column || ''}`.trim() || '[No conditions]';
      }
      this.chargeIdentifiersPreview.push({
        ...charge,
        glName: selectedGl ? selectedGl.glName : '',
        column: parsed.column,
        operator: this.reverseOperatorMap[parsed.operator || ''] || '',
        value: parsed.value,
        conditions: conditionsObj,
        conditionsDisplay
      });
    });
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
      status: r.status,
    }));
    const cleanedPairs: PairIdentifier[] = this.pairIdentifiersPreview.map(
      (p) => ({
        sourceColumn: p.sourceColumn,
        destinationColumn: p.destinationColumn,
        operator: p.operator,
        value: p.value || "",
        status: p.status,
        group: p.group,
      }),
    );
    const cleanedCharges: ChargeIdentifier[] = this.chargeIdentifiersPreview.map(
      (c) => ({
        glMaintenanceId: c.glMaintenanceId,
        sourceType: c.sourceType,
        identificationType: c.identificationType,
        conditions: c.conditions,
      }),
    );
    const payload: MatchingConfig = {
      ...this.step1Form.value,
      rules: cleanedRules,
      pairIdentifiers: cleanedPairs,
      chargeIdentifiers: this.hasCharges ? cleanedCharges : [],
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
    if (next >= 1 && next <= 5) this.currentStep = next;
  }
  onCancel(): void {
    const hasUnsavedChanges =
      this.step1Form?.dirty ||
      this.ruleForm?.dirty ||
      this.pairIdentifierForm?.dirty ||
      this.duplicateForm?.dirty ||
      this.chargeForm?.dirty ||
      (this.rulesPreview?.length ?? 0) > 0 ||
      (this.pairIdentifiersPreview?.length ?? 0) > 0 ||
      !!this.duplicateKeysPreview ||
      (this.chargeIdentifiersPreview?.length ?? 0) > 0;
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