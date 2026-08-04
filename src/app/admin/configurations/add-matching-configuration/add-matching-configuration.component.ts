import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import { FormBuilder, FormControl, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Observable, of, Subject } from "rxjs";
import { HttpErrorResponse } from "@angular/common/http";
import { takeUntil, finalize, debounceTime, startWith, map, switchMap } from "rxjs/operators";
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
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ConfigshandlerService } from "../glconfigs/services/configshandler.service";
import { MatSelectChange } from "@angular/material/select";

interface ModuleType {
  id: number;
  name: string;
  hasManyToManyMatching: boolean;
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
  matchConditions?: MatchCondition[];
}
interface MatchCondition {
  id?: number;
  appliedTo: string;
  applyToSpecificColumn: boolean;
  columnName?: string;
  operator: string;
  conditionValue?: string;
  logicalOperator: string;
  sequenceOrder: number;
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
  protected readonly permissionsReference = PermissionsReference;
  step1Form: FormGroup;
  ruleForm: FormGroup;
  pairIdentifierForm: FormGroup;
  duplicateForm: FormGroup;
  chargeForm: FormGroup;
  conditionForm: FormGroup;
  conditionOperators: string[] = [
    'STARTS_WITH',
    'ENDS_WITH',
    'CONTAINS',
    'EQUALS',
    'MATCHES_REGEX',
    'IS_EMPTY',
    'LENGTH_GREATER_THAN',
    'LENGTH_LESS_THAN',
    'LENGTH_EQUALS'
  ];

  conditionColumns = [
    { label: 'Seq', field: 'sequenceOrder' },
    { label: 'Applied To', field: 'appliedTo' },
    {
      label: 'Column',
      field: 'columnName',
      formatter: (row: MatchCondition) => row.applyToSpecificColumn ? (row.columnName || '-') : 'N/A'
    },
    { label: 'Operator', field: 'operator' },
    {
      label: 'Value',
      field: 'conditionValue',
      formatter: (row: MatchCondition) => row.conditionValue || '-'
    },
    { label: 'Logical Op', field: 'logicalOperator' }
  ];

  ruleConditions: MatchCondition[] = [];
  showConditionForm = false;
  isEditingCondition = false;
  private editedConditionTemp: MatchCondition | null = null;
  conditionActions: any[] = [];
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
  selectedModule: ModuleType | null = null;
  columns: Column[] = [];
  glMaintenances: GlMaintenance[] = [];
  filteredGLs: any[] = []
  selectedGLIds: Set<string> = new Set();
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
  draftRestored = false;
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
    { label: "#", field: "index" },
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
    { label: "#", field: "index" },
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
    { label: "#", field: "index" },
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
    { label: "#", field: "index" },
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
  filteredConditionColumns$!: Observable<Column[]>;
  filteredChargeColumns$!: Observable<Column[]>;


  // New variables for select all and search (reusable pattern: duplicate for other controls if needed)
  sourceFilter: string = '';
  destinationFilter: string = '';
  sourceColumnFilterCtrl = new FormControl('');
  destinationColumnFilterCtrl = new FormControl('');
  markAsInput: string = ''; // temporary input holder

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private snackBarService: SnackbarService,
    private configService: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog,
  ) {
    this.step1Form = this.createStep1Form();
    this.ruleForm = this.createRuleForm();
    this.conditionForm = this.createConditionForm();
    this.pairIdentifierForm = this.createPairIdentifierForm();
    this.duplicateForm = this.createDuplicateForm();
    this.chargeForm = this.createChargeForm();
  }
  ngOnInit(): void {
    this.loadModuleTypes();
    this.loadColumns();
    this.searchGLs();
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
      this.conditionActions = [
        {
          label: "Edit",
          icon: "edit",
          onClick: (row: MatchCondition) => this.editCondition(row),
        },
        {
          label: "Delete",
          icon: "delete",
          color: "warn",
          onClick: (row: MatchCondition) => this.confirmDeleteCondition(row),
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

    // Watch for changes in applyToSpecificColumn to manage validators
    this.conditionForm.get('applyToSpecificColumn')?.valueChanges.subscribe(value => {
      const columnNameControl = this.conditionForm.get('columnName');
      const columnNameSearchControl = this.conditionForm.get('columnNameSearch');
      if (value) {
        columnNameControl?.setValidators([Validators.required]);
        columnNameSearchControl?.setValidators([Validators.required]);
      } else {
        columnNameControl?.clearValidators();
        columnNameSearchControl?.clearValidators();
        columnNameControl?.setValue('');
        columnNameSearchControl?.setValue('');
      }
      columnNameControl?.updateValueAndValidity();
      columnNameSearchControl?.updateValueAndValidity();
    });

    // Watch for operator changes to manage conditionValue validators
    this.conditionForm.get('operator')?.valueChanges.subscribe(operator => {
      const conditionValueControl = this.conditionForm.get('conditionValue');
      if (operator && operator !== 'IS_EMPTY') {
        conditionValueControl?.setValidators([Validators.required]);
      } else {
        conditionValueControl?.clearValidators();
        conditionValueControl?.setValue('');
      }
      conditionValueControl?.updateValueAndValidity();
    });

    this.conditionForm.get('columnNameSearch')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => this.syncSelectedColumn(value, 'columnName', this.conditionForm));

    this.chargeForm.get('columnSearch')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => this.syncSelectedColumn(value, 'column', this.chargeForm));

    this.sourceColumnFilterCtrl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => this.setSourceFilter(value || ''));

    this.destinationColumnFilterCtrl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(value => this.setDestinationFilter(value || ''));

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
  private createConditionForm(condition?: MatchCondition): FormGroup {
    return this.fb.group({
      id: [condition?.id],
      appliedTo: [condition?.appliedTo || '', Validators.required],
      applyToSpecificColumn: [condition?.applyToSpecificColumn || false],
      columnName: [condition?.columnName || ''],
      columnNameSearch: [''],
      operator: [condition?.operator || '', Validators.required],
      conditionValue: [condition?.conditionValue || ''],
      logicalOperator: [condition?.logicalOperator || ''],
      sequenceOrder: [{ value: condition?.sequenceOrder || 0, disabled: true }]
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

    this.filteredConditionColumns$ =
      this.conditionForm.get('columnNameSearch')!.valueChanges.pipe(
        startWith(''),
        map(value => this.filterColumns(value))
      );

    this.filteredChargeColumns$ =
      this.chargeForm.get('columnSearch')!.valueChanges.pipe(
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

  private syncSelectedColumn(
    value: string | Column,
    targetControlName: string,
    form: FormGroup
  ): void {
    if (!value) {
      form.get(targetControlName)?.setValue('', { emitEvent: false });
      return;
    }

    if (typeof value === 'object') {
      form.get(targetControlName)?.setValue(value.columnName, { emitEvent: false });
      return;
    }

    const normalized = value.trim().toLowerCase();
    const matchedColumn = this.columns.find(col =>
      col.columnName.toLowerCase() === normalized ||
      col.headerName.toLowerCase() === normalized ||
      `${col.headerName} (${col.columnName})`.toLowerCase() === normalized
    );

    form.get(targetControlName)?.setValue(matchedColumn?.columnName || '', { emitEvent: false });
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
      columnSearch: [''],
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
  shouldShowValueField(operator: string): boolean {
    const valueOperators = ['Contains', 'Not Contains', 'Matches Regex', 'Not Matches Regex'];
    return valueOperators.includes(operator);
  }

  shouldShowGroupField(operator: string): boolean {
    const groupOperators = ['Matches Regex', 'Not Matches Regex'];
    return groupOperators.includes(operator);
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

      // Prepare match conditions if they exist
      const matchConditions = this.ruleConditions.length > 0 ? this.ruleConditions.map((condition, index) => ({
        appliedTo: condition.appliedTo,
        applyToSpecificColumn: condition.applyToSpecificColumn,
        columnName: condition.applyToSpecificColumn ? condition.columnName : undefined,
        operator: condition.operator,
        conditionValue: condition.conditionValue,
        logicalOperator: condition.logicalOperator,
        sequenceOrder: index, // Use index to ensure proper ordering
        status: true
      })) : [];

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
        matchConditions: matchConditions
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
      this.ruleConditions = [];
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
    // Load conditions for editing
    this.ruleConditions = row.matchConditions ? [...row.matchConditions] : [];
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
    this.ruleConditions = [];
    this.showConditionForm = false;
    this.isEditingCondition = false;
  }
  removeRuleFromPreview(row: RuleDisplay): void {
    this.rulesPreview = this.rulesPreview.filter((r) => r !== row);
    this.cdr.detectChanges();
    this.showAlert("Rule removed successfully", "success");
    this.saveDraft();
  }

  openConditionForm(): void {
    // Calculate next sequence order
    const nextSeq = this.ruleConditions.length > 0
      ? Math.max(...this.ruleConditions.map(c => c.sequenceOrder || 0)) + 1
      : 0;

    this.conditionForm.patchValue({
      sequenceOrder: nextSeq,
      appliedTo: '',
      applyToSpecificColumn: false,
      columnName: '',
      columnNameSearch: '',
      operator: '',
      conditionValue: '',
      logicalOperator: ''
    });
    // Update validators based on sequence order
    this.updateLogicalOperatorValidators(nextSeq);

    this.showConditionForm = true;
    this.isEditingCondition = false;
    this.editedConditionTemp = null;
  }

  private updateLogicalOperatorValidators(sequenceOrder: number): void {
    const logicalOperatorControl = this.conditionForm.get('logicalOperator');

    if (sequenceOrder === 0) {
      // For sequence 0, logicalOperator is not required and should be empty
      logicalOperatorControl?.clearValidators();
      logicalOperatorControl?.setValue('');
    } else {
      // For sequence > 0, logicalOperator is required
      logicalOperatorControl?.setValidators([Validators.required]);
    }
    logicalOperatorControl?.updateValueAndValidity();
  }

  cancelConditionForm(): void {
    this.showConditionForm = false;
    this.isEditingCondition = false;
    this.editedConditionTemp = null;
    this.conditionForm.reset();
  }

  isValueOptional(): boolean {
    const operator = this.conditionForm.get('operator')?.value;
    return operator === 'IS_EMPTY';
  }

  addConditionToRule(): void {
    // For sequence 0, we don't need to validate logicalOperator
    const sequenceOrder = this.conditionForm.get('sequenceOrder')?.value || 0;

    // Temporarily disable logicalOperator validation for sequence 0 if needed
    if (sequenceOrder === 0) {
      const logicalOperatorControl = this.conditionForm.get('logicalOperator');
      logicalOperatorControl?.clearValidators();
      logicalOperatorControl?.updateValueAndValidity();
    }

    if (this.conditionForm.valid) {
      const conditionValue = this.conditionForm.getRawValue(); // Use getRawValue to get disabled fields

      const condition: MatchCondition = {
        appliedTo: conditionValue.appliedTo,
        applyToSpecificColumn: conditionValue.applyToSpecificColumn,
        columnName: conditionValue.applyToSpecificColumn ? conditionValue.columnName : undefined,
        operator: conditionValue.operator,
        conditionValue: conditionValue.conditionValue || undefined,
        logicalOperator: conditionValue.logicalOperator,
        sequenceOrder: sequenceOrder === 0 ? undefined : conditionValue.logicalOperator,
        status: true
      };

      if (this.isEditingCondition && this.editedConditionTemp) {
        // Find and replace the edited condition
        const index = this.ruleConditions.findIndex(c => c === this.editedConditionTemp);
        if (index !== -1) {
          this.ruleConditions[index] = { ...condition, id: this.editedConditionTemp.id };
        }
      } else {
        // Add new condition
        this.ruleConditions = [...this.ruleConditions, condition];
      }

      // Re-sequence conditions to ensure order is correct
      this.ruleConditions = this.ruleConditions.map((c, idx) => ({
        ...c,
        sequenceOrder: idx,
        // Ensure logicalOperator is undefined for first condition
        logicalOperator: c.logicalOperator || ''
      }));

      this.cdr.detectChanges();
      this.showAlert(
        `Condition ${this.isEditingCondition ? 'updated' : 'added'} successfully`,
        'success'
      );

      this.cancelConditionForm();
    } else {
      this.conditionForm.markAllAsTouched();
      this.showAlert('Please complete all required fields for the condition', 'error');
    }
  }

  onConditionColumnSelected(col: Column): void {
    this.conditionForm.patchValue({
      columnName: col.columnName,
      columnNameSearch: this.displayColumn(col)
    });
  }

  editCondition(condition: MatchCondition): void {
    this.editedConditionTemp = condition;
    const columnObj = this.columns.find(c => c.columnName === condition.columnName) || null;
    this.conditionForm.patchValue({
      id: condition.id,
      appliedTo: condition.appliedTo,
      applyToSpecificColumn: condition.applyToSpecificColumn,
      columnName: condition.columnName,
      columnNameSearch: columnObj || condition.columnName || '',
      operator: condition.operator,
      conditionValue: condition.conditionValue,
      logicalOperator: condition.logicalOperator,
      sequenceOrder: condition.sequenceOrder
    });
    // Update validators based on sequence order
    this.updateLogicalOperatorValidators(condition.sequenceOrder);

    this.showConditionForm = true;
    this.isEditingCondition = true;
    this.cdr.detectChanges();
  }

  confirmDeleteCondition(condition: MatchCondition): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "600px",
      data: {
        title: "Delete Condition",
        message: `Are you sure you want to delete this condition? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed) {
        this.ruleConditions = this.ruleConditions.filter(c => c !== condition);

        // Re-sequence remaining conditions
        this.ruleConditions = this.ruleConditions.map((c, idx) => ({
          ...c,
          sequenceOrder: idx
        }));

        this.cdr.detectChanges();
        this.showAlert('Condition deleted successfully', 'success');
        this.saveDraft();
      }
    });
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
    this.sourceFilter = '';
    this.destinationFilter = '';
    this.sourceColumnFilterCtrl.setValue('', { emitEvent: false });
    this.destinationColumnFilterCtrl.setValue('', { emitEvent: false });
    this.duplicateForm.patchValue({
      sourceColumns: row.sourceColumns,
      destinationColumns: row.destinationColumns,
    });
    this.duplicateKeysPreview = null;
    this.isEditingDuplicate = true;
    this.cdr.detectChanges();
  }
  private resetDuplicateForm(): void {
    this.sourceFilter = '';
    this.destinationFilter = '';
    this.sourceColumnFilterCtrl.setValue('', { emitEvent: false });
    this.destinationColumnFilterCtrl.setValue('', { emitEvent: false });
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

  onChargeColumnSelected(col: Column): void {
    this.chargeForm.patchValue({
      column: col.columnName,
      columnSearch: this.displayColumn(col)
    });
  }

  editCharge(row: ChargeIdentifierDisplay): void {
    this.editedChargeTemp = row;
    const parsed = this.parseConditions(row.conditions, row.identificationType);
    const columnObj = this.columns.find(c => c.columnName === parsed.column) || null;
    this.chargeForm.patchValue({
      glMaintenanceId: row.glMaintenanceId,
      sourceType: row.sourceType,
      identificationType: row.identificationType,
      column: parsed.column,
      columnSearch: columnObj || parsed.column || '',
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
      columnSearch: '',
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
  private loadModuleTypes(searchTerm?: string): void {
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
          this.moduleTypes = (res?.data || []).filter((m: any) => m.status === true).map((m: any) => ({
            id: m.id,
            moduleName: m.moduleName,
            hasManyToManyMatching: m.hasManyToManyMatching,
          }));

          this.loading = false;
        },
        error: () => this.showAlert("Failed to load module types", "error"),
      });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.moduleTypes.find(m => m.id === moduleId) || null;
    this.step1Form.get('matchingConfigName')?.setValue(`${this.selectedModule.name} Rule`)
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
  searchGLs(searchTerm?: string) {
    let params = {
      page: 0,
      size: 1000,
      sortBy: 'glName',
      direction: 'asc',
      searchValue: searchTerm ?? ''
    };

    this.loadingGlMaintenances = true;
    of(params).pipe(
      switchMap(p => this.configService.searchAllGlmaintenance(p)),
      finalize(() => this.loadingGlMaintenances = false)
    ).subscribe({
      next: (response: any) => {
        console.log("Response", response)
        this.glMaintenances = response?.data ?? [];
        this.filteredGLs = this.glMaintenances.filter(gl => gl.approvalStatus === 'APPROVED' && gl.status === true);
      }
    });
  }

  onGLSelectionChange(event: MatSelectChange) {
    const values: string[] = event.value;
    this.selectedGLIds = new Set(values);
    this.chargeForm.get('glMaintenanceId')?.setValue(values);
  }
  // Updated: Now takes optional type, but we use separate getters for source/destination
  getFilteredColumns(): Column[] {
    return this.columns;
  }

  setSourceFilter(value: string): void {
    this.sourceFilter = value.trim().toLowerCase();
  }

  setDestinationFilter(value: string): void {
    this.destinationFilter = value.trim().toLowerCase();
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
    if (draft && this.mode === 'create') {
      const parsed = JSON.parse(draft);
      this.step1Form.patchValue(parsed.step1);
      this.rulesPreview = parsed.rulesPreview || [];
      this.pairIdentifiersPreview = parsed.pairIdentifiersPreview || [];
      this.duplicateKeysPreview = parsed.duplicateKeysPreview || null;
      this.chargeIdentifiersPreview = parsed.chargeIdentifiersPreview || [];
      this.hasCharges = parsed.hasCharges || false;
      this.draftSaved = true;
      this.draftRestored = true;
      this.showAlert('Draft restored', 'success');
    }
  }
  clearDraft(): void {
    localStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
    this.draftRestored = false;
    this.step1Form.reset();
    this.rulesPreview = [];
    this.pairIdentifiersPreview = [];
    this.duplicateKeysPreview = null;
    this.chargeIdentifiersPreview = [];
    this.hasCharges = false;
    this.showAlert('Draft cleared', 'success');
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
      const ruleDisplay: RuleDisplay = {
        ...rule,
        sourceColumnDisplay: s?.headerName || rule.sourceColumn,
        destinationColumnDisplay: d?.headerName || rule.destinationColumn,
        operatorDisplay: this.reverseOperatorMap[rule.operator],
      };

      // Add matchConditions if they exist
      if (rule.matchConditions && rule.matchConditions.length > 0) {
        ruleDisplay.matchConditions = rule.matchConditions.map((c: any) => ({
          ...c,
          operator: c.operator
        }));
      }

      this.rulesPreview.push(ruleDisplay);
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
    const cleanedRules: Rule[] = this.rulesPreview.map((r) => {
      const rule: any = {
        matchingRuleName: r.matchingRuleName,
        sourceColumn: r.sourceColumn,
        destinationColumn: r.destinationColumn,
        operator: r.operator,
        value: r.value || "",
        group: r.group,
        tolerance: r.tolerance,
        priority: r.priority,
        status: r.status,
      };

      // Add matchConditions if they exist
      if (r.matchConditions && r.matchConditions.length > 0) {
        rule.matchConditions = r.matchConditions.map((c: MatchCondition) => ({
          appliedTo: c.appliedTo,
          applyToSpecificColumn: c.applyToSpecificColumn,
          columnName: c.applyToSpecificColumn ? c.columnName : undefined,
          operator: c.operator,
          conditionValue: c.conditionValue || '',
          logicalOperator: c.logicalOperator || '',
          sequenceOrder: c.sequenceOrder,
          status: c.status ?? true
        }));
      }

      return rule;
    });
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
          this.snackBarService.alertError(msg);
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

  getPairIdentifierOperators(): string[]{
    if(this.selectedModule && this.selectedModule?.hasManyToManyMatching) {
      return ['Equals', 'Contains', 'Matches Regex' ]
    } else {
      return this.operators;      
    }
  }
}
