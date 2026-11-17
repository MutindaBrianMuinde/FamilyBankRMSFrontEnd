import { DatePipe } from "@angular/common";
import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormArray, FormBuilder, FormGroup, Validators } from "@angular/forms";
import { GfrService } from "../../gfr.service";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ActivatedRoute } from "@angular/router";
import {
  debounceTime,
  distinctUntilChanged,
  map,
  Observable,
  startWith,
  Subject,
  finalize,
} from "rxjs";
import { MatDialog } from "@angular/material/dialog";
import { HttpParams } from "@angular/common/http";
import { PreviewconfigDialogComponent } from "../../dialogs/previewconfig-dialog/previewconfig-dialog.component";
import { DomSanitizer, SafeHtml } from "@angular/platform-browser";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

@Component({
  selector: "app-add-gfr-configuration",
  templateUrl: "./add-gfr-configuration.component.html",
  standalone: false,
  styleUrls: ["./add-gfr-configuration.component.scss"],
})
export class AddGfrConfigurationComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  action: string;
  currentConfigId: number | null = null;

  loading: boolean = false;
  fileTypeConfigForm: FormGroup;
  columnTypeConfigForm: FormGroup;

  // Module Types
  moduleTypes: any[] = [];
  loadingModuleTypes = false;
  moduleTypeSearchControl: string = "";
  sessions: any[] = [];

  // GL Maintenance
  allGLMaintenances: LookupItem[] = [];
  glMaintenances: LookupItem[] = [];
  loadingGLMaintenances = false;
  filteredGLMaintenances!: Observable<LookupItem[]>;
  glMaintenanceSearchControl: string = "";
  mgtTypes: string[] = ["Reconciliation", "Settlement", "Posting"];

  // File Configurations
  fileConfigs: any[] = [];
  loadingFileConfigs = false;

  //previewId
  previewId: string = "";
  // AI read verdict for the current preview (null when the file was not read by the AI path)
  previewQuality: any = null;

  // instructions
  showPreviewInstructions: boolean = false;
  private hoverTimeout: any;

  isEditMode: boolean = false;
  editingConfigId: number;

  constructor(
    private datePipe: DatePipe,
    private fb: FormBuilder,
    private service: GfrService,
    private snackBar: NotificationToastService,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
    private sanitizer: DomSanitizer,
  ) { }

  ngOnInit(): void {
    //initialize first step
    this.initializeStepNavigation();
    // build forms first
    this.buildForms();

    // fetch lookups - start with module types and GL maintenances
    this.loadModuleTypes();
    this.loadGLMaintenances();
    this.setupGLMaintenanceAutocomplete();

    this.initiationForm = this.fb.group({
      tolerance: ["", [Validators.required]],
    });

    // read route params (action and id)
    this.route.queryParams.subscribe((params) => {
      this.action = params["action"];
      const idParam = params["id"];
      this.currentConfigId = idParam ? +idParam : null;

      // if (this.action !== 'edit') {
      //   this.setupAutoConfigName();
      // }

      if (this.action === "edit" && this.currentConfigId) {
        this.isEditMode = true;
        // Wait for module types and GL maintenances to load before loading config
        this.loadConfigForEditWhenReady(this.currentConfigId);
      } else if (this.action !== "edit") {
        // Load draft from localStorage if available (only for new configs)
        this.loadDraftFromLocalStorage();
      }
    });

    this.columnsFormArray.valueChanges.subscribe((values) => {
      this.columnMappings = values.map((v) => ({
        colName: v.colName,
        colIndex: v.colIndex,
        format: v.format,
        mandatory: v.mandatory,
        type:
          COLUMN_FIELDS.find((c) => c.colName === v.colName)?.type ?? "text",
        description:
          COLUMN_FIELDS.find((c) => c.colName === v.colName)?.header ?? "",
      }));
    });

    this.searchTerms
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((term) => {
        this.currentPage = 1;
        this.filterText = term;
        // Only load preview if preview has already been loaded (previewLoaded flag is true)
        if (this.previewLoaded) {
          this.loadPreview();
        }
      });

    // this.buildForm();
    this.runPreview();

    // Only initialize default column mappings if NOT loading draft and NOT in edit mode
    // (Draft loading and edit mode handle their own column mapping initialization)
    if (!this.isEditMode && !this.hasDraft()) {
      this.initializeColumnMappings();
    }

    // Setup autosave on value changes (debounced)
    this.setupAutosave();
  }

  ngOnDestroy(): void {
    // Save draft immediately when component is destroyed (user navigates away)
    // This ensures data is saved even if debounce timer hasn't completed
    this.saveDraftToLocalStorage();

    // Clean up autosave subscription
    this.autosaveSubject.complete();
  }

  togglePreviewInstructions() {
    this.showPreviewInstructions = !this.showPreviewInstructions;
  }

  showPreviewTemporarily() {
    clearTimeout(this.hoverTimeout);
    this.showPreviewInstructions = true;
  }

  hidePreviewTemporarily() {
    this.hoverTimeout = setTimeout(() => {
      this.showPreviewInstructions = false;
    }, 500);
  }

  get columnsFormArray(): FormArray {
    return this.columnTypeConfigForm.get("columns") as FormArray;
  }

  private buildForms(): void {
    this.fileTypeConfigForm = this.fb.group({
      glMaintenanceId: [null, Validators.required],
      mgtType: ["", Validators.required],
      skipLines: ["", [Validators.required, Validators.pattern("^[0-9]*$")]],
      delimiter: ["", Validators.required],
      amountFormat: ["", Validators.required],
      totalColumns: ["", [Validators.required, Validators.pattern("^[0-9]*$")]],
    });

    this.columnTypeConfigForm = this.fb.group({
      columns: this.fb.array(
        COLUMN_FIELDS.map((col) =>
          this.fb.group({
            colName: [col.colName],
            colIndex: [
              null,
              [Validators.pattern("^[0-9]*$"), Validators.min(0)],
            ],
            format: [""],
            mandatory: [col.required],
          }),
        ),
      ),
    });
  }

  onNumberInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    let value = Number(input.value);

    if (value < 0) {
      value = 0;
      input.value = "0";
      (this.columnTypeConfigForm.get("columns")["controls"][index] as FormGroup)
        .get("colIndex")
        ?.setValue(0);
    }
  }


  showOnSuccessDialog() {
    const dialogRef = this.dialog.open(PreviewconfigDialogComponent, {
      width: "480px",
      disableClose: true,
      data: {
        action: this.action,
      },
    });
    dialogRef.afterClosed().subscribe(() => {
      // Clear draft from localStorage on successful save
      this.clearDraftFromLocalStorage();
      this.action = null;
      this.ngOnInit();
    });
  }

  // currentStep = 1;
  totalSteps = 6;

  createdDate = "";

  alerts: Alert[] = [];
  private alertSeq = 0;

  validationMessages: string[] = [];
  validationClass = "alert alert-success";
  validationIcon = "fas fa-check-circle me-2";

  initiationForm: FormGroup;
  previewDate: any;
  // previewLoaded: boolean = false

  _changeStep(direction: number) {
    this.previewId = "";
    if (direction === 1) {
      if (this.currentStep < this.totalSteps) {
        if (this.validateCurrentStep()) {
          this.currentStep++;
          this.showStep(this.currentStep);
          // Save draft when moving forward through steps
          this.saveDraftToLocalStorage();
        }
      }
    } else if (direction === -1) {
      if (this.currentStep > 1) {
        this.currentStep--;
        this.showStep(this.currentStep);
        // Save draft when moving backward through steps
        this.saveDraftToLocalStorage();
      }
    }
  }

  // === Preview Configuration Test ===
  _testPreview() {
    if (!this.fileTypeConfigForm.valid || !this.columnTypeConfigForm.valid) {
      this.fileTypeConfigForm.markAllAsTouched();
      this.columnTypeConfigForm.markAllAsTouched();
      this.snackBar.alertError(
        "Please fix form errors before previewing",
      );
      return;
    }

    const configData = this._buildConfigData();

    let params = new HttpParams()
      .set(
        "glMaintenanceId",
        this.basicConfig.glMaintenanceId?.toString() || "",
      )
      .set("fileConfigId", this.basicConfig.fileConfigId?.toString() || "")
      .set("sourceType", this.basicConfig.sourceType || "")
      .set("mgtType", this.basicConfig.mgtType)
      .set("reconDate", this.previewDate!)
      .set("page", this.currentPage.toString())
      .set("size", this.pageSize.toString());

    this.loading = true;
    this.service.previewConfig(configData, params).subscribe({
      next: (res) => {
        this.loading = false;
        this.previewLoaded = true;
        this.previewError = false;
        this.snackBar.alertSuccess("Preview test successfully");
      },
      error: (err) => {
        this.loading = false;
        this.previewLoaded = false;
        this.previewError = true;
        this.previewErrorMessage = err.message;
        this.snackBar.alertError("Preview test failed");
      },
    });
  }

  private _buildConfigData() {
    const columnsData = this.columnsFormArray.getRawValue().map((col: any) => {
      const colIndex =
        col.colIndex === "" || col.colIndex === null
          ? null
          : typeof col.colIndex === "string"
            ? parseInt(col.colIndex)
            : col.colIndex;

      return {
        id: col.id || null,
        colName: col.colName,
        colIndex: colIndex,
        format: col.format,
        mandatory: col.mandatory,
        startPosition: col.startPosition,
        endPosition: col.endPosition,
        defaultValue: col.defaultValue,
        regexPattern: col.regexPattern,
        regexGroup: col.regexGroup,
        type: col.type,
        header: col.header,
      };
    });

    return {
      ...this.fileTypeConfigForm.getRawValue(),
      columns: columnsData,
    };
  }

  pastDateOnly = (d: Date | null): boolean => {
    const currentDate = new Date();
    if (d) {
      return d <= currentDate;
    }
    return false;
  };

  onDateSelect(event) {
    const date = (<any>event.target).value;
    this.previewDate = this.datePipe.transform(date, "yyyy-MM-dd");
  }

  onPreviewClick() {
    // if (this.currentStep === 4) {
    //   this.loadPreview()
    // } else {
    this.changeStep(1);
    // }
  }

  previewConfiguration(selectedDate: Date) {
    this.loading = true;
    const configData = {
      ...this.fileTypeConfigForm.getRawValue(),
      ...this.columnTypeConfigForm.getRawValue(),
      previewDate: this.datePipe.transform(selectedDate, "yyyy-MM-dd"),
    };

    let params = new HttpParams()
      .set("reconType", this.fileTypeConfigForm.value.reconType)
      .set("fileType", this.fileTypeConfigForm.value.fileType)
      .set("mgtType", this.fileTypeConfigForm.value.mgtType)
      .set("reconDate", this.datePipe.transform(selectedDate, "yyyy-MM-dd")!)
      .set("page", this.currentPage.toString())
      .set("size", this.pageSize.toString());

    this.service.previewConfig(null, params).subscribe({
      next: (res) => {
        this.loading = false;
        this.snackBar.alertSuccess("Preview generated successfully");
        this.currentStep = 4;
        this.showStep(4);
      },
      error: (err) => {
        this.loading = false;
        this.snackBar.alertError("Failed to generate preview");
      },
    });
  }

  initializeStepNavigation() {
    this.showStep(1);
  }

  showStep(step: number) {
    this.currentStep = step;
    if (step === 3) this.renderPreview();
    if (step === 7) this.loading = false;
    // Don't auto-load preview - user must click Test Preview button
  }

  // Basic config validation
  validateCurrentStep(): boolean {
    if (this.currentStep === 1) return this.validateBasicConfig();
    if (this.currentStep === 2) return this.validateColumnMappings();
    return true;
  }

  formSubmitted = false;

  getControl(name: string) {
    return this.fileTypeConfigForm.get(name);
  }

  shouldShowError(name: string): boolean {
    const ctrl = this.getControl(name);
    if (!ctrl) return false;
    return ctrl.invalid && (ctrl.touched || ctrl.dirty || this.formSubmitted);
  }

  validateBasicConfig(): boolean {
    // Simple validation based on basicConfig values
    const errors: string[] = [];

    if (!this.basicConfig.moduleTypeId) {
      errors.push("Module Type");
    }
    if (this.basicConfig.hasSessions && !this.basicConfig.sessionId) {
      errors.push("Session");
    }
    if (!this.basicConfig.glMaintenanceId) {
      errors.push("GL Maintenance");
    }
    if (!this.basicConfig.fileConfigId) {
      errors.push("File Configuration");
    }
    if (!this.basicConfig.mgtType) {
      errors.push("Management Type");
    }
    if (!this.basicConfig.parsingMethod) {
      errors.push("Parsing Method");
    }

    if (
      (this.basicConfig.parsingMethod === "delimited" ||
        this.basicConfig.parsingMethod === "pdf") &&
      !this.basicConfig.delimiter
    ) {
      errors.push("Delimiter");
    }

    if (
      this.basicConfig.delimiter === "custom" &&
      !this.basicConfig.customDelimiter
    ) {
      errors.push("Custom Delimiter");
    }

    if (!this.basicConfig.amountFormat) {
      errors.push("Amount Format");
    }

    if (!this.basicConfig.totalColumns || this.basicConfig.totalColumns <= 0) {
      errors.push("Total Columns");
    }

    if (errors.length > 0) {
      this.showAlert(
        `Please fill required fields: ${errors.join(", ")}`,
        "danger",
      );
      return false;
    }

    return true;
  }

  // Column mapping functions
  // initializeColumnMappings(columnsFromBackend?: any[]) {
  //   if (columnsFromBackend && columnsFromBackend.length) {
  //     this.columnMappings = columnsFromBackend.map(col => ({
  //       id: col.id ?? null,
  //       colName: col.colName,
  //       colIndex: col.colIndex ?? null,
  //       format: col.format ?? this.getDefaultFormat(col.type ?? 'text'),
  //       mandatory: col.mandatory ?? false,
  //       type: col.type ?? 'text',
  //       description: col.description ?? ''
  //     }));
  //   } else {
  //     this.columnMappings = this.columns.map(f => ({
  //       colName: f.name,
  //       colIndex: f.colIndex,
  //       format: this.getDefaultFormat(f.type),
  //       mandatory: f.required,
  //       type: f.type,
  //       description: f.description
  //     }));
  //   }

  //   // Rebuild FormArray every time columnMappings changes
  //   this.columnTypeConfigForm.setControl(
  //     'columns',
  //     this.fb.array(
  //       this.columnMappings.map(col =>
  //         this.fb.group({
  //           id: [col.id || null],
  //           colName: [col.colName || col.name],
  //           colIndex: [col.colIndex, [Validators.pattern('^[0-9]*$'), Validators.min(0)]],
  //           format: [col.format],
  //           mandatory: [col.mandatory]
  //         })
  //       )
  //     )
  //   );
  // }

  _getDefaultFormat(type: string) {
    const map: any = { date: "dd/MM/yyyy", number: "0.00", text: "text" };
    return map[type] || "text";
  }

  // Bulk actions
  // autoDetectColumns() {
  //   const fa = this.columnsFormArray;
  //   this.columnMappings.forEach((c, i) => {
  //     if (c.mandatory && (!c.colIndex || c.colIndex === '')) {
  //       const suggested = i + 1;
  //       fa.at(i).get('colIndex')?.setValue(suggested);
  //       // keep array in sync
  //       this.columnMappings[i].colIndex = suggested;
  //     }
  //   });
  // }

  // clearAllMappings() {
  //   this.columnMappings.forEach(c => c.colIndex = null);
  // }

  setAllMandatory() {
    this.columnMappings.forEach((c) => (c.mandatory = true));
  }

  suggestMapping(index: number) {
    const available: number[] = [];
    for (let i = 1; i <= 200; i++) {
      if (
        !this.columnsFormArray.controls.some(
          (ctrl) => Number(ctrl.get("colIndex")?.value) === i,
        )
      ) {
        available.push(i);
      }
    }
    if (available.length) {
      const val = available[0];
      this.columnsFormArray.at(index).get("colIndex")?.setValue(val);
      this.columnMappings[index].colIndex = val;
    }
  }

  // update mapping from inputs
  updateColumnMapping(index: number, field: keyof ColumnMapping, value: any) {
    const ctrl = this.columnsFormArray.at(index);
    if (!ctrl) return;
    if (field === "mandatory") {
      ctrl.get("mandatory")?.setValue(!!value);
    } else {
      ctrl.get(field as string)?.setValue(value);
    }
  }

  // getters used in template
  // get mappedColumns() {
  //   return this.columnMappings.filter(c => c.colIndex !== null);
  // }

  get mappedColumnsCount() {
    return this.columnMappings.length;
  }

  // get mandatoryCount() {
  //   return this.columnMappings.filter(c => c.mandatory).length;
  // }

  get optionalCount() {
    return this.columnMappings.length - this.mandatoryCount;
  }

  // getTypeColor(type: string) {
  //   const colors: any = { date: 'info', number: 'success', text: 'secondary' };
  //   return colors[type] || 'secondary';
  // }

  // filtering
  filterColumns(event: Event) {
    const term = (event.target as HTMLInputElement).value.toLowerCase();
    const items = document.querySelectorAll(".column-item");
    items.forEach((item) => {
      const strong = item.querySelector("strong");
      const small = item.querySelector(".text-muted");
      const name = (strong?.textContent || "").toLowerCase();
      const desc = (small?.textContent || "").toLowerCase();
      (item as HTMLElement).style.display =
        name.includes(term) || desc.includes(term) ? "block" : "none";
    });
  }

  // validation for column mappings
  validateColumnMappings(): boolean {
    const mapped = this.columnMappings.filter((c) => c.colIndex !== null);

    // Filter mandatory columns - exclude tranType if tranTypeIdentifier is not 'column'
    const mandatoryUnmapped = this.columnMappings.filter((c) => {
      if (
        c.colName === "tranType" &&
        this.lineConfig.tranTypeIdentifier !== "column"
      ) {
        return false; // Don't require tranType if it's extracted from other conditions
      }
      return c.mandatory && c.colIndex === null;
    });

    if (mandatoryUnmapped.length > 0) {
      this.showAlert(
        `Please map all mandatory fields: ${mandatoryUnmapped.map((c) => c.colName).join(", ")}`,
        "danger",
      );
      return false;
    }
    if (mapped.length === 0) {
      this.showAlert("Please map at least one column.", "danger");
      return false;
    }
    return true;
  }

  // Preview & validation rendering (sets validation messages)
  renderPreview() {
    this.validateConfiguration();
  }

  validateConfiguration() {
    const issues: string[] = [];
    if (!this.fileTypeConfigForm.value.reconType)
      issues.push("reconType is required");
    if (!this.fileTypeConfigForm.value.fileType)
      issues.push("fileType is required");
    if (!this.fileTypeConfigForm.value.mgtType)
      issues.push("mgtType is required");
    if (!this.fileTypeConfigForm.value.amountFormat)
      issues.push("amountFormat is required");

    // Filter mandatory columns - exclude tranType if tranTypeIdentifier is not 'column'
    const mandatoryUnmapped = this.columnMappings.filter((c) => {
      if (
        c.colName === "tranType" &&
        this.lineConfig.tranTypeIdentifier !== "column"
      ) {
        return false; // Don't require tranType if it's extracted from other conditions
      }
      return c.mandatory && c.colIndex === null;
    });

    if (mandatoryUnmapped.length)
      issues.push(
        `Unmapped mandatory fields: ${mandatoryUnmapped.map((c) => c.colName).join(", ")}`,
      );

    this.validationMessages = issues;
    if (issues.length) {
      this.validationClass = "alert alert-danger";
      this.validationIcon = "fas fa-exclamation-triangle me-2";
    } else {
      this.validationClass = "alert alert-success";
      this.validationIcon = "fas fa-check-circle me-2";
    }
  }

  finalizeConfiguration() {
    this.createdDate = new Date().toLocaleString();
  }

  // alerts
  _showAlert(message: string, type = "info") {
    const id = ++this.alertSeq;
    // this.alerts.push({ id, message, type });
    setTimeout(() => this.dismissAlert(id), 5000);
  }

  _dismissAlert(id: number) {
    const idx = this.alerts.findIndex((a) => a.id === id);
    if (idx >= 0) this.alerts.splice(idx, 1);
  }

  // actions
  createNewConfig() {
    location.reload();
  }
  viewConfigurations() {
    this.showAlert("Redirecting to configurations list...", "info");
  }

  onEditMapping;

  Math = Math;

  headers: string[] = [];
  headerLower: string[] = []; // Cache for lowercase headers
  rows: any[][] = [];
  headerLabels: Record<string, string> = {};
  mappedColumnsForRRNCache: Array<{
    index: number;
    name: string;
    header: string;
    xmlPath?: string;
  }> = []; // Cache for RRN columns

  currentPage = 1;
  pageSize = 10;
  totalElements = 0;
  totalPages = 0;

  // UI state
  rowsPerPageOptions = [10, 15, 20, 30, 50, 100];
  rowsPerPage = 10;
  filterText = "";
  firstRowAsHeaders = false;
  c;

  // sorting (sent to server)
  sortKey: string | null = null;
  sortDir = "asc";

  previewLoaded = false;
  previewError = false;

  previewErrorMessage: string = "";

  // ---------- Helpers ----------
  private toTitle(key: string) {
    // convert header key names to readablle labels
    const map: any = {
      row: "Row",
      transactionDate: "Transaction Date",
      transactionId: "Transaction ID",
      amount: "Amount",
      accountNumber: "Account Number",
      referenceNumber: "Reference Number",
      currency: "Currency",
      transactionType: "Transaction Type",
      debitAmount: "Debit Amount",
      creditAmount: "Credit Amount",
    };
    return (
      map[key] ??
      key
        .replace(/([A-Z])/g, " $1")
        .replace(/_/g, " ")
        .replace(/^./, (s) => s.toUpperCase())
    );
  }

  private applyHeaderLabels() {
    this.headerLabels = {};
    (this.headers || []).forEach(
      (h) => (this.headerLabels[h] = this.toTitle(h)),
    );
    // Populate lowercase cache for performance
    this.headerLower = this.headers.map((h) => h.toLowerCase());
    // Rebuild mappedColumnsForRRN cache
    this.rebuildMappedColumnsForRRN();
  }

  // ------------ API load (server-side paging/sort/search) -------------
  loadPreview() {
    // Check if preview date is available, silently return if not
    if (!this.previewDate && !this.previewConfig.previewDate) {
      return;
    }

    const configData = this.buildConfigData();

    // map UI state -> API params (API expects zero-based page)
    let params = new HttpParams()
      .set("reconType", this.fileTypeConfigForm.value.reconType)
      .set("fileType", this.fileTypeConfigForm.value.fileType)
      .set("mgtType", this.fileTypeConfigForm.value.mgtType)
      .set("reconDate", this.previewDate!)
      .set("page", String(Math.max(0, this.currentPage - 1)))
      .set("size", String(this.pageSize))
      .set("searchValue", this.filterText)
      .set("previewId", this.previewId);

    // Only add sort params if sortKey is set
    if (this.sortKey) {
      params = params.set("sort", this.sortKey).set("direction", this.sortDir);
    }
    this.loading = true;
    this.service.previewConfig(configData, params).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.previewLoaded = true;

        //setup previewId - this is used to fetch data from backend cache since data is not stored in a db during preview
        if (!this.previewId) {
          this.previewId = res.previewId;
        }

        this.headers = Array.isArray(res.headers) ? res.headers : [];
        this.rows = Array.isArray(res.rows) ? res.rows : [];
        this.previewQuality = res.aiReadQuality || null;
        this.currentPage = typeof res.page === "number" ? res.page + 1 : 1;
        this.pageSize = typeof res.size === "number" ? res.size : this.pageSize;
        this.rowsPerPage = this.pageSize;
        this.totalElements =
          typeof res.totalElements === "number" ? res.totalElements : 0;
        this.totalPages =
          typeof res.totalPages === "number"
            ? res.totalPages
            : Math.max(1, Math.ceil(this.totalElements / this.pageSize));

        // RRN is now embedded in row data from backend, no need for separate previewResults

        this.applyHeaderLabels();
      },
      error: (err: any) => {
        this.loading = false;
        this.previewLoaded = false;
        this.snackBar.alertError(
          "Preview test failed: " + (err?.message ?? err),
        );
      },
    });
  }

  setRowsPerPage(n: number) {
    this.rowsPerPage = n;
    this.pageSize = n;
    this.currentPage = 1;
    this.loadPreview();
  }

  onFilterChange() {
    this.currentPage = 1;
    this.loadPreview();
  }

  toggleSort(headerKey: string) {
    if (this.sortKey === headerKey) {
      this.sortDir = this.sortDir === "asc" ? "desc" : "asc";
    } else {
      this.sortKey = headerKey;
      this.sortDir = "asc";
    }
    this.currentPage = 1;
    this.loadPreview();
  }

  goToPage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.currentPage = p;
    this.loadPreview();
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadPreview();
    }
  }
  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadPreview();
    }
  }

  // component.ts
  get visiblePages(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;
    const delta = 2;
    const pages: number[] = [];

    // always show first and last page
    const left = Math.max(2, current - delta);
    const right = Math.min(total - 1, current + delta);

    pages.push(1); // first page

    if (left > 2) {
      pages.push(-1);
    }

    for (let i = left; i <= right; i++) {
      pages.push(i);
    }

    if (right < total - 1) {
      pages.push(-1);
    }

    if (total > 1) {
      pages.push(total); // last page
    }

    return pages;
  }

  // Format cell value based on header type (for date columns)
  formatCellValue(headerName: string, value: any): string {
    if (value === null || value === undefined || value === "") {
      return "";
    }

    // Check if this is a date column
    const isDateColumn =
      headerName === "tranDate" || headerName === "valueDate";

    if (isDateColumn && typeof value === "number" && value > 0) {
      // Convert timestamp (milliseconds) to readable date format
      const date = new Date(value);
      return (
        this.datePipe.transform(date, "yyyy-MM-dd HH:mm:ss") || String(value)
      );
    }

    return String(value);
  }

  toggleFirstRowAsHeaders() {
    this.firstRowAsHeaders = !this.firstRowAsHeaders;
    if (this.firstRowAsHeaders && this.rows && this.rows.length > 0) {
      const firstRow = this.rows[0];
      this.headers = this.headers.map((h, i) =>
        String(firstRow[i] ?? this.headers[i]),
      );
      this.applyHeaderLabels();
      this.rows = this.rows.slice(1);
    } else {
      this.loadPreview();
    }
  }

  getStartIndex(): number {
    if (this.totalElements === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }
  getEndIndex(): number {
    if (this.totalElements === 0) return 0;
    return Math.min(this.currentPage * this.pageSize, this.totalElements);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  formatNumber(v: any): string {
    if (v == null || v === "") return "";
    const n = parseFloat(String(v).replace(/[,]/g, ""));
    if (isNaN(n)) return String(v);
    return n.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }

  private searchTerms = new Subject<string>();

  //searching
  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.searchTerms.next(filterValue);
  }

  pipeline: Rule[] = [];
  // previewResults removed - RRN is now embedded in row data from backend

  // Amount Computation: additional columns to ADD/SUBTRACT from the base amount
  amountComputationEnabled = false;
  amountAdjustments: AmountAdjustment[] = [];

  addAmountAdjustment(): void {
    this.amountAdjustments.push({
      columnIndex: 0,
      operation: 'ADD',
      label: '',
      enabled: true,
      priority: this.amountAdjustments.length + 1,
    });
  }

  removeAmountAdjustment(index: number): void {
    this.amountAdjustments.splice(index, 1);
    this.amountAdjustments.forEach((a, i) => a.priority = i + 1);
  }

  recomputeAmounts(): void {
    // Use the same pattern as RRN preview — re-reads the file with current config
    // (including amount adjustments) and updates the cache.
    // The amount computation is applied during file extraction in the backend.
    if (!this.previewDate && !this.previewConfig.previewDate) {
      this.snackBar.alertError("Please select a preview date first");
      return;
    }
    if (!this.previewId) {
      this.snackBar.alertError("Please run the initial preview first (Step 4)");
      return;
    }

    const configData = this.buildConfigData();
    let params = new HttpParams()
      .set("reconType", this.fileTypeConfigForm.value.reconType)
      .set("fileType", this.fileTypeConfigForm.value.fileType)
      .set("mgtType", this.fileTypeConfigForm.value.mgtType)
      .set("reconDate", this.previewDate || this.previewConfig.previewDate)
      .set("page", String(Math.max(0, this.currentPage - 1)))
      .set("size", String(this.pageSize))
      .set("searchValue", this.filterText)
      .set("previewId", this.previewId);

    this.loading = true;
    this.previewLoaded = false;
    this.runningPreview = true;
    this.service.previewRRNPipeline(configData, params).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.previewLoaded = true;
        this.runningPreview = false;
        if (res.previewId) this.previewId = res.previewId;
        this.headers = Array.isArray(res.headers) ? res.headers : [];
        this.rows = Array.isArray(res.rows) ? res.rows : [];
        this.previewQuality = res.aiReadQuality || null;
        this.totalElements = res.totalElements || 0;
        this.totalPages = res.totalPages || 1;
        this.currentPage = (res.page || 0) + 1;
        this.applyHeaderLabels();
        this.snackBar.alertSuccess("Amounts recomputed successfully");
      },
      error: (err: any) => {
        this.loading = false;
        this.previewLoaded = true;
        this.runningPreview = false;
        this.snackBar.alertError("Failed to recompute: " + (err?.message ?? err));
      },
    });
  }

  referencePipeline: ReferencePipeline;

  // ─── File-Level Value Bindings ────────────────────────────────────────────
  fileValueBindings: FileValueBindingRequest[] = [];
  fileValueBindingsExpanded = true;

  readonly FILE_VALUE_TARGET_FIELDS = [
    // Recommended generic string overflow fields
    {
      group: 'Recommended (Generic)', fields: [
        { value: 'columnF', label: 'columnF — Generic text A' },
        { value: 'columnG', label: 'columnG — Generic text B' },
        { value: 'columnH', label: 'columnH — Generic text C' },
        { value: 'columnI', label: 'columnI — Generic text D' },
        { value: 'columnJ', label: 'columnJ — Generic text E' },
        { value: 'columnK', label: 'columnK — Generic text F' },
        { value: 'columnL', label: 'columnL — Generic text G' },
        { value: 'columnM', label: 'columnM — Generic text H' },
        { value: 'columnN', label: 'columnN — Generic text I' },
        { value: 'columnW', label: 'columnW — Generic text J' },
        { value: 'columnX', label: 'columnX — Generic text K' },
        { value: 'columnY', label: 'columnY — Generic text L' },
        { value: 'columnZ', label: 'columnZ — Generic text M' },
      ]
    },
    {
      group: 'Transaction Fields', fields: [
        { value: 'refNum', label: 'refNum — Reference number' },
        { value: 'tranId', label: 'tranId — Transaction ID' },
        { value: 'tranRemarks', label: 'tranRemarks — Remarks / Narrative' },
        { value: 'tranParticular', label: 'tranParticular — Particulars' },
        { value: 'channel', label: 'channel — Channel (ATM, Mobile…)' },
        { value: 'invoiceId', label: 'invoiceId — Invoice ID' },
        { value: 'consumerId', label: 'consumerId — Consumer ID' },
        { value: 'tranEventCode', label: 'tranEventCode — Event Code' },
        { value: 'paymentTrackingId', label: 'paymentTrackingId — Payment Tracking' },
        { value: 'serialNumber', label: 'serialNumber — Serial Number' },
        { value: 'fileType', label: 'fileType — File Type tag' },
        { value: 'tranStatus', label: 'tranStatus — Transaction Status' },
        { value: 'senderAccount', label: 'senderAccount — Sender Account' },
        { value: 'receiverAccount', label: 'receiverAccount — Receiver Account' },
      ]
    },
    {
      group: 'Account / Identity Fields', fields: [
        { value: 'glAccount', label: 'glAccount — GL Account' },
        { value: 'accountNumber', label: 'accountNumber — Account Number' },
        { value: 'customerAccount', label: 'customerAccount — Customer Account' },
        { value: 'statementAccount', label: 'statementAccount — Statement Account' },
        { value: 'branchCode', label: 'branchCode — Branch Code' },
        { value: 'solId', label: 'solId — SOL ID' },
        { value: 'agentCode', label: 'agentCode — Agent Code' },
        { value: 'phoneNumber', label: 'phoneNumber — Phone Number' },
        { value: 'cardNumber', label: 'cardNumber — Card Number' },
      ]
    },
    {
      group: 'Numeric / Amount Fields', fields: [
        { value: 'runningBal', label: 'runningBal — Running Balance' },
        { value: 'columnA', label: 'columnA — Generic number A' },
        { value: 'columnB', label: 'columnB — Generic number B' },
        { value: 'columnC', label: 'columnC — Generic number C' },
        { value: 'columnD', label: 'columnD — Generic number D' },
        { value: 'columnE', label: 'columnE — Generic number E' },
      ]
    },
  ];

  addFileValueBinding(): void {
    const mode = this.basicConfig.parsingMethod === 'fixed_width' ? 'position' : 'column';
    this.fileValueBindings = [
      ...this.fileValueBindings,
      {
        id: null,
        targetField: 'columnF',
        sourceRow: 0,
        sourceColIndex: mode === 'column' ? 0 : null,
        sourceStartPosition: mode === 'position' ? 0 : null,
        sourceEndPosition: mode === 'position' ? 10 : null,
        regexPattern: null,
        regexGroup: 0,
        header: '',
        enabled: true,
        extractionMode: 'FIXED_POSITION',
        identifierColumn: null,
        identifierMatchType: 'CONTAINS',
        identifierValue: null,
        valueExtractionType: 'SAME_CELL_AFTER_MARKER',
        valueColumn: null,
        scopeMode: 'GLOBAL',
        _extractionMode: mode,
      },
    ];
    this.triggerAutosave();
  }

  removeFileValueBinding(index: number): void {
    this.fileValueBindings = this.fileValueBindings.filter((_, i) => i !== index);
    this.triggerAutosave();
  }

  onBindingModeChange(binding: FileValueBindingRequest): void {
    if (binding._extractionMode === 'column') {
      binding.sourceStartPosition = null;
      binding.sourceEndPosition = null;
      if (binding.sourceColIndex === null) binding.sourceColIndex = 0;
    } else {
      binding.sourceColIndex = null;
      if (binding.sourceStartPosition === null) binding.sourceStartPosition = 0;
      if (binding.sourceEndPosition === null) binding.sourceEndPosition = 10;
    }
    this.triggerAutosave();
  }
  // ─────────────────────────────────────────────────────────────────────────

  newRule: Partial<Rule> = {
    type: "DIRECT",
    name: "",
    conditions: [],
    conditionLogic: "AND",
  };
  editingIndex: number | null = null;
  combineColsInput = "";

  showRegexModal = false;
  runningPreview = false;
  regexInput = "";
  regexFlags = "";
  regexSample = "";
  regexOutput: SafeHtml = "";

  // AI regex generation (RRN builder)
  readonly rrnRegexAiMaxSamples = 5;
  showRrnRegexAi = false;
  rrnRegexAiPairs: { value: string; expected: string }[] = [
    { value: "", expected: "" },
    { value: "", expected: "" },
  ];
  rrnRegexAiGenerating = false;
  rrnRegexAiLocalBuilding = false;
  rrnRegexAiError = "";
  rrnRegexAiCopied = false;
  rrnRegexAiSourceCol: number | undefined = undefined;
  rrnRegexAiOffer: {
    model?: string;
    notice?: string;
    error?: boolean;
    layouts?: number;
    matches?: { value: string; expected: string; actual: string | null; ok: boolean }[];
  } | null = null;
  rrnRegexAiResult: {
    regex: string;
    model?: string;
    ok?: boolean;
    notice?: string;
    source?: "AI" | "LOCAL" | string;
    layoutCount?: number;
    matches?: { value: string; expected: string; actual: string | null; ok: boolean }[];
    patterns?: {
      regex: string;
      sampleIndexes?: number[];
      matches?: { value: string; expected: string; actual: string | null; ok: boolean }[];
    }[];
  } | null = null;

  // Balance Extraction
  balanceConfig: BalanceConfig = {
    enabled: false,
    useTransactionFilters: false,
    multiBalanceMode: false,
    multiBalanceIdentifierCol: null,
    multiBalanceOpeningCol: null,
    multiBalanceClosingCol: null,
    multiBalanceSkipHeaderRows: 1,
    openingBalanceRule: {
      balanceType: "OPENING",
      enabled: false,
      sourceType: "FILE_EXTRACTION", // Default to file extraction
      extractionMethod: "RUNNING_BALANCE",
      staticRowPosition: "FIRST",
      identifierMatchType: "CONTAINS",
      regexCaptureGroup: 1,
      // Conditional filtering defaults
      useConditionalFiltering: false,
      searchDirection: "FIRST",
      conditionLogic: "AND",
      conditions: [],
      // XML defaults
      xmlRecordPath: "",
      xmlValuePath: "Amt",
      xmlConditionPath: "Tp.CdOrPrtry.Cd",
      xmlConditionValue: "PRCD",
      // Database Query defaults
      queryType: "opening_balance_today",
      databaseQuery: "",
      queryParameters: { sourceType: "SOURCE", reconDateOffset: 0 },
    },
    closingBalanceRule: {
      balanceType: "CLOSING",
      enabled: true,
      sourceType: "FILE_EXTRACTION", // Default to file extraction
      extractionMethod: "RUNNING_BALANCE",
      staticRowPosition: "LAST",
      identifierMatchType: "CONTAINS",
      regexCaptureGroup: 1,
      // Conditional filtering defaults
      useConditionalFiltering: false,
      searchDirection: "LAST",
      conditionLogic: "AND",
      conditions: [],
      // XML defaults
      xmlRecordPath: "",
      xmlValuePath: "Amt",
      xmlConditionPath: "Tp.CdOrPrtry.Cd",
      xmlConditionValue: "CLBD",
      // Database Query defaults
      queryType: "closing_balance_yesterday",
      databaseQuery: "",
      queryParameters: { sourceType: "SOURCE", reconDateOffset: -1 },
      // Calculation defaults
      calculationConfig: {
        useOpeningBalance: true,
        openingBalanceSource: "opening_rule",
        staticOpeningValue: "0",
        openingBalanceQuery: { query: "", parameters: {} },
        applyTransactionFiltering: false,
        transactionFilters: [],
        filterLogic: "AND",
        tranTypeSource: "use_step2_config",
        debitOperation: "SUBTRACT",
        creditOperation: "ADD",
        includeAllTransactions: true,
      },
    },
  };

  balancePreview: BalancePreview = {
    openingBalance: null,
    closingBalance: null,
    openingSource: "",
    closingSource: "",
    status: "FAILED",
    errors: [],
  };

  // Verification amount mode for UI toggle (derived from which columns are set)
  verificationAmountMode: 'split' | 'signed' = 'split';

  showBalanceRegexModal = false;
  balanceRegexInput = "";
  balanceRegexFlags = "";
  balanceRegexSample = "";
  balanceRegexOutput: SafeHtml = "";

  get colList(): string {
    return this.headers.map((c, i) => `${i}:${c}`).join(", ");
  }

  // Rebuild the mappedColumnsForRRN cache
  private rebuildMappedColumnsForRRN(): void {
    this.mappedColumnsForRRNCache = this.columnMappings
      .map((col, arrayIndex) => ({ col, arrayIndex }))
      .filter(({ col }) => {
        if (this.isColumnIndexParsing()) {
          return col.colIndex !== null && col.colIndex !== undefined;
        } else if (this.basicConfig.parsingMethod === "fixed_width") {
          return (
            (col.startPosition !== null && col.endPosition !== null) ||
            (col.colIndex !== null && col.colIndex !== undefined)
          );
        } else if (this.basicConfig.parsingMethod === "xml") {
          return col.xmlPath && col.xmlPath.trim() !== "";
        }
        return false;
      })
      .map(({ col, arrayIndex }) => {
        if (this.isColumnIndexParsing()) {
          return {
            index:
              col.colIndex !== null && col.colIndex !== undefined
                ? col.colIndex
                : arrayIndex,
            name: col.colName,
            header: col.header || col.colName,
          };
        } else if (this.basicConfig.parsingMethod === "fixed_width") {
          return {
            index: arrayIndex,
            name: col.colName,
            header: col.header || col.colName,
          };
        } else if (this.basicConfig.parsingMethod === "xml") {
          return {
            index: arrayIndex,
            name: col.colName,
            header: col.header || col.colName,
            xmlPath: col.xmlPath,
          };
        }
        return {
          index: arrayIndex,
          name: col.colName,
          header: col.header || col.colName,
        };
      })
      .filter((col) => col.index >= 0);
  }

  // Get only mapped columns with their actual file column indices
  get mappedColumnsForRRN(): Array<{
    index: number;
    name: string;
    header: string;
    xmlPath?: string;
  }> {
    return this.mappedColumnsForRRNCache;
  }

  // Get formatted string of mapped columns for display
  get mappedColumnsDisplay(): string {
    return this.mappedColumnsForRRN
      .map((c) => `${c.index}:${c.name}`)
      .join(", ");
  }

  // Check if a column index is mapped
  isColumnMapped(colIndex: number): boolean {
    return this.columnMappings.some((col) => {
      if (this.isColumnIndexParsing()) {
        return col.colIndex === colIndex;
      } else {
        return col.startPosition === colIndex;
      }
    });
  }

  // Get the mapped column name for a given index
  getMappedColumnName(colIndex: number): string {
    const mappedCol = this.columnMappings.find((col) => {
      if (this.isColumnIndexParsing()) {
        return col.colIndex === colIndex;
      } else {
        return col.startPosition === colIndex;
      }
    });
    return mappedCol ? mappedCol.colName : "";
  }

  copyColumn(idx: number) {
    navigator.clipboard.writeText(idx.toString()).then(() => {
      const btn = document.querySelectorAll(".copyCol")[idx] as HTMLElement;
      const old = btn.textContent;
      btn.textContent = "copied";
      setTimeout(() => (btn.textContent = old), 700);
    });
  }

  onCsvUpload(ev: any) {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const text = e.target.result;
      const lines = text
        .trim()
        .split("\n")
        .map((l: string) =>
          l.split(",").map((s) => s.trim().replace(/"/g, "")),
        );
      this.headers = lines.shift() ?? [];
      this.rows = lines.slice(0, 50);
      this.runPreview();
    };
    reader.readAsText(file);
  }

  onTypeChange() {
    this.combineColsInput = this.newRule.colIndexes?.join(",") || "";
    // Let user select from dropdown - don't auto-reset
  }

  addCondition() {
    if (!this.newRule.conditions) {
      this.newRule.conditions = [];
    }
    const firstMappedCol = this.mappedColumnsForRRN[0];
    this.newRule.conditions = [
      ...this.newRule.conditions,
      {
        col: firstMappedCol?.index ?? 0,
        operator: "CONTAINS",
        value: "",
      },
    ];
  }

  removeCondition(idx: number) {
    if (!this.newRule.conditions) return;
    this.newRule.conditions = this.newRule.conditions.filter(
      (_, i) => i !== idx,
    );
  }

  trackByConditionIndex(index: number, item: any): number {
    return index;
  }

  // Line Filter Management Methods
  addLineFilter() {
    const newId =
      Math.max(...this.lineConfig.lineFilters.map((f) => f.id), 0) + 1;
    const newPriority =
      Math.max(...this.lineConfig.lineFilters.map((f) => f.priority), 0) + 1;

    this.lineConfig.lineFilters.push({
      id: newId,
      type: "contains",
      value: "",
      enabled: true,
      priority: newPriority,

      // New fields with sensible defaults
      applyTo: "entire_line",
      columnIndex: undefined,
      negate: false,
      logicOperator: "AND",
      groupId: undefined,
      groupLogic: undefined,
      action: "INCLUDE",
      caseSensitive: true,

      // Regex fields
      regexFlags: "",
      captureGroup: 0,

      // Documentation
      description: undefined,
    });

    // Sort by priority
    this.lineConfig.lineFilters.sort((a, b) => a.priority - b.priority);
  }

  removeLineFilter(filterId: number) {
    this.lineConfig.lineFilters = this.lineConfig.lineFilters.filter(
      (f) => f.id !== filterId,
    );
    // Reorder priorities
    this.lineConfig.lineFilters.forEach((filter, index) => {
      filter.priority = index + 1;
    });
  }

  moveLineFilterUp(filterId: number) {
    const index = this.lineConfig.lineFilters.findIndex(
      (f) => f.id === filterId,
    );
    if (index > 0) {
      const temp = this.lineConfig.lineFilters[index].priority;
      this.lineConfig.lineFilters[index].priority =
        this.lineConfig.lineFilters[index - 1].priority;
      this.lineConfig.lineFilters[index - 1].priority = temp;

      this.lineConfig.lineFilters.sort((a, b) => a.priority - b.priority);
    }
  }

  moveLineFilterDown(filterId: number) {
    const index = this.lineConfig.lineFilters.findIndex(
      (f) => f.id === filterId,
    );
    if (index < this.lineConfig.lineFilters.length - 1) {
      const temp = this.lineConfig.lineFilters[index].priority;
      this.lineConfig.lineFilters[index].priority =
        this.lineConfig.lineFilters[index + 1].priority;
      this.lineConfig.lineFilters[index + 1].priority = temp;

      this.lineConfig.lineFilters.sort((a, b) => a.priority - b.priority);
    }
  }

  toggleLineFilter(filterId: number) {
    const filter = this.lineConfig.lineFilters.find((f) => f.id === filterId);
    if (filter) {
      filter.enabled = !filter.enabled;
    }
  }

  getLineFilterTypeLabel(type: string): string {
    return LINE_IDENTIFIER_TYPES.find((t) => t.value === type)?.label || type;
  }

  getLineFilterDescription(type: string): string {
    return (
      LINE_IDENTIFIER_TYPES.find((t) => t.value === type)?.description || ""
    );
  }

  supportsColumnFiltering(type: string): boolean {
    return (
      LINE_IDENTIFIER_TYPES.find((t) => t.value === type)?.supportsColumn ??
      false
    );
  }

  needsValue(type: string): boolean {
    return (
      LINE_IDENTIFIER_TYPES.find((t) => t.value === type)?.needsValue || false
    );
  }

  isRegexFilter(type: string): boolean {
    return (
      LINE_IDENTIFIER_TYPES.find((t) => t.value === type)?.isRegex || false
    );
  }

  // ─── Filter Group Management ─────────────────────────────────────────────

  /**
   * Get all unique group IDs currently in use across line filters
   */
  getAvailableGroups(): string[] {
    const groups = new Set<string>();
    this.lineConfig.lineFilters.forEach((f) => {
      if (f.groupId) groups.add(f.groupId);
    });
    return Array.from(groups).sort();
  }

  /**
   * Create a new group and assign the filter to it
   */
  createNewFilterGroup(filter: LineFilter): void {
    const existingGroups = this.getAvailableGroups();
    let groupNumber = existingGroups.length + 1;
    let newGroupId = `group-${groupNumber}`;
    // Avoid collisions
    while (existingGroups.includes(newGroupId)) {
      groupNumber++;
      newGroupId = `group-${groupNumber}`;
    }
    filter.groupId = newGroupId;
    filter.groupLogic = 'AND'; // Default: all conditions in group must match
    this.onConfigChange();
  }

  /**
   * Handle group assignment change for a filter
   */
  onFilterGroupChange(filter: LineFilter): void {
    if (!filter.groupId) {
      // Removed from group — clear group logic and normalize to undefined
      filter.groupId = undefined;
      filter.groupLogic = undefined;
    } else {
      // Assigned to a group — inherit group logic from the first filter in that group
      const existingGroupFilter = this.lineConfig.lineFilters.find(
        (f) => f.groupId === filter.groupId && f.id !== filter.id && f.groupLogic
      );
      filter.groupLogic = existingGroupFilter?.groupLogic || 'AND';
    }
    this.onConfigChange();
  }

  /**
   * Sync groupLogic across all filters in the same group when one is changed
   */
  syncGroupLogic(filter: LineFilter): void {
    if (!filter.groupId || !filter.groupLogic) return;
    this.lineConfig.lineFilters
      .filter((f) => f.groupId === filter.groupId)
      .forEach((f) => {
        f.groupLogic = filter.groupLogic;
      });
    this.onConfigChange();
  }

  /**
   * Get number of filters in a specific group
   */
  getGroupFilterCount(groupId: string): number {
    return this.lineConfig.lineFilters.filter((f) => f.groupId === groupId).length;
  }

  // Transaction Type Identifier Management
  addDebitIdentifier() {
    if (
      this.lineConfig.debitIdentifier &&
      this.lineConfig.debitIdentifier.trim()
    ) {
      const identifier = this.lineConfig.debitIdentifier.trim();
      if (!this.lineConfig.debitIdentifiers.includes(identifier)) {
        this.lineConfig.debitIdentifiers.push(identifier);
        this.lineConfig.debitIdentifier = ""; // Clear input
        this.onConfigChange();
      }
    }
  }

  removeDebitIdentifier(identifier: string) {
    this.lineConfig.debitIdentifiers = this.lineConfig.debitIdentifiers.filter(
      (id) => id !== identifier,
    );
    this.onConfigChange();
  }

  addCreditIdentifier() {
    if (
      this.lineConfig.creditIdentifier &&
      this.lineConfig.creditIdentifier.trim()
    ) {
      const identifier = this.lineConfig.creditIdentifier.trim();
      if (!this.lineConfig.creditIdentifiers.includes(identifier)) {
        this.lineConfig.creditIdentifiers.push(identifier);
        this.lineConfig.creditIdentifier = ""; // Clear input
        this.onConfigChange();
      }
    }
  }

  removeCreditIdentifier(identifier: string) {
    this.lineConfig.creditIdentifiers =
      this.lineConfig.creditIdentifiers.filter((id) => id !== identifier);
    this.onConfigChange();
  }

  onDebitIdentifierKeyPress(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      this.addDebitIdentifier();
    }
  }

  onCreditIdentifierKeyPress(event: KeyboardEvent) {
    if (event.key === "Enter") {
      event.preventDefault();
      this.addCreditIdentifier();
    }
  }

  // Toggle negative amounts checkbox
  onHasNegativeAmountsChange() {
    if (!this.lineConfig.hasNegativeAmounts) {
      // Reset to ignore when unchecked
      this.lineConfig.negativeAmountHandling = "ignore";
    }
    this.onConfigChange();
  }

  // Negative Amount Handling Change
  onNegativeAmountHandlingChange() {
    this.onConfigChange();
  }

  // Sync per-side methods when global identifier method changes
  onTranTypeIdentifierChange() {
    const method = this.lineConfig.tranTypeIdentifier;
    // Sync both per-side methods when global method changes
    if (method !== "static_type" && method !== "amount_columns") {
      this.lineConfig.debitIdentifierMethod = method;
      this.lineConfig.creditIdentifierMethod = method;
    }
    this.onConfigChange();
  }

  // Helper: match identifiers using the specified method
  private matchIdentifiers(
    identifiers: string[],
    method: string,
    row: any,
    line: string,
  ): boolean {
    if (!identifiers || identifiers.length === 0) return false;

    if (method === "column") {
      const value = (row["tranType"] || "").toUpperCase();
      return identifiers.some((id) => value.includes(id.toUpperCase()));
    }

    const testValue = line.toUpperCase();
    return identifiers.some((id) => {
      const idUpper = id.toUpperCase();
      switch (method) {
        case "contains":
          return testValue.includes(idUpper);
        case "starts_with":
          return testValue.startsWith(idUpper);
        case "ends_with":
          return testValue.endsWith(idUpper);
        case "regex":
          try {
            return new RegExp(id, "i").test(line);
          } catch {
            return false;
          }
        default:
          return testValue.includes(idUpper);
      }
    });
  }

  getNegativeHandlingLabel(): string {
    const option = this.NEGATIVE_AMOUNT_HANDLING_TYPES.find(
      (t) => t.value === this.lineConfig.negativeAmountHandling,
    );
    return option ? option.label : "";
  }

  getNegativeHandlingDescription(): string {
    const option = this.NEGATIVE_AMOUNT_HANDLING_TYPES.find(
      (t) => t.value === this.lineConfig.negativeAmountHandling,
    );
    return option ? option.description : "";
  }

  trackByFilterIndex(index: number, item: LineFilter): number {
    return item.id;
  }

  get activeLineFiltersCount(): number {
    return this.lineConfig.lineFilters.filter((f) => f.enabled).length;
  }

  get totalLineFiltersCount(): number {
    return this.lineConfig.lineFilters.length;
  }

  // Helper methods for Step 7 summary
  getMappedColumns() {
    return this.columnMappings.filter((col) => {
      if (this.basicConfig.parsingMethod === "xml") {
        return col.xmlPath && col.xmlPath.trim() !== "";
      } else if (this.isColumnIndexParsing()) {
        return col.colIndex !== null && col.colIndex !== undefined;
      } else if (this.basicConfig.parsingMethod === "fixed_width") {
        return (
          col.startPosition !== null &&
          col.startPosition !== undefined &&
          col.endPosition !== null &&
          col.endPosition !== undefined
        );
      }
      return false;
    });
  }

  getMappedColumnsCount(): number {
    return this.getMappedColumns().length;
  }

  /** Returns the set of colNames that are actively mapped in column mappings. Used to
   *  warn when a file-value binding targets the same field, which would overwrite it. */
  get mappedColumnNames(): Set<string> {
    return new Set(this.getMappedColumns().map((c) => c.colName).filter(Boolean));
  }

  /** Returns true if the given targetField is already used by another binding (index != selfIndex). */
  isBindingTargetDuplicate(targetField: string, selfIndex: number): boolean {
    return this.fileValueBindings.some(
      (b, i) => i !== selfIndex && b.targetField === targetField,
    );
  }

  runPreview() {
    // Allow running preview even with empty pipeline to clear RRN values
    // if (this.pipeline.length === 0) {
    //   this.snackBar.alertInfo('Please add at least one rule to the pipeline');
    //   return;
    // }

    // Ensure preview date is available
    const reconDate = this.previewDate || this.previewConfig.previewDate;
    if (!reconDate) {
      this.snackBar.alertError("Please select a preview date first");
      return;
    }

    this.runningPreview = true;

    // Build full configuration including the RRN pipeline
    const configData = this.buildConfigData();

    // Build params similar to loadPreview
    const params = new HttpParams()
      .set("reconType", this.fileTypeConfigForm.value.reconType)
      .set("fileType", this.fileTypeConfigForm.value.fileType)
      .set("mgtType", this.fileTypeConfigForm.value.mgtType)
      .set("reconDate", reconDate)
      .set("page", String(Math.max(0, this.currentPage - 1)))
      .set("size", String(this.pageSize))
      .set("searchValue", this.filterText)
      .set("previewId", this.previewId || "")
      .set("sort", this.sortKey)
      .set("direction", this.sortDir);

    this.service.previewRRNPipeline(configData, params).subscribe({
      next: (res: any) => {
        this.runningPreview = false;

        // Update previewId if backend returns a new one
        if (res.previewId) {
          this.previewId = res.previewId;
        }

        // Update table data with rows that include RRN
        if (res.rows && Array.isArray(res.rows)) {
          this.rows = res.rows;
        }

        // Update headers - backend should return headers including 'rrn' column
        if (res.headers && Array.isArray(res.headers)) {
          this.headers = res.headers;
        }
        this.previewQuality = res.aiReadQuality || null;

        // No longer need separate previewResults - RRN is in the row data
        const rrnIdx = this.headers.findIndex((h) => String(h).toLowerCase() === "rrn");
        const rows = Array.isArray(this.rows) ? this.rows : [];
        const missing = rrnIdx >= 0 && rows.length
          ? rows.filter((row) => !row[rrnIdx]).length
          : 0;
        if (missing > 0) {
          this.snackBar.alertInfo(
            `RRN extracted for ${rows.length - missing} of ${rows.length} rows on this page. ` +
            `${missing} row(s) still have no RRN — add one sample of each remaining row format to generate rules for them.`,
          );
        } else {
          this.snackBar.alertSuccess("RRN preview generated successfully");
        }
      },
      error: (err: any) => {
        this.runningPreview = false;
        this.snackBar.alertError("Failed to generate RRN preview: " +
          (err?.error?.message || err?.message || "Unknown error"));
      },
    });
  }

  // Convert preview header index back to configured column index
  private getConfiguredColIndex(previewIndex: number): number {
    // Find which column mapping corresponds to this preview header index
    const headerName = this.headers[previewIndex];
    const mapping = this.columnMappings.find(
      (c) => (c.header || c.colName) === headerName,
    );

    if (
      mapping &&
      mapping.colIndex !== null &&
      mapping.colIndex !== undefined
    ) {
      const configuredIndex =
        typeof mapping.colIndex === "string"
          ? parseInt(mapping.colIndex)
          : mapping.colIndex;
      return configuredIndex;
    }

    // Fallback to preview index if no mapping found
    return previewIndex;
  }

  // Convert configured colIndex back to preview index (reverse of getConfiguredColIndex)
  private getPreviewIndexFromConfigured(configuredColIndex: number): number {
    // Find the mapping with this configured colIndex
    const mapping = this.columnMappings.find((c) => {
      const colIdx =
        typeof c.colIndex === "string" ? parseInt(c.colIndex) : c.colIndex;
      return colIdx === configuredColIndex;
    });

    if (mapping) {
      // Find this mapping's header in the preview headers
      const headerName = mapping.header || mapping.colName;
      const previewIndex = this.headers.findIndex((h) => h === headerName);
      if (previewIndex >= 0) {
        return previewIndex;
      }
    }

    return configuredColIndex;
  }

  // Convert startPosition/endPosition to preview index for fixed_width
  private getPreviewIndexFromPositions(
    startPos: number | null,
    endPos: number | null,
  ): number {
    // Find the mapping with these positions
    const mapping = this.columnMappings.find(
      (c) => c.startPosition === startPos && c.endPosition === endPos,
    );

    if (mapping) {
      // Find this mapping in the preview headers
      const headerName = mapping.header || mapping.colName;
      const previewIndex = this.headers.findIndex((h) => h === headerName);
      if (previewIndex >= 0) {
        return previewIndex;
      }
    }

    // Fallback: find by array index in columnMappings
    const arrayIndex = this.columnMappings.findIndex(
      (c) => c.startPosition === startPos && c.endPosition === endPos,
    );

    return arrayIndex >= 0 ? arrayIndex : 0;
  }

  addOrUpdateRule() {
    const cols =
      this.newRule.type === "COMBINE"
        ? this.combineColsInput
          .split(",")
          .map((s) => parseInt(s.trim()))
          .filter((n) => !isNaN(n))
        : this.newRule.colIndexes;

    // Convert condition columns from preview indices to configured indices
    const configuredConditions = (this.newRule.conditions || []).map(
      (cond) => ({
        ...cond,
        col: this.getConfiguredColIndex(cond.col),
      }),
    );

    // Ensure start and len are numbers
    const start =
      this.newRule.start !== undefined && this.newRule.start !== null
        ? typeof this.newRule.start === "string"
          ? parseInt(this.newRule.start)
          : this.newRule.start
        : undefined;

    const len =
      this.newRule.len !== undefined && this.newRule.len !== null
        ? typeof this.newRule.len === "string"
          ? parseInt(this.newRule.len)
          : this.newRule.len
        : undefined;

    // Build the base rule object
    const rule: Rule = {
      ...this.newRule,
      name: this.newRule.name || `${this.newRule.type}-${Date.now() % 1000}`,
      start: start,
      len: len,
      substrStart: start, // Map to backend field name
      substrLen: len, // Map to backend field name
      colIndexes: cols,
      conditions: configuredConditions,
      conditionLogic: this.newRule.conditionLogic || "AND",
    } as Rule;

    // Add extraction fields based on parsing method
    this.applySourceBinding(rule, this.newRule.colIndex);

    if (this.editingIndex !== null) {
      // Replace the rule at the editing index
      this.pipeline[this.editingIndex] = rule;
      this.editingIndex = null;
    } else {
      rule.priorityOrder = this.pipeline.length + 1;
      this.pipeline.push(rule);
    }

    this.updatePriorities();

    this.clearForm();
    this.runPreview();
  }

  /** Binds a rule to its source (column index, fixed-width positions, or XML path). */
  private applySourceBinding(rule: Rule, selected: number | string | undefined | null): void {
    let configuredColIndex: number | undefined = undefined;
    let startPosition: number | null = null;
    let endPosition: number | null = null;

    if (selected !== undefined && selected !== null) {
      const previewIndex = typeof selected === "string" ? parseInt(selected) : selected;

      if (this.basicConfig.parsingMethod === "fixed_width") {
        const mapping = this.columnMappings[previewIndex];
        if (mapping) {
          startPosition = mapping.startPosition;
          endPosition = mapping.endPosition;
        } else {
          console.warn(
            `No column mapping found at index ${previewIndex} for fixed_width extraction`,
          );
        }
      } else {
        configuredColIndex = this.getConfiguredColIndex(previewIndex);
      }
    }

    if (this.isColumnIndexParsing()) {
      if (configuredColIndex !== undefined) {
        rule.colIndex = configuredColIndex;
      }
    } else if (this.basicConfig.parsingMethod === "fixed_width") {
      if (startPosition !== null) {
        rule.startPosition = startPosition;
      }
      if (endPosition !== null) {
        rule.endPosition = endPosition;
      }
    } else if (this.basicConfig.parsingMethod === "xml") {
      if (configuredColIndex !== undefined && configuredColIndex !== null) {
        const selectedColumn = this.columnMappings[configuredColIndex];
        if (selectedColumn) {
          let xmlPath = selectedColumn.xmlPath || "";
          let attributeName = null;

          if (
            selectedColumn.extractionType === "attribute" &&
            xmlPath.includes("@")
          ) {
            const parts = xmlPath.split("@");
            xmlPath = parts[0];
            attributeName = parts[1] || null;
          }

          rule.xmlPath = xmlPath;
          rule.attributeName = attributeName;
          rule.colIndex = configuredColIndex;
        }
      }
    }
  }

  clearForm() {
    this.newRule = {
      type: "DIRECT",
      name: "",
      conditions: [],
      conditionLogic: "AND",
      colIndex: undefined, // Don't auto-select, let user choose
    };
    this.combineColsInput = "";
    this.editingIndex = null;
  }

  edit(idx: number) {
    const rule = this.pipeline[idx];

    // Convert the rule's colIndex or positions back to preview index for the dropdown
    let previewColIndex: number | undefined = undefined;

    if (this.basicConfig.parsingMethod === "fixed_width") {
      // For fixed_width, convert startPosition/endPosition to preview index
      if (rule.startPosition !== undefined || rule.endPosition !== undefined) {
        previewColIndex = this.getPreviewIndexFromPositions(
          rule.startPosition ?? null,
          rule.endPosition ?? null,
        );
      }
    } else {
      // For delimited, convert configured colIndex to preview index
      if (rule.colIndex !== undefined) {
        previewColIndex = this.getPreviewIndexFromConfigured(rule.colIndex);
      }
    }

    // Convert condition columns from configured indices to preview indices
    const previewConditions = (rule.conditions || []).map((cond) => {
      // Find the preview index for this configured column
      const previewCol = this.getPreviewIndexFromConfigured(cond.col);
      return {
        ...cond,
        col: previewCol,
      };
    });

    this.newRule = {
      ...rule,
      colIndex: previewColIndex,
      conditions: previewConditions,
    };
    this.combineColsInput = this.newRule.colIndexes?.join(",") || "";
    this.editingIndex = idx;
  }

  remove(idx: number) {
    this.pipeline.splice(idx, 1);
    this.updatePriorities();
    this.runPreview();
  }

  moveUp(idx: number) {
    if (idx === 0) return;
    [this.pipeline[idx - 1], this.pipeline[idx]] = [
      this.pipeline[idx],
      this.pipeline[idx - 1],
    ];
    this.updatePriorities();
    this.runPreview();
  }

  moveDown(idx: number) {
    if (idx === this.pipeline.length - 1) return;
    [this.pipeline[idx + 1], this.pipeline[idx]] = [
      this.pipeline[idx],
      this.pipeline[idx + 1],
    ];
    this.updatePriorities();
    this.runPreview();
  }

  updatePriorities() {
    this.pipeline.forEach((rule, i) => {
      rule.priorityOrder = i + 1;
    });
  }

  // Export/Import rules removed - rules are now managed on backend
  // Balance extraction methods removed - now handled by backend API

  runRegex() {
    try {
      const re = new RegExp(this.regexInput, this.regexFlags);
      const matches = this.regexSample.match(re);
      const output = matches
        ? `<div class="text-green-700">Matched: <pre class="mt-1 p-2 bg-slate-50 rounded mono text-xs">${JSON.stringify(matches, null, 2)}</pre></div>`
        : '<div class="text-red-700">No matches</div>';
      this.regexOutput = this.sanitizer.bypassSecurityTrustHtml(output);
    } catch (err: any) {
      this.regexOutput = this.sanitizer.bypassSecurityTrustHtml(
        `<div class="text-red-600">Error: ${err.message}</div>`,
      );
    }
  }

  openRrnRegexAi(): void {
    this.showRrnRegexAi = true;
    this.rrnRegexAiError = "";
    this.rrnRegexAiCopied = false;
    this.rrnRegexAiOffer = null;
    this.rrnRegexAiLocalBuilding = false;
    this.rrnRegexAiSourceCol = undefined;
    this.rrnRegexAiPairs = [
      { value: "", expected: "" },
      { value: "", expected: "" },
    ];
  }

  addRrnRegexAiSample(): void {
    if (this.rrnRegexAiPairs.length >= this.rrnRegexAiMaxSamples) return;
    this.rrnRegexAiPairs = [...this.rrnRegexAiPairs, { value: "", expected: "" }];
    this.onRrnRegexAiSampleChange();
  }

  removeRrnRegexAiSample(index: number): void {
    if (this.rrnRegexAiPairs.length <= 1) {
      this.rrnRegexAiPairs = [{ value: "", expected: "" }];
    } else {
      this.rrnRegexAiPairs = this.rrnRegexAiPairs.filter((_, i) => i !== index);
    }
    this.onRrnRegexAiSampleChange();
  }

  onRrnRegexAiSampleChange(): void {
    this.rrnRegexAiResult = null;
    this.rrnRegexAiOffer = null;
    this.rrnRegexAiError = "";
    this.rrnRegexAiCopied = false;
  }

  get rrnRegexAiUsedCount(): number {
    return this.rrnRegexAiPairs.filter(
      (p) => (p.value || "").trim() && (p.expected || "").trim(),
    ).length;
  }

  private rrnRegexAiSamples(): { value: string; expected: string }[] | null {
    const rows = this.rrnRegexAiPairs
      .map((p, i) => ({ row: i + 1, value: (p.value || "").trim(), expected: (p.expected || "").trim() }))
      .filter((p) => p.value.length > 0 || p.expected.length > 0);

    if (!rows.length) {
      this.rrnRegexAiError = "Add at least one sample column value and its expected RRN.";
      return null;
    }
    const incomplete = rows.find((p) => !p.value.length || !p.expected.length);
    if (incomplete) {
      this.rrnRegexAiError = `Transaction ${incomplete.row} needs both a sample column value and its expected RRN.`;
      return null;
    }
    return rows.map((p) => ({ value: p.value, expected: p.expected }));
  }

  generateRrnRegex(): void {
    if (this.rrnRegexAiGenerating || this.rrnRegexAiLocalBuilding) return;

    const samples = this.rrnRegexAiSamples();
    if (!samples) return;

    this.rrnRegexAiGenerating = true;
    this.rrnRegexAiError = "";
    this.rrnRegexAiResult = null;
    this.rrnRegexAiOffer = null;
    this.rrnRegexAiCopied = false;

    this.service.generateRrnRegex({ samples }).subscribe({
      next: (res: any) => {
        this.rrnRegexAiGenerating = false;
        if (res?.regex) {
          this.rrnRegexAiResult = res;
          return;
        }
        if (res?.localAvailable) {
          this.rrnRegexAiOffer = res;
          return;
        }
        this.rrnRegexAiError =
          res?.message || res?.notice || "The model did not return a regex. Please try again.";
      },
      error: (err: any) => {
        this.rrnRegexAiGenerating = false;
        const status = err?.status;
        const detail = err?.error?.message || err?.message || "";
        if (status === 502 || status === 504 || status === 0) {
          this.rrnRegexAiOffer = {
            error: true,
            notice:
              "The AI request did not complete" + (detail ? `: ${detail}` : ".") +
              " Nothing was generated. You can build a pattern locally from these samples — it is checked against all of them.",
          };
          return;
        }
        this.rrnRegexAiError = detail || "Regex generation failed. Please try again.";
      },
    });
  }

  generateRrnRegexLocal(): void {
    if (this.rrnRegexAiLocalBuilding || this.rrnRegexAiGenerating) return;

    const samples = this.rrnRegexAiSamples();
    if (!samples) return;

    this.rrnRegexAiLocalBuilding = true;
    this.rrnRegexAiError = "";

    this.service.generateRrnRegexLocal({ samples }).subscribe({
      next: (res: any) => {
        this.rrnRegexAiLocalBuilding = false;
        if (!res?.regex) {
          this.rrnRegexAiError =
            res?.message || "No pattern could be built that passes every sample.";
          return;
        }
        this.rrnRegexAiOffer = null;
        this.rrnRegexAiResult = res;
      },
      error: (err: any) => {
        this.rrnRegexAiLocalBuilding = false;
        this.rrnRegexAiError =
          err?.error?.message || err?.message || "Local generation failed. Please try again.";
      },
    });
  }

  useRrnRegexInRule(): void {
    const result = this.rrnRegexAiResult;
    if (!result) return;
    if (this.rrnRegexAiSourceCol === undefined || this.rrnRegexAiSourceCol === null) {
      this.rrnRegexAiError = "Choose the source column this regex reads from, then use it in a rule.";
      return;
    }

    const regexes = (
      result.patterns?.length
        ? result.patterns.map((p) => p.regex)
        : [result.regex]
    ).filter((r): r is string => !!r);
    const inPipeline = new Set(
      this.pipeline
        .filter((r) => r.type === "REGEX" && !!r.regex)
        .map((r) => r.regex as string),
    );
    const unique = Array.from(new Set(regexes)).filter((r) => !inPipeline.has(r));
    if (!unique.length) {
      this.rrnRegexAiError = "That regex is already in the pipeline.";
      return;
    }

    const column = this.mappedColumnsForRRN.find((c) => c.index === this.rrnRegexAiSourceCol);
    const suffix = column?.name ? ` · ${column.name}` : "";

    unique.forEach((regex, i) => {
      const rule = {
        type: "REGEX",
        name: unique.length > 1 ? `AI RRN ${i + 1}${suffix}` : `AI RRN${suffix}`,
        regex,
        captureGroup: 1,
        flags: "",
        conditions: [],
        conditionLogic: "AND",
        priorityOrder: this.pipeline.length + 1,
      } as Rule;

      this.applySourceBinding(rule, this.rrnRegexAiSourceCol);
      this.pipeline.push(rule);
    });

    this.updatePriorities();
    this.rrnRegexAiError = "";
    this.showRrnRegexAi = false;
    this.runPreview();
  }

  copyRrnRegex(): void {
    const result = this.rrnRegexAiResult;
    if (!result) return;
    const regexes = result.patterns?.length
      ? result.patterns.map((p) => p.regex).filter(Boolean)
      : [result.regex];
    const text = regexes.join("\n");
    if (!text) return;
    const done = () => {
      this.rrnRegexAiCopied = true;
      setTimeout(() => (this.rrnRegexAiCopied = false), 2000);
    };
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => this.copyRrnRegexFallback(text, done));
    } else {
      this.copyRrnRegexFallback(text, done);
    }
  }

  private copyRrnRegexFallback(text: string, done: () => void): void {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    try {
      document.execCommand("copy");
      done();
    } catch {
      this.snackBar.alertError("Could not copy the regex");
    }
    document.body.removeChild(el);
  }

  // ========== Balance Extraction Methods removed - now handled by backend API ==========

  previewBalances(): void {
    this.balancePreview.errors = [];

    if (!this.balanceConfig.enabled) {
      this.balancePreview.status = "FAILED";
      this.balancePreview.errors.push("Balance extraction is disabled");
      return;
    }

    // For XML parsing method, use client-side extraction
    if (this.basicConfig.parsingMethod === "xml") {
      this.previewXMLBalances();
      return;
    }

    // For delimited/fixed_width, use backend API
    const reconDate = this.previewDate || this.previewConfig.previewDate;
    if (!reconDate) {
      this.snackBar.alertError("Please select a preview date first");
      return;
    }

    const usesDatabaseQuery =
      (this.balanceConfig.openingBalanceRule?.enabled &&
        this.balanceConfig.openingBalanceRule?.sourceType === "DATABASE_QUERY") ||
      (this.balanceConfig.closingBalanceRule?.enabled &&
        this.balanceConfig.closingBalanceRule?.sourceType === "DATABASE_QUERY");
    if (usesDatabaseQuery && !this.basicConfig.glMaintenanceId) {
      this.snackBar.alertError(
        "Select a GL Maintenance record before previewing a Database Query balance rule",
      );
      return;
    }

    // Validate balance sheet index for Excel files
    if (this.isExcelFileType()) {
      const bsi = this.balanceConfig.balanceSheetIndex;
      if (bsi === null || bsi === undefined || (bsi as any) === "") {
        this.balancePreview.status = "FAILED";
        this.balancePreview.errors.push(
          "Balance sheet index is required for Excel files. Enter 0 for the first sheet, 1 for the second, etc.",
        );
        this.snackBar.alertError("Balance sheet index is required for Excel files");
        return;
      }
      if (bsi < 0) {
        this.balancePreview.status = "FAILED";
        this.balancePreview.errors.push(
          `Balance sheet index must be 0 or greater (got ${bsi}). Use 0 for the first sheet, 1 for the second, etc.`,
        );
        this.snackBar.alertError("Balance sheet index must be 0 or greater");
        return;
      }
    }

    const configData = this.buildConfigData();

    const params = new HttpParams()
      .set("reconType", this.fileTypeConfigForm.value.reconType)
      .set("fileType", this.fileTypeConfigForm.value.fileType)
      .set("mgtType", this.fileTypeConfigForm.value.mgtType)
      .set("reconDate", reconDate)
      .set("previewId", this.previewId || "");

    this.balanceExtractionLoading = true;
    this.service.previewBalance(configData, params).subscribe({
      next: (res: any) => {
        this.balanceExtractionLoading = false;
        if (res.previewId) {
          this.previewId = res.previewId;
        }

        // Handle multi-balance mode response
        if (res.multiBalanceMode) {
          this.balancePreview.multiBalanceMode = true;
          this.balancePreview.balancesList = res.balancesList || [];
          this.balancePreview.status = res.status || (this.balancePreview.balancesList.length > 0 ? "SUCCESS" : "FAILED");
          this.balancePreview.errors = res.errors || [];
          this.balancePreview.openingBalance = null;
          this.balancePreview.closingBalance = null;
          this.balancePreview.openingSource = "";
          this.balancePreview.closingSource = "";

          this.snackBar.alertSuccess(`Multi-balance preview: ${this.balancePreview.balancesList.length} entries extracted`);
          return;
        }

        // Single-balance mode response (existing logic)
        this.balancePreview.multiBalanceMode = false;
        this.balancePreview.balancesList = undefined;

        if (res.openingBalance !== undefined) {
          this.balancePreview.openingBalance = res.openingBalance;
          this.balancePreview.openingSource =
            res.openingSource ||
            this.getBalanceSource(this.balanceConfig.openingBalanceRule);
        } else {
          this.balancePreview.openingBalance = null;
          this.balancePreview.openingSource = "Not configured";
        }

        if (res.closingBalance !== undefined) {
          this.balancePreview.closingBalance = res.closingBalance;
          this.balancePreview.closingSource =
            res.closingSource ||
            this.getBalanceSource(this.balanceConfig.closingBalanceRule);
        } else {
          this.balancePreview.closingBalance = null;
          this.balancePreview.closingSource = "Not configured";
        }

        if (res.errors && Array.isArray(res.errors)) {
          this.balancePreview.errors = res.errors;
        } else {
          this.balancePreview.errors = [];
        }

        const hasOpening =
          !this.balanceConfig.openingBalanceRule?.enabled ||
          this.balancePreview.openingBalance !== null;
        const hasClosing =
          !this.balanceConfig.closingBalanceRule?.enabled ||
          this.balancePreview.closingBalance !== null;

        if (hasOpening && hasClosing) {
          this.balancePreview.status = "SUCCESS";
        } else if (hasOpening || hasClosing) {
          this.balancePreview.status = "PARTIAL";
        } else {
          this.balancePreview.status = "FAILED";
        }

        this.snackBar.alertSuccess("Balance preview generated successfully");
      },
      error: (err: any) => {
        this.balanceExtractionLoading = false;
        this.balancePreview.status = "FAILED";
        this.balancePreview.errors = [
          err?.error?.message || err?.message || "Failed to extract balance",
        ];
        this.snackBar.alertError("Failed to generate balance preview: " +
          (err?.error?.message || err?.message || "Unknown error"));
      },
    });
  }

  /**
   * Preview XML balances client-side
   */
  private previewXMLBalances(): void {
    this.balancePreview.errors = [];

    // Extract opening balance
    if (this.balanceConfig.openingBalanceRule?.enabled) {
      if (
        this.balanceConfig.openingBalanceRule.extractionMethod ===
        "XML_EXTRACTION"
      ) {
        const openingBalance = this.extractXMLBalance(
          this.balanceConfig.openingBalanceRule,
        );
        this.balancePreview.openingBalance = openingBalance;
        this.balancePreview.openingSource = this.getBalanceSource(
          this.balanceConfig.openingBalanceRule,
        );

        if (openingBalance === null) {
          this.balancePreview.errors.push(
            "Failed to extract opening balance - check XML path and condition",
          );
        }
      } else {
        this.balancePreview.errors.push(
          "Opening balance: Only XML_EXTRACTION method is supported for XML files",
        );
      }
    } else {
      this.balancePreview.openingBalance = null;
      this.balancePreview.openingSource = "Not enabled";
    }

    // Extract closing balance
    if (this.balanceConfig.closingBalanceRule?.enabled) {
      if (
        this.balanceConfig.closingBalanceRule.extractionMethod ===
        "XML_EXTRACTION"
      ) {
        const closingBalance = this.extractXMLBalance(
          this.balanceConfig.closingBalanceRule,
        );
        this.balancePreview.closingBalance = closingBalance;
        this.balancePreview.closingSource = this.getBalanceSource(
          this.balanceConfig.closingBalanceRule,
        );

        if (closingBalance === null) {
          this.balancePreview.errors.push(
            "Failed to extract closing balance - check XML path and condition",
          );
        }
      } else {
        this.balancePreview.errors.push(
          "Closing balance: Only XML_EXTRACTION method is supported for XML files",
        );
      }
    } else {
      this.balancePreview.closingBalance = null;
      this.balancePreview.closingSource = "Not enabled";
    }

    // Determine status
    const hasOpening =
      !this.balanceConfig.openingBalanceRule?.enabled ||
      this.balancePreview.openingBalance !== null;
    const hasClosing =
      !this.balanceConfig.closingBalanceRule?.enabled ||
      this.balancePreview.closingBalance !== null;

    if (hasOpening && hasClosing) {
      this.balancePreview.status = "SUCCESS";
      this.snackBar.alertSuccess("XML balance extraction successful");
    } else if (hasOpening || hasClosing) {
      this.balancePreview.status = "PARTIAL";
      this.snackBar.alertInfo("Partial balance extraction - check configuration");
    } else {
      this.balancePreview.status = "FAILED";
      this.snackBar.alertError("Balance extraction failed - check XML paths");
    }
  }

  getBalanceSource(rule: BalanceRule): string {
    // Check source type first
    if (rule.sourceType === "DATABASE_QUERY") {
      return `Database Query: ${rule.queryType || "Custom"}`;
    }

    if (rule.sourceType === "CALCULATED" && rule.calculationConfig) {
      const config = rule.calculationConfig;
      const openingSource =
        config.openingBalanceSource === "opening_rule"
          ? "Opening Balance Rule"
          : config.openingBalanceSource === "static_value"
            ? `Static Value (${config.staticOpeningValue ?? "0"})`
            : "Database Query";
      const filterStatus = config.applyTransactionFiltering
        ? `with ${config.transactionFilters.length} filter(s)`
        : "all transactions";
      return `Calculated from ${openingSource} + transactions (${filterStatus})`;
    }

    // FILE_EXTRACTION methods
    if (!rule.extractionMethod) {
      return "Not configured";
    }

    switch (rule.extractionMethod) {
      case "RUNNING_BALANCE":
        return `Running balance from column ${rule.balanceColumnIndex}`;
      case "STATIC_VALUE":
        return `Static value at ${rule.staticRowPosition} row, column ${rule.staticColumnIndex}`;
      case "ROW_IDENTIFIER":
        return `Row containing "${rule.identifierValue}" in column ${rule.identifierColumnIndex}`;
      case "CALCULATION":
        return `Calculation: ${rule.calculationExpression}`;
      case "REGEX_EXTRACTION":
        return `Regex pattern "${rule.regexPattern}" from column ${rule.regexColumnIndex}`;
      case "XML_EXTRACTION":
        return `XML path: ${rule.xmlRecordPath} → ${rule.xmlValuePath}${rule.xmlConditionValue ? ` (where ${rule.xmlConditionPath} = ${rule.xmlConditionValue})` : ""}`;
      default:
        return "Unknown";
    }
  }

  testBalanceRegex(): void {
    try {
      const re = new RegExp(this.balanceRegexInput, this.balanceRegexFlags);
      const matches = this.balanceRegexSample.match(re);
      const output = matches
        ? `<div class="text-green-700">Matched: <pre class="mt-1 p-2 bg-slate-50 rounded mono text-xs">${JSON.stringify(matches, null, 2)}</pre></div>`
        : '<div class="text-red-700">No matches</div>';
      this.balanceRegexOutput = this.sanitizer.bypassSecurityTrustHtml(output);
    } catch (err: any) {
      this.balanceRegexOutput = this.sanitizer.bypassSecurityTrustHtml(
        `<div class="text-red-600">Error: ${err.message}</div>`,
      );
    }
  }

  /**
   * Helper method to update calculation columns from comma-separated input
   * Used for closing balance calculation columns
   */
  updateClosingCalculationColumns(event: Event): void {
    const input = (event.target as HTMLInputElement).value;
    this.balanceConfig.closingBalanceRule.calculationColumns = input
      .split(",")
      .map((s) => parseInt(s.trim()))
      .filter((n) => !isNaN(n));
  }

  /**
   * Helper method to update calculation columns from comma-separated input
   * Used for opening balance calculation columns
   */
  updateOpeningCalculationColumns(event: Event): void {
    const input = (event.target as HTMLInputElement).value;
    this.balanceConfig.openingBalanceRule.calculationColumns = input
      .split(",")
      .map((s) => parseInt(s.trim()))
      .filter((n) => !isNaN(n));
  }

  /**
   * Add a new condition to closing balance conditional filtering
   */
  addClosingBalanceCondition(): void {
    if (!this.balanceConfig.closingBalanceRule.conditions) {
      this.balanceConfig.closingBalanceRule.conditions = [];
    }
    this.balanceConfig.closingBalanceRule.conditions.push({
      columnIndex: 0,
      matchType: "EQUALS",
      value: "",
    });
  }

  /**
   * Remove a condition from closing balance conditional filtering
   */
  removeClosingBalanceCondition(index: number): void {
    if (this.balanceConfig.closingBalanceRule.conditions) {
      this.balanceConfig.closingBalanceRule.conditions.splice(index, 1);
    }
  }

  /**
   * Add a new condition to opening balance conditional filtering
   */
  addOpeningBalanceCondition(): void {
    if (!this.balanceConfig.openingBalanceRule.conditions) {
      this.balanceConfig.openingBalanceRule.conditions = [];
    }
    this.balanceConfig.openingBalanceRule.conditions.push({
      columnIndex: 0,
      matchType: "EQUALS",
      value: "",
    });
  }

  /**
   * Remove a condition from opening balance conditional filtering
   */
  removeOpeningBalanceCondition(index: number): void {
    if (this.balanceConfig.openingBalanceRule.conditions) {
      this.balanceConfig.openingBalanceRule.conditions.splice(index, 1);
    }
  }

  /**
   * Handle match type change for closing balance conditions
   * Clear irrelevant fields when switching between match types
   */
  onClosingBalanceConditionMatchTypeChange(condition: BalanceCondition): void {
    // Clear value field for types that don't need it
    if (
      condition.matchType === "IS_EMPTY" ||
      condition.matchType === "IS_NOT_EMPTY"
    ) {
      condition.value = undefined;
      condition.regexPattern = undefined;
      condition.regexFlags = undefined;
    }
    // Clear regex fields for non-regex types
    else if (condition.matchType !== "REGEX") {
      condition.regexPattern = undefined;
      condition.regexFlags = undefined;
      // Ensure value field exists for other types
      if (!condition.value) {
        condition.value = "";
      }
    }
    // Clear value field for regex type
    else if (condition.matchType === "REGEX") {
      condition.value = undefined;
      // Ensure regex fields exist
      if (!condition.regexPattern) {
        condition.regexPattern = "";
      }
    }
  }

  /**
   * Handle match type change for opening balance conditions
   * Clear irrelevant fields when switching between match types
   */
  onOpeningBalanceConditionMatchTypeChange(condition: BalanceCondition): void {
    // Clear value field for types that don't need it
    if (
      condition.matchType === "IS_EMPTY" ||
      condition.matchType === "IS_NOT_EMPTY"
    ) {
      condition.value = undefined;
      condition.regexPattern = undefined;
      condition.regexFlags = undefined;
    }
    // Clear regex fields for non-regex types
    else if (condition.matchType !== "REGEX") {
      condition.regexPattern = undefined;
      condition.regexFlags = undefined;
      // Ensure value field exists for other types
      if (!condition.value) {
        condition.value = "";
      }
    }
    // Clear value field for regex type
    else if (condition.matchType === "REGEX") {
      condition.value = undefined;
      // Ensure regex fields exist
      if (!condition.regexPattern) {
        condition.regexPattern = "";
      }
    }
  }

  /**
   * Handle extraction method change for closing balance
   * Clear method-specific fields when switching extraction methods
   */
  onClosingBalanceExtractionMethodChange(): void {
    const rule = this.balanceConfig.closingBalanceRule;

    // Clear all method-specific fields first
    // RUNNING_BALANCE fields
    if (rule.extractionMethod !== "RUNNING_BALANCE") {
      rule.balanceColumnIndex = undefined;
      rule.useConditionalFiltering = false;
      rule.conditions = [];
    }

    // STATIC_VALUE fields
    if (rule.extractionMethod !== "STATIC_VALUE") {
      rule.staticColumnIndex = undefined;
      rule.staticRowNumber = undefined;
    }

    // ROW_IDENTIFIER fields
    if (rule.extractionMethod !== "ROW_IDENTIFIER") {
      rule.identifierColumnIndex = undefined;
      rule.identifierValue = undefined;
      rule.identifierMatchType = undefined;
      rule.valueColumnIndex = undefined;
    }

    // REGEX_EXTRACTION fields
    if (rule.extractionMethod !== "REGEX_EXTRACTION") {
      rule.regexPattern = undefined;
      rule.regexFlags = undefined;
      rule.regexColumnIndex = undefined;
      rule.regexCaptureGroup = undefined;
    }

    // CALCULATION fields
    if (rule.extractionMethod !== "CALCULATION") {
      rule.calculationExpression = undefined;
      rule.calculationColumns = undefined;
    }

    // XML_EXTRACTION fields
    if (rule.extractionMethod !== "XML_EXTRACTION") {
      rule.xmlRecordPath = undefined;
      rule.xmlValuePath = undefined;
      rule.xmlConditionPath = undefined;
      rule.xmlConditionValue = undefined;
    }
  }

  /**
   * Handle extraction method change for opening balance
   * Clear method-specific fields when switching extraction methods
   */
  onOpeningBalanceExtractionMethodChange(): void {
    const rule = this.balanceConfig.openingBalanceRule;

    // Clear all method-specific fields first
    // RUNNING_BALANCE fields
    if (rule.extractionMethod !== "RUNNING_BALANCE") {
      rule.balanceColumnIndex = undefined;
      rule.useConditionalFiltering = false;
      rule.conditions = [];
    }

    // STATIC_VALUE fields
    if (rule.extractionMethod !== "STATIC_VALUE") {
      rule.staticColumnIndex = undefined;
      rule.staticRowNumber = undefined;
    }

    // ROW_IDENTIFIER fields
    if (rule.extractionMethod !== "ROW_IDENTIFIER") {
      rule.identifierColumnIndex = undefined;
      rule.identifierValue = undefined;
      rule.identifierMatchType = undefined;
      rule.valueColumnIndex = undefined;
    }

    // REGEX_EXTRACTION fields
    if (rule.extractionMethod !== "REGEX_EXTRACTION") {
      rule.regexPattern = undefined;
      rule.regexFlags = undefined;
      rule.regexColumnIndex = undefined;
      rule.regexCaptureGroup = undefined;
    }

    // CALCULATION fields
    if (rule.extractionMethod !== "CALCULATION") {
      rule.calculationExpression = undefined;
      rule.calculationColumns = undefined;
    }

    // XML_EXTRACTION fields
    if (rule.extractionMethod !== "XML_EXTRACTION") {
      rule.xmlRecordPath = undefined;
      rule.xmlValuePath = undefined;
      rule.xmlConditionPath = undefined;
      rule.xmlConditionValue = undefined;
    }
  }

  /**
   * Handle balance extraction toggle
   * Clear all balance config when disabled
   */
  onBalanceExtractionToggle(enabled: boolean): void {
    if (!enabled) {
      // Reset preview
      this.balancePreview = {
        openingBalance: null,
        closingBalance: null,
        openingSource: "",
        closingSource: "",
        status: "FAILED",
        errors: [],
      };
    }
  }

  /**
   * Handle verification amount mode toggle.
   * Clears the fields of the non-selected mode.
   */
  onVerificationAmountModeChange(mode: 'split' | 'signed'): void {
    if (!this.balanceConfig.closingBalanceRule) return;
    if (mode === 'split') {
      // Clear signed fields
      this.balanceConfig.closingBalanceRule.verificationAmountColIndex = null;
      this.balanceConfig.closingBalanceRule.verificationTranTypeColIndex = null;
    } else {
      // Clear split fields
      this.balanceConfig.closingBalanceRule.verificationDebitColIndex = null;
      this.balanceConfig.closingBalanceRule.verificationCreditColIndex = null;
    }
  }

  /**
   * Handle multi-balance mode toggle.
   * When switching to multi-balance mode, clear single-balance rules.
   * When switching back, clear multi-balance fields and restore default rules.
   */
  onMultiBalanceModeChange(): void {
    if (this.balanceConfig.multiBalanceMode) {
      // Set sensible defaults for multi-balance
      if (this.balanceConfig.multiBalanceSkipHeaderRows == null) {
        this.balanceConfig.multiBalanceSkipHeaderRows = 1;
      }
      if (this.balanceConfig.multiBalanceIdentifierCol == null) {
        this.balanceConfig.multiBalanceIdentifierCol = 0;
      }
    } else {
      // Clear multi-balance fields when switching back to single mode
      this.balanceConfig.multiBalanceIdentifierCol = null;
      this.balanceConfig.multiBalanceOpeningCol = null;
      this.balanceConfig.multiBalanceClosingCol = null;
      this.balanceConfig.multiBalanceSkipHeaderRows = 1;
    }
    this.triggerAutosave();
  }

  /**
   * Handle closing balance rule toggle
   * Clear all closing balance fields when disabled
   */
  onClosingBalanceRuleToggle(enabled: boolean): void {
    if (!enabled) {
      const rule = this.balanceConfig.closingBalanceRule;
      // Clear all method-specific fields
      rule.balanceColumnIndex = undefined;
      rule.useConditionalFiltering = false;
      rule.searchDirection = "LAST";
      rule.conditionLogic = "AND";
      rule.conditions = [];
      rule.staticColumnIndex = undefined;
      rule.staticRowNumber = undefined;
      rule.staticRowPosition = "LAST";
      rule.identifierColumnIndex = undefined;
      rule.identifierValue = undefined;
      rule.identifierMatchType = undefined;
      rule.valueColumnIndex = undefined;
      rule.calculationExpression = undefined;
      rule.calculationColumns = [];
      rule.regexPattern = undefined;
      rule.regexFlags = undefined;
      rule.regexColumnIndex = undefined;
      rule.regexCaptureGroup = 1;
      rule.xmlRecordPath = "";
      rule.xmlValuePath = "Amt";
      rule.xmlConditionPath = "Tp.CdOrPrtry.Cd";
      rule.xmlConditionValue = "CLBD";
      rule.fallbackValue = undefined;
      rule.description = undefined;
    }
  }

  /**
   * Handle source type change for closing balance
   * Clear source-specific fields when switching
   */
  onClosingBalanceSourceTypeChange(): void {
    const rule = this.balanceConfig.closingBalanceRule;

    // Clear ALL fields from other source types, then set defaults for the selected one

    // Clear DATABASE_QUERY fields
    if (rule.sourceType !== "DATABASE_QUERY") {
      rule.databaseQuery = undefined;
      rule.queryType = undefined;
      rule.queryParameters = {};
    }

    // Clear ALL FILE_EXTRACTION fields
    if (rule.sourceType !== "FILE_EXTRACTION") {
      rule.extractionMethod = undefined;
      rule.balanceColumnIndex = undefined;
      rule.useConditionalFiltering = false;
      rule.searchDirection = undefined;
      rule.conditionLogic = undefined;
      rule.conditions = [];
      rule.staticColumnIndex = undefined;
      rule.staticRowPosition = undefined;
      rule.staticRowNumber = undefined;
      rule.identifierColumnIndex = undefined;
      rule.identifierValue = undefined;
      rule.identifierMatchType = undefined;
      rule.valueColumnIndex = undefined;
      rule.calculationExpression = undefined;
      rule.calculationColumns = undefined;
      rule.regexPattern = undefined;
      rule.regexFlags = undefined;
      rule.regexColumnIndex = undefined;
      rule.regexCaptureGroup = undefined;
      rule.xmlRecordPath = undefined;
      rule.xmlValuePath = undefined;
      rule.xmlConditionPath = undefined;
      rule.xmlConditionValue = undefined;
    }

    // Clear CALCULATED fields
    if (rule.sourceType !== "CALCULATED") {
      rule.calculationConfig = undefined;
    }

    // Set defaults based on new source type
    if (rule.sourceType === "DATABASE_QUERY") {
      rule.extractionMethod = "DATABASE_QUERY_BALANCE";
      rule.queryType = "closing_balance_yesterday";
      rule.queryParameters = { sourceType: "SOURCE", reconDateOffset: -1 };
      rule.databaseQuery = this.buildAutoQuery("closing_balance_yesterday");
    } else if (rule.sourceType === "FILE_EXTRACTION") {
      rule.extractionMethod = "RUNNING_BALANCE";
      rule.searchDirection = "LAST";
      rule.conditionLogic = "AND";
      rule.staticRowPosition = "LAST";
      rule.identifierMatchType = "CONTAINS";
      rule.regexCaptureGroup = 1;
    } else if (rule.sourceType === "CALCULATED") {
      rule.extractionMethod = "CALCULATE_FROM_TRANSACTIONS";
      rule.calculationConfig = {
        useOpeningBalance: true,
        openingBalanceSource: "opening_rule",
        staticOpeningValue: "0",
        openingBalanceQuery: { query: "", parameters: {} },
        applyTransactionFiltering: false,
        transactionFilters: [],
        filterLogic: "AND",
        debitOperation: "SUBTRACT",
        creditOperation: "ADD",
        includeAllTransactions: true,
        tranTypeSource: "use_step2_config",
      };
    }
  }

  /**
   * Handle source type change for opening balance
   * Clear source-specific fields when switching
   */
  onOpeningBalanceSourceTypeChange(): void {
    const rule = this.balanceConfig.openingBalanceRule;

    // Clear ALL fields from other source types, then set defaults for the selected one

    // Clear DATABASE_QUERY fields
    if (rule.sourceType !== "DATABASE_QUERY") {
      rule.databaseQuery = undefined;
      rule.queryType = undefined;
      rule.queryParameters = {};
    }

    // Clear ALL FILE_EXTRACTION fields
    if (rule.sourceType !== "FILE_EXTRACTION") {
      rule.extractionMethod = undefined;
      rule.balanceColumnIndex = undefined;
      rule.useConditionalFiltering = false;
      rule.searchDirection = undefined;
      rule.conditionLogic = undefined;
      rule.conditions = [];
      rule.staticColumnIndex = undefined;
      rule.staticRowPosition = undefined;
      rule.staticRowNumber = undefined;
      rule.identifierColumnIndex = undefined;
      rule.identifierValue = undefined;
      rule.identifierMatchType = undefined;
      rule.valueColumnIndex = undefined;
      rule.calculationExpression = undefined;
      rule.calculationColumns = undefined;
      rule.regexPattern = undefined;
      rule.regexFlags = undefined;
      rule.regexColumnIndex = undefined;
      rule.regexCaptureGroup = undefined;
      rule.xmlRecordPath = undefined;
      rule.xmlValuePath = undefined;
      rule.xmlConditionPath = undefined;
      rule.xmlConditionValue = undefined;
    }

    // Set defaults based on new source type
    if (rule.sourceType === "DATABASE_QUERY") {
      rule.extractionMethod = "DATABASE_QUERY_BALANCE";
      rule.queryType = "opening_balance_today";
      rule.queryParameters = { sourceType: "SOURCE", reconDateOffset: 0 };
      rule.databaseQuery = this.buildAutoQuery("opening_balance_today");
    } else if (rule.sourceType === "FILE_EXTRACTION") {
      rule.extractionMethod = "RUNNING_BALANCE";
      rule.searchDirection = "FIRST";
      rule.conditionLogic = "AND";
      rule.staticRowPosition = "FIRST";
      rule.identifierMatchType = "CONTAINS";
      rule.regexCaptureGroup = 1;
    }
  }

  /**
   * Handle queryType change for DATABASE_QUERY balance rules.
   * Auto-sets reconDateOffset and auto-generates the SQL for preset types.
   * For 'custom', clears the query so the user writes their own.
   */
  onQueryTypeChange(rule: BalanceRule): void {
    if (!rule.queryParameters) {
      rule.queryParameters = {};
    }
    if (rule.queryType === "opening_balance_today") {
      rule.queryParameters["reconDateOffset"] = 0;
      rule.databaseQuery = this.buildAutoQuery(rule.queryType);
    } else if (rule.queryType === "closing_balance_yesterday") {
      rule.queryParameters["reconDateOffset"] = -1;
      rule.databaseQuery = this.buildAutoQuery(rule.queryType);
    } else if (rule.queryType === "custom") {
      // Clear so user writes their own; preserve offset as-is
      rule.databaseQuery = "";
    }
  }

  /**
   * Returns the auto-generated SQL for a preset queryType.
   * Uses the gl_balance table with :glMaintenanceId, :sourceType and :reconDate named params.
   */
  buildAutoQuery(
    queryType:
      | "opening_balance_today"
      | "closing_balance_yesterday"
      | "custom"
      | undefined,
  ): string {
    switch (queryType) {
      case "opening_balance_today":
        return "SELECT opening_balance FROM gl_balance WHERE gl_maintenance_id = :glMaintenanceId AND source_type = :sourceType AND DATE(recon_date) = :reconDate";
      case "closing_balance_yesterday":
        return "SELECT closing_balance FROM gl_balance WHERE gl_maintenance_id = :glMaintenanceId AND source_type = :sourceType AND DATE(recon_date) = :reconDate";
      default:
        return "";
    }
  }

  /**
   * Resolves a test date string by applying reconDateOffset (in days).
   * Returns the final date that will be passed as :reconDate to the SQL query.
   */
  resolveQueryDate(
    dateStr: string | undefined | null,
    offset: number | string,
  ): string {
    if (!dateStr) return "(pick a test date)";
    // Parse date components to avoid timezone issues
    const [year, month, day] = dateStr.split("-").map(Number);
    const d = new Date(year, month - 1, day); // month is 0-indexed in JS
    d.setDate(d.getDate() + Number(offset ?? 0));
    // Format manually to avoid toISOString() UTC conversion
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  /**
   * ======== Transaction Filter Management Methods ========
   */

  /**
   * Add a new transaction filter
   */
  addTransactionFilter(): void {
    if (!this.balanceConfig.closingBalanceRule?.calculationConfig) {
      return;
    }

    // Guard: ensure transactionFilters array always exists
    if (
      !this.balanceConfig.closingBalanceRule.calculationConfig
        .transactionFilters
    ) {
      this.balanceConfig.closingBalanceRule.calculationConfig.transactionFilters =
        [];
    }

    const filters =
      this.balanceConfig.closingBalanceRule.calculationConfig
        .transactionFilters;
    const newId =
      filters.length > 0 ? Math.max(...filters.map((f) => f.id)) + 1 : 1;

    filters.push({
      id: newId,
      type: "contains",
      value: "",
      enabled: true,
      priority: filters.length + 1,
      applyTo: "entire_line",
      action: "INCLUDE",
      negate: false,
      logicOperator: "AND",
      caseSensitive: false,
      description: "",
    });
  }

  /**
   * Remove a transaction filter
   */
  removeTransactionFilter(id: number): void {
    if (!this.balanceConfig.closingBalanceRule?.calculationConfig) {
      return;
    }

    const filters =
      this.balanceConfig.closingBalanceRule.calculationConfig
        .transactionFilters;
    const index = filters.findIndex((f) => f.id === id);

    if (index !== -1) {
      filters.splice(index, 1);
      // Reassign priorities
      filters.forEach((f, i) => (f.priority = i + 1));
    }
  }

  /**
   * Move transaction filter up
   */
  moveTransactionFilterUp(id: number): void {
    if (!this.balanceConfig.closingBalanceRule?.calculationConfig) {
      return;
    }

    const filters =
      this.balanceConfig.closingBalanceRule.calculationConfig
        .transactionFilters;
    const index = filters.findIndex((f) => f.id === id);

    if (index > 0) {
      [filters[index - 1], filters[index]] = [
        filters[index],
        filters[index - 1],
      ];
      // Reassign priorities
      filters.forEach((f, i) => (f.priority = i + 1));
    }
  }

  /**
   * Move transaction filter down
   */
  moveTransactionFilterDown(id: number): void {
    if (!this.balanceConfig.closingBalanceRule?.calculationConfig) {
      return;
    }

    const filters =
      this.balanceConfig.closingBalanceRule.calculationConfig
        .transactionFilters;
    const index = filters.findIndex((f) => f.id === id);

    if (index !== -1 && index < filters.length - 1) {
      [filters[index], filters[index + 1]] = [
        filters[index + 1],
        filters[index],
      ];
      // Reassign priorities
      filters.forEach((f, i) => (f.priority = i + 1));
    }
  }

  /**
   * Handle type change for transaction filter (same logic as line filter)
   */
  onTransactionFilterTypeChange(filter: TransactionFilter): void {
    const filterType = LINE_IDENTIFIER_TYPES.find(
      (t) => t.value === filter.type,
    );
    // Reset fields based on new type
    if (!filterType?.needsValue) {
      filter.value = "";
    }
    if (!filterType?.isRegex) {
      filter.regexFlags = undefined;
      filter.captureGroup = undefined;
    }
    // Reset applyTo if type doesn't support column
    if (!filterType?.supportsColumn) {
      filter.applyTo = "entire_line";
      filter.columnIndex = undefined;
    }
  }

  /**
   * Handle applyTo change for transaction filter
   */
  onTransactionFilterApplyToChange(filter: TransactionFilter): void {
    if (filter.applyTo === "entire_line") {
      filter.columnIndex = undefined;
    }
  }

  /**
   * Handle opening balance source change within calculationConfig.
   * Initializes sub-objects so ngModel bindings work.
   */
  onCalcOpeningBalanceSourceChange(): void {
    const config = this.balanceConfig.closingBalanceRule.calculationConfig;
    if (!config) return;

    if (
      config.openingBalanceSource === "query" &&
      !config.openingBalanceQuery
    ) {
      config.openingBalanceQuery = { query: "", parameters: {} };
    }
    if (
      config.openingBalanceSource === "static_value" &&
      !config.staticOpeningValue
    ) {
      config.staticOpeningValue = "0";
    }
  }

  /**
   * Parse JSON string back to openingBalanceQuery.parameters object
   */
  onOpeningBalanceQueryParamsChange(jsonStr: string): void {
    const config = this.balanceConfig.closingBalanceRule.calculationConfig;
    if (!config || !config.openingBalanceQuery) return;
    try {
      config.openingBalanceQuery.parameters = JSON.parse(jsonStr);
    } catch {
      // Invalid JSON — keep as-is until user fixes it
    }
  }

  /**
   * Get available filter types for transaction filters
   * Excludes skip_header and skip_footer as they don't apply to transaction filtering
   */
  getTransactionFilterTypes(): typeof LINE_IDENTIFIER_TYPES {
    return LINE_IDENTIFIER_TYPES.filter(
      (t) => t.value !== "skip_header" && t.value !== "skip_footer",
    );
  }

  /**
   * Track by function for transaction filters
   */
  trackByTransactionFilterId(index: number, filter: TransactionFilter): number {
    return filter.id;
  }

  /**
   * Handle opening balance rule toggle
   * Clear all opening balance fields when disabled
   */
  onOpeningBalanceRuleToggle(enabled: boolean): void {
    if (!enabled) {
      const rule = this.balanceConfig.openingBalanceRule;
      // Clear all method-specific fields
      rule.balanceColumnIndex = undefined;
      rule.useConditionalFiltering = false;
      rule.searchDirection = "FIRST";
      rule.conditionLogic = "AND";
      rule.conditions = [];
      rule.staticColumnIndex = undefined;
      rule.staticRowNumber = undefined;
      rule.staticRowPosition = "FIRST";
      rule.identifierColumnIndex = undefined;
      rule.identifierValue = undefined;
      rule.identifierMatchType = undefined;
      rule.valueColumnIndex = undefined;
      rule.calculationExpression = undefined;
      rule.calculationColumns = [];
      rule.regexPattern = undefined;
      rule.regexFlags = undefined;
      rule.regexColumnIndex = undefined;
      rule.regexCaptureGroup = 1;
      rule.xmlRecordPath = "";
      rule.xmlValuePath = "Amt";
      rule.xmlConditionPath = "Tp.CdOrPrtry.Cd";
      rule.xmlConditionValue = "PRCD";
      rule.fallbackValue = undefined;
      rule.description = undefined;
    }
  }

  /**
   * Handle conditional filtering toggle for closing balance
   * Clear conditional filtering fields when disabled
   */
  onClosingBalanceConditionalFilteringToggle(enabled: boolean): void {
    if (!enabled) {
      this.balanceConfig.closingBalanceRule.searchDirection = "LAST";
      this.balanceConfig.closingBalanceRule.conditionLogic = "AND";
      this.balanceConfig.closingBalanceRule.conditions = [];
    }
  }

  /**
   * Handle conditional filtering toggle for opening balance
   * Clear conditional filtering fields when disabled
   */
  onOpeningBalanceConditionalFilteringToggle(enabled: boolean): void {
    if (!enabled) {
      this.balanceConfig.openingBalanceRule.searchDirection = "FIRST";
      this.balanceConfig.openingBalanceRule.conditionLogic = "AND";
      this.balanceConfig.openingBalanceRule.conditions = [];
    }
  }

  /**
   * Handle line filter type change
   * Clear type-specific fields when switching filter types
   */
  onLineFilterTypeChange(filter: LineFilter): void {
    const filterType = LINE_IDENTIFIER_TYPES.find(
      (t) => t.value === filter.type,
    );

    // Clear value if new type doesn't need it
    if (!filterType?.needsValue) {
      filter.value = "";
    }

    // Clear regex fields if not a regex type
    if (!filterType?.isRegex) {
      filter.regexFlags = "";
      filter.captureGroup = 0;
    }

    // Reset column settings if type doesn't support column filtering
    if (!filterType?.supportsColumn && filter.applyTo === "column") {
      filter.applyTo = "entire_line";
      filter.columnIndex = undefined;
    }

    // Set default action for skip types
    if (filter.type === "skip_header" || filter.type === "skip_footer") {
      filter.action = "EXCLUDE";
    }
  }

  /**
   * Handle applyTo toggle change (entire_line vs column)
   * Clear column index when switching to entire_line
   */
  onLineFilterApplyToChange(filter: LineFilter): void {
    if (filter.applyTo === "entire_line") {
      filter.columnIndex = undefined;
    } else if (filter.applyTo === "column") {
      // Validate that current filter type supports column filtering
      const filterType = LINE_IDENTIFIER_TYPES.find(
        (t) => t.value === filter.type,
      );
      if (!filterType?.supportsColumn) {
        // Revert to entire_line if type doesn't support columns
        filter.applyTo = "entire_line";
        filter.columnIndex = undefined;
      } else if (filter.columnIndex === undefined) {
        // Set default column index if not set
        filter.columnIndex = 0;
      }
    }
  }

  /**
   * Handle filter action change (INCLUDE vs EXCLUDE)
   * No cleanup needed, just for consistency
   */
  onLineFilterActionChange(filter: LineFilter): void {
    // Action change doesn't require field cleanup
    // This method exists for potential future validation
  }

  /**
   * Handle negate toggle change
   * No cleanup needed, just inverts the logic
   */
  onLineFilterNegateChange(filter: LineFilter): void {
    // Negate toggle doesn't require field cleanup
    // This method exists for potential future validation
  }

  /**
   * Extract balance from XML for preview
   */
  private extractXMLBalance(rule: BalanceRule): number | null {
    if (!this.xmlContent || !rule.xmlRecordPath || !rule.xmlValuePath) {
      return null;
    }

    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(this.xmlContent, "text/xml");

      // Navigate to balance record path
      const pathParts = rule.xmlRecordPath.split(".");
      let currentNodes: Element[] = [xmlDoc.documentElement];

      for (let i = 1; i < pathParts.length; i++) {
        const tagName = pathParts[i];
        const nextNodes: Element[] = [];

        currentNodes.forEach((node) => {
          let found = Array.from(node.getElementsByTagName(tagName));

          if (found.length === 0 && tagName.includes(":")) {
            const localName = tagName.split(":")[1];
            found = Array.from(node.getElementsByTagName(localName));
          }

          if (found.length === 0) {
            const allElements = Array.from(node.getElementsByTagName("*"));
            found = allElements.filter((el) => {
              const localName = el.localName || el.tagName.split(":").pop();
              return (
                localName === tagName || localName === tagName.split(":").pop()
              );
            });
          }

          nextNodes.push(...found);
        });

        if (nextNodes.length === 0) {
          return null;
        }

        currentNodes = nextNodes;
      }

      // Filter by condition if specified
      let targetNode: Element | null = null;

      if (rule.xmlConditionPath && rule.xmlConditionValue) {
        for (const node of currentNodes) {
          const conditionElement = this.getElementByPath(
            node,
            rule.xmlConditionPath,
          );
          if (
            conditionElement &&
            conditionElement.textContent?.trim() === rule.xmlConditionValue
          ) {
            targetNode = node;
            break;
          }
        }
      } else {
        // No condition - take first match
        targetNode = currentNodes[0] || null;
      }

      if (!targetNode) {
        return null;
      }

      // Extract value
      const valueElement = this.getElementByPath(targetNode, rule.xmlValuePath);
      if (valueElement) {
        const valueText = valueElement.textContent?.trim() || "";
        const value = parseFloat(valueText.replace(/,/g, ""));
        return isNaN(value) ? null : value;
      }

      return null;
    } catch (error: any) {
      return null;
    }
  }

  /** ------------------------------------------------------------------------------------------------------------ */
  /**                                  Load Module Types                                                          */
  /** ------------------------------------------------------------------------------------------------------------ */
  loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.configService
      .getAllModuleTypes(0, 1000, "moduleName", "asc")
      .pipe(finalize(() => (this.loadingModuleTypes = false)))
      .subscribe({
        next: (response) => {
          this.moduleTypes = response || [];

          // If we're in edit mode and basicConfig.moduleTypeId is set, update the search control and name
          if (this.basicConfig.moduleTypeId && this.moduleTypes.length > 0) {
            const moduleType = this.moduleTypes.find(
              (mt) => mt.id === this.basicConfig.moduleTypeId,
            );
            if (moduleType) {
              this.moduleTypeSearchControl = this.displayModuleType(moduleType);
              this.basicConfig.moduleTypeName = moduleType.moduleName;
              this.basicConfig.hasSessions = moduleType.hasSessions;
              this.basicConfig.hasBridgeFile = moduleType.hasBridgeFile || false;
              this.sessions = moduleType.sessions || [];
            }
          }
        },
        error: (error) => {
          this.snackBar.alertError("Failed to load Module Types");
        },
      });
  }

  displayModuleType = (item: any): string => {
    return item ? `${item.moduleName}` : "";
  };

  canShowBridgeExtraction(): boolean {
    return (
      !!this.basicConfig.hasBridgeFile &&
      this.basicConfig.sourceType?.toUpperCase() !== "BRIDGE"
    );
  }

  bridgeFileColumns: string[] = [];
  bridgeColumnsLoading = false;
  private bridgeColumnsLoadedForGl: number | null = null;

  setAdvancedType(column: ColumnMapping, value: string): void {
    column.advancedType = value;
    if (value === "bridge") {
      this.loadBridgeFileColumns();
    }
  }

  loadBridgeFileColumns(): void {
    const glId = this.basicConfig.glMaintenanceId;
    if (
      !glId ||
      this.bridgeColumnsLoading ||
      this.bridgeColumnsLoadedForGl === glId
    ) {
      return;
    }
    this.bridgeColumnsLoading = true;
    this.service.getBridgeColumns(glId).subscribe({
      next: (columns) => {
        this.bridgeFileColumns = Array.isArray(columns) ? columns : [];
        this.bridgeColumnsLoadedForGl = glId;
        this.bridgeColumnsLoading = false;
      },
      error: () => {
        this.bridgeFileColumns = [];
        this.bridgeColumnsLoading = false;
      },
    });
  }

  /** Columns of the file being configured that can act as the join key against the bridge file */
  get comparisonSourceColumnOptions(): string[] {
    return this.columnMappings
      .filter((col) => col.advancedType !== "bridge")
      .map((col) => col.colName);
  }

  getSelectedSourceTypeLabel(): string {
    const sourceType = this.basicConfig.sourceType;
    if (!sourceType) {
      return "Source";
    }
    return sourceType
      .toLowerCase()
      .split("_")
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(" ");
  }

  getFilteredModuleTypes(): any[] {
    if (!this.moduleTypeSearchControl) return this.moduleTypes;
    const filterValue = this.moduleTypeSearchControl.toLowerCase();
    return this.moduleTypes.filter((mt) =>
      mt.moduleName.toLowerCase().includes(filterValue),
    );
  }

  onModuleTypeSelected(moduleType: any): void {
    this.basicConfig.moduleTypeId = moduleType.id;
    this.basicConfig.moduleTypeName = moduleType.moduleName;
    this.basicConfig.hasSessions = moduleType.hasSessions;
    this.basicConfig.hasBridgeFile = moduleType.hasBridgeFile || false;
    this.moduleTypeSearchControl = this.displayModuleType(moduleType);

    // Reset session when module type changes
    this.basicConfig.sessionId = null;
    this.basicConfig.sessionName = "";

    // Load sessions if module has sessions
    this.sessions = moduleType.sessions || [];

    // Reset GL Maintenance and downstream fields when module type changes
    this.basicConfig.glMaintenanceId = null;
    this.basicConfig.glMaintenanceName = "";
    this.glMaintenanceSearchControl = "";
    this.basicConfig.fileConfigId = null;
    this.basicConfig.fileConfigName = "";
    this.basicConfig.sourceType = "";
    this.fileConfigs = [];

    // Filter GL Maintenances to show only those belonging to the selected module type
    // Get the IDs from the module type's glMaintenances array
    const moduleGLIds = (moduleType.glMaintenances || []).map(
      (gl: any) => gl.id,
    );

    // If module type has GL maintenances, filter the full list; otherwise show all
    if (moduleGLIds.length > 0) {
      // Filter from the full list to only show ones in this module
      this.glMaintenances = this.allGLMaintenances.filter((gl) =>
        moduleGLIds.includes(gl.id),
      );
    } else {
      // If no GL maintenances in module, show all available GL maintenances
      this.glMaintenances = [...this.allGLMaintenances];
    }

    this.onBasicConfigChange();
  }

  onModuleTypeSearchChange(value: string): void {
    // Check if the entered value matches any Module Type
    const matchedMT = this.moduleTypes.find(
      (mt) => this.displayModuleType(mt) === value,
    );

    if (matchedMT) {
      this.onModuleTypeSelected(matchedMT);
    } else {
      // Clear the selection if no match
      this.basicConfig.moduleTypeId = null;
      this.basicConfig.moduleTypeName = "";
      this.basicConfig.hasSessions = false;
      this.basicConfig.hasBridgeFile = false;
      this.basicConfig.sessionId = null;
      this.basicConfig.sessionName = "";
      this.sessions = [];
      this.basicConfig.glMaintenanceId = null;
      this.basicConfig.glMaintenanceName = "";
      this.glMaintenanceSearchControl = "";
      this.basicConfig.fileConfigId = null;
      this.basicConfig.fileConfigName = "";
      this.basicConfig.sourceType = "";
      this.fileConfigs = [];
      // Show all GL maintenances when module type is cleared
      this.glMaintenances = [...this.allGLMaintenances];
    }
  }

  onSessionChange(): void {
    if (this.basicConfig.sessionId) {
      const selectedSession = this.sessions.find(
        (s) => s.id === this.basicConfig.sessionId,
      );
      if (selectedSession) {
        this.basicConfig.sessionName = selectedSession.sessionName;
      }
    } else {
      this.basicConfig.sessionName = "";
    }
    this.onBasicConfigChange();
  }

  onModuleTypeIdChange(id: number | null): void {
    if (id) {
      const moduleType = this.moduleTypes.find((mt) => mt.id === id);
      if (moduleType) {
        this.onModuleTypeSelected(moduleType);
      }
    } else {
      this.moduleTypeSearchControl = "";
      this.onModuleTypeSearchChange("");
    }
  }

  onGLMaintenanceIdChange(id: number | null): void {
    if (id) {
      const glMaintenance = this.glMaintenances.find((gl) => gl.id === id);
      if (glMaintenance) {
        this.onGLMaintenanceSelected(glMaintenance);
        // Reset file config when GL Maintenance changes and fetch new ones
        this.basicConfig.fileConfigId = null;
        this.basicConfig.fileConfigName = "";
        this.basicConfig.sourceType = "";
        this.fetchFileConfigs(glMaintenance.id);
      }
    } else {
      this.glMaintenanceSearchControl = "";
      this.basicConfig.glMaintenanceId = null;
      this.basicConfig.glMaintenanceName = "";
      this.basicConfig.fileConfigId = null;
      this.basicConfig.fileConfigName = "";
      this.basicConfig.sourceType = "";
      this.fileConfigs = [];
    }
  }

  /** ------------------------------------------------------------------------------------------------------------ */
  /**                                  Load basic File Configs for Edit                                            */
  /** ------------------------------------------------------------------------------------------------------------ */
  loadGLMaintenances(): void {
    this.loadingGLMaintenances = true;
    this.configService
      .getAllGLAccounts()
      .pipe(finalize(() => (this.loadingGLMaintenances = false)))
      .subscribe({
        next: (response) => {
          const data = response.result?.data || response;
          const fullList = Array.isArray(data)
            ? data
              .filter((item: any) => item.status === true)
              .map((item: any) => ({
                id: item.id,
                name: item.glName,
                code: item.glNumber,
              }))
            : [];

          // Store the full list
          this.allGLMaintenances = fullList;
          // Initially show all GL maintenances
          this.glMaintenances = [...fullList];

          // If we're in edit mode and basicConfig.glMaintenanceId is set, update the search control and name
          if (
            this.basicConfig.glMaintenanceId &&
            this.glMaintenances.length > 0
          ) {
            const glMaintenance = this.glMaintenances.find(
              (gl) => gl.id === this.basicConfig.glMaintenanceId,
            );
            if (glMaintenance) {
              this.glMaintenanceSearchControl =
                this.displayGLMaintenance(glMaintenance);
              this.basicConfig.glMaintenanceName = glMaintenance.name; // Update the name for configuration summary
            }
          }
        },
        error: (error) => {
          this.snackBar.alertError("Failed to load GL Maintenances");
        },
      });
  }

  setupGLMaintenanceAutocomplete(): void {
    // We'll handle filtering manually in template with *ngFor filter
  }

  private _filterGLMaintenances(value: string): LookupItem[] {
    if (typeof value !== "string") return this.glMaintenances;
    const filterValue = value.toLowerCase();
    return this.glMaintenances.filter(
      (gl) =>
        gl.name.toLowerCase().includes(filterValue) ||
        (gl.code && gl.code.toLowerCase().includes(filterValue)),
    );
  }

  displayGLMaintenance = (item: LookupItem): string => {
    return item ? `${item.name}${item.code ? " (" + item.code + ")" : ""}` : "";
  };

  onGLMaintenanceSelected(gl: LookupItem): void {
    this.basicConfig.glMaintenanceId = gl.id;
    this.basicConfig.glMaintenanceName = gl.name;
    this.glMaintenanceSearchControl = this.displayGLMaintenance(gl);
    if (this.bridgeColumnsLoadedForGl !== gl.id) {
      this.bridgeColumnsLoadedForGl = null;
      this.bridgeFileColumns = [];
      if (this.columnMappings.some((col) => col.advancedType === "bridge")) {
        this.loadBridgeFileColumns();
      }
    }
    this.onBasicConfigChange();
  }

  onGLMaintenanceSearchChange(value: string): void {
    // Check if the entered value matches any GL Maintenance
    const matchedGL = this.glMaintenances.find(
      (gl) => this.displayGLMaintenance(gl) === value,
    );

    if (matchedGL) {
      this.onGLMaintenanceSelected(matchedGL);
      // Reset file config when GL Maintenance changes
      this.basicConfig.fileConfigId = null;
      this.basicConfig.fileConfigName = "";
      this.basicConfig.sourceType = "";
      // Fetch file configs for the selected GL Maintenance
      this.fetchFileConfigs(matchedGL.id);
    } else {
      // Clear the selection if no match
      this.basicConfig.glMaintenanceId = null;
      this.basicConfig.glMaintenanceName = "";
      this.basicConfig.fileConfigId = null;
      this.basicConfig.fileConfigName = "";
      this.basicConfig.sourceType = "";
      this.fileConfigs = [];
    }
  }

  fetchFileConfigs(
    glMaintenanceId: number,
    selectedFileConfigId?: number | null,
  ) {
    this.loadingFileConfigs = true;
    this.configService
      .getAllFileConfigurationsForDropdown()
      .pipe(finalize(() => (this.loadingFileConfigs = false)))
      .subscribe({
        next: (response) => {
          if (response.success && response.result?.data) {
            // Filter file configs by glMaintenanceId
            this.fileConfigs = response.result.data.filter(
              (fc: any) => fc.glMaintenanceId === glMaintenanceId,
            );

            // Backfill basicConfig fields from the selected file config (used in edit mode)
            // so sourceType is reliably set before the user reaches the preview step.
            if (selectedFileConfigId != null) {
              const fileConfig = this.fileConfigs.find(
                (fc: any) => fc.id === selectedFileConfigId,
              );
              if (fileConfig) {
                this.basicConfig.fileConfigName = `${fileConfig.fileName}${fileConfig.fileExtension ?? ""}`;
                this.basicConfig.sourceType = fileConfig.sourceType;
                this.basicConfig.fileExtension = fileConfig.fileExtension ?? "";
              }
            }
          } else {
            this.fileConfigs = [];
          }
        },
        error: (error) => {
          this.snackBar.alertError(
            "Failed to load file configurations",
          );
          this.fileConfigs = [];
        },
      });
  }

  onFileConfigChange() {
    const selectedConfig = this.fileConfigs.find(
      (fc) => fc.id === Number(this.basicConfig.fileConfigId),
    );
    if (selectedConfig) {
      this.basicConfig.fileConfigName = `${selectedConfig.fileName}${selectedConfig.fileExtension}`;
      this.basicConfig.sourceType = selectedConfig.sourceType;
      this.basicConfig.fileExtension = selectedConfig.fileExtension ?? "";

      // Auto-select appropriate delimiter for Excel files
      const fileExtension = selectedConfig.fileExtension?.toLowerCase();
      if (fileExtension === ".xls" || fileExtension === ".xlsx") {
        this.basicConfig.delimiter = "\u001F"; // ASCII Unit Separator for Excel
        // Keep existing dataSheetIndexes; default to [0] if not yet set
        if (
          !this.basicConfig.dataSheetIndexes ||
          this.basicConfig.dataSheetIndexes.length === 0
        ) {
          this.basicConfig.dataSheetIndexes = [0];
        }
        this.showAlert(
          "Excel file detected - using safe delimiter for data extraction",
          "info",
        );
      } else {
        // Non-Excel file: reset sheet indexes to default
        this.basicConfig.dataSheetIndexes = [0];
      }
    } else {
      this.basicConfig.fileConfigName = "";
      this.basicConfig.sourceType = "";
      this.basicConfig.fileExtension = "";
      this.basicConfig.dataSheetIndexes = [0];
    }
    this.onBasicConfigChange();
  }

  isExcelFileType(): boolean {
    const ext = this.basicConfig.fileExtension?.toLowerCase();
    return ext === ".xls" || ext === ".xlsx";
  }

  addDataSheet(): void {
    if (!this.basicConfig.dataSheetIndexes) {
      this.basicConfig.dataSheetIndexes = [0];
    }
    this.basicConfig.dataSheetIndexes = [
      ...this.basicConfig.dataSheetIndexes,
      0,
    ];
    this.triggerAutosave();
  }

  removeDataSheet(index: number): void {
    if (
      !this.basicConfig.dataSheetIndexes ||
      this.basicConfig.dataSheetIndexes.length <= 1
    ) {
      return;
    }
    this.basicConfig.dataSheetIndexes =
      this.basicConfig.dataSheetIndexes.filter((_, i) => i !== index);
    this.triggerAutosave();
  }

  getFilteredGLMaintenances(): LookupItem[] {
    if (!this.glMaintenanceSearchControl) return this.glMaintenances;
    return this._filterGLMaintenances(this.glMaintenanceSearchControl);
  }

  /** ------------------------------------------------------------------------------------------------------------ */
  /**                                             Load Configs from Edit                                           */
  /** ------------------------------------------------------------------------------------------------------------ */
  private loadConfigForEditWhenReady(id: number): void {
    // Check if data is ready, if not, wait a bit and retry
    const checkAndLoad = () => {
      if (this.moduleTypes.length > 0 && this.allGLMaintenances.length > 0) {
        this.loadConfigForEdit(id);
      } else {
        // Retry after a short delay
        setTimeout(checkAndLoad, 100);
      }
    };
    checkAndLoad();
  }

  private loadConfigForEdit(id: number): void {
    this.loading = true;

    this.service.getConfigurationByProductConfig(id).subscribe({
      next: (res: any) => {
        console.log("Edit mode - Full response from backend:", res);
        this.editingConfigId = res.id;
        const topConfigName = res.configName ?? null;
        const moduleTypeId = res.moduleTypeId ?? null;
        const sessionId = res.sessionId ?? null;
        console.log("Edit mode - Extracted values:", {
          moduleTypeId,
          sessionId,
        });
        const glMaintenanceId = res.glMaintenanceId ?? null;
        const fileConfigId = res.fileConfigId ?? null;
        const sourceType = res.sourceType || null; // Keep as null if not provided
        const reconObj =
          res.reconTypes && res.reconTypes.length ? res.reconTypes[0] : null;
        const mgtType = reconObj?.mgtType ?? "";
        const fileTypeObj =
          reconObj?.fileTypes && reconObj.fileTypes.length
            ? reconObj.fileTypes[0]
            : null;
        const lineFiltersArray = fileTypeObj?.lineFilters || [];
        const tranTypeFilterObj = fileTypeObj?.trantypeFilter
          ? fileTypeObj.trantypeFilter
          : null;
        const referencePipeline = fileTypeObj?.referencePipeline;

        // Look up Module Type name from the loaded list
        let moduleTypeName = "";
        let hasSessions = false;
        let hasBridgeFile = false;
        let sessionName = "";
        if (moduleTypeId && this.moduleTypes.length > 0) {
          const moduleType = this.moduleTypes.find(
            (mt) => mt.id === moduleTypeId,
          );
          if (moduleType) {
            moduleTypeName = moduleType.moduleName;
            hasSessions = moduleType.hasSessions || false;
            hasBridgeFile = moduleType.hasBridgeFile || false;
            this.sessions = moduleType.sessions || [];
            // Set module type search control for display
            this.moduleTypeSearchControl = this.displayModuleType(moduleType);

            // Set GL maintenances from the module type
            const moduleGLIds = (moduleType.glMaintenances || []).map(
              (gl: any) => gl.id,
            );
            if (moduleGLIds.length > 0) {
              // Filter to show only GL maintenances belonging to this module
              this.glMaintenances = this.allGLMaintenances.filter((gl) =>
                moduleGLIds.includes(gl.id),
              );
            } else {
              // Show all if module has no specific GL maintenances
              this.glMaintenances = [...this.allGLMaintenances];
            }

            // Look up session name if sessionId is present
            if (sessionId && this.sessions.length > 0) {
              const session = this.sessions.find((s) => s.id === sessionId);
              if (session) {
                sessionName = session.sessionName;
              }
            }
          } else {
            // Module type not found, but still keep the IDs for saving
            console.warn(
              `Module type with ID ${moduleTypeId} not found in loaded list`,
            );
          }
        } else if (moduleTypeId) {
          console.warn(
            `Module types not loaded yet, module ID: ${moduleTypeId}`,
          );
        }

        // Look up GL Maintenance name from the loaded list
        let glMaintenanceName = "";
        if (glMaintenanceId && this.glMaintenances.length > 0) {
          const glMaintenance = this.glMaintenances.find(
            (gl) => gl.id === glMaintenanceId,
          );
          if (glMaintenance) {
            glMaintenanceName = glMaintenance.name;
            // Fetch file configs for this GL Maintenance and backfill
            // basicConfig.sourceType/fileConfigName from the selected file config
            // synchronously after the dropdown data arrives.
            this.fetchFileConfigs(glMaintenanceId, fileConfigId);
          }
        }

        // Look up file config name (will be set after file configs load)
        let fileConfigName = "";

        this.basicConfig = {
          moduleTypeId: moduleTypeId,
          moduleTypeName: moduleTypeName,
          hasSessions: hasSessions,
          hasBridgeFile: hasBridgeFile,
          sessionId: sessionId,
          sessionName: sessionName,
          glMaintenanceId: glMaintenanceId,
          glMaintenanceName: glMaintenanceName,
          fileConfigId: fileConfigId,
          fileConfigName: fileConfigName,
          sourceType: sourceType,
          mgtType: mgtType,
          parsingMethod: fileTypeObj?.parsingMethod ?? "delimited",
          delimiter: fileTypeObj?.delimiter ?? "",
          customDelimiter: fileTypeObj?.customDelimiter ?? "",
          amountFormat: fileTypeObj?.amountFormat ?? "single_column",
          totalColumns: fileTypeObj?.totalColumns ?? 0,
          // Excel-specific: parse comma-separated string from backend
          dataSheetIndexes: fileTypeObj?.dataSheetIndexes
            ? String(fileTypeObj.dataSheetIndexes)
              .split(",")
              .map((s: string) => parseInt(s.trim(), 10))
              .filter((n: number) => !isNaN(n))
            : [0],
          fileExtension: "", // will be set from fileConfig after loading
          // AI reading settings
          alwaysUseAiRead: fileTypeObj?.alwaysUseAiRead ?? false,
          aiParsingSuggestion: fileTypeObj?.aiParsingSuggestion ?? "",
          aiParsingSuggestionReason:
            fileTypeObj?.aiParsingSuggestionReason ?? "",
          aiReadRules: fileTypeObj?.aiReadRules ?? "",
        };

        // fileConfigName/sourceType/fileExtension are populated by fetchFileConfigs()
        // once the dropdown data resolves (see call above with `fileConfigId`).

        // Set GL maintenance search control for display
        if (glMaintenanceId && this.glMaintenances.length > 0) {
          const glMaintenance = this.glMaintenances.find(
            (gl) => gl.id === glMaintenanceId,
          );
          if (glMaintenance) {
            this.glMaintenanceSearchControl =
              this.displayGLMaintenance(glMaintenance);
          }
        }

        this.lineConfig = {
          lineFilterId: null,
          // Use lineFilters directly from response with migration for backward compatibility
          lineFilters:
            lineFiltersArray.length > 0
              ? lineFiltersArray.map((filter: any) => {
                // Detect if it's a legacy negated type (not_contains, not_equals, etc.)
                const isLegacyNegated =
                  filter.type && filter.type.startsWith("not_");
                const baseType = isLegacyNegated
                  ? filter.type.replace("not_", "")
                  : filter.type;

                // Determine default action based on filter type
                const defaultAction = ["skip_header", "skip_footer"].includes(
                  filter.type,
                )
                  ? "EXCLUDE"
                  : "INCLUDE";

                return {
                  id: filter.id ?? null,
                  type: baseType, // Remove 'not_' prefix if present
                  value: filter.value || "",
                  enabled: filter.enabled ?? true,
                  priority: filter.priority,

                  // New fields with backward-compatible defaults
                  applyTo: filter.applyTo || "entire_line",
                  columnIndex: filter.columnIndex,
                  negate: filter.negate ?? isLegacyNegated, // Migrate from type name
                  logicOperator: filter.logicOperator || "AND",
                  groupId: filter.groupId,
                  groupLogic: filter.groupLogic,
                  action: filter.action || defaultAction,
                  caseSensitive: filter.caseSensitive ?? true,

                  // Regex fields (backward compatible)
                  regexFlags: filter.regexFlags || "",
                  captureGroup: filter.captureGroup ?? 0,

                  // Documentation
                  description: filter.description,
                };
              })
              : [],
          skipHeaderLines: 0, // Deprecated - kept for backward compatibility
          skipFooterLines: 0, // Deprecated - kept for backward compatibility

          tranTypeFilterId: tranTypeFilterObj?.id ?? "",
          tranTypeIdentifier: tranTypeFilterObj?.tranTypeIdentifier ?? "",
          tranTypeIdentifierValue:
            tranTypeFilterObj?.tranTypeIdentifierValue ?? "",
          staticTranType: tranTypeFilterObj?.staticTranType ?? "D",

          // Backward compatible migration for identifiers
          debitIdentifier: "", // Used as input field only
          creditIdentifier: "", // Used as input field only
          debitIdentifiers:
            tranTypeFilterObj?.debitIdentifiers ||
            (tranTypeFilterObj?.debitIdentifier
              ? [tranTypeFilterObj.debitIdentifier]
              : []),
          creditIdentifiers:
            tranTypeFilterObj?.creditIdentifiers ||
            (tranTypeFilterObj?.creditIdentifier
              ? [tranTypeFilterObj.creditIdentifier]
              : []),
          // Negative amount handling
          hasNegativeAmounts: tranTypeFilterObj?.hasNegativeAmounts || false,
          negativeAmountHandling:
            tranTypeFilterObj?.negativeAmountHandling || "ignore",

          // Unmatched/inverse fallback
          unmatchedTranType: tranTypeFilterObj?.unmatchedTranType || "unknown",

          // Per-side identification methods (fall back to global tranTypeIdentifier)
          debitIdentifierMethod:
            tranTypeFilterObj?.debitIdentifierMethod ||
            tranTypeFilterObj?.tranTypeIdentifier ||
            "column",
          creditIdentifierMethod:
            tranTypeFilterObj?.creditIdentifierMethod ||
            tranTypeFilterObj?.tranTypeIdentifier ||
            "column",

          colName: tranTypeFilterObj?.colName ?? "",
        };

        if (referencePipeline) {
          this.referencePipeline = {
            id: referencePipeline.id,
            createdBy: referencePipeline.createdBy,
            createdAt: referencePipeline.createdAt,
            updatedBy: referencePipeline.updatedBy,
            updatedAt: referencePipeline.updatedAt,
            rules: [],
          };

          this.pipeline = (referencePipeline.rules || []).map(
            (r: any, index: number) =>
              ({
                id: r.id,
                type: r.type,
                name: r.name,
                fallbackValue: r.fallbackValue || "",
                priorityOrder: r.priorityOrder || index + 1,
                conditionLogic: r.conditionLogic || "AND",

                // Conditions
                conditions: (r.conditions || []).map((c: any) => ({
                  col: c.col ?? 0,
                  operator: c.operator,
                  value: c.value || "",
                  caseSensitive: c.caseSensitive ?? false,
                })),

                // Rule-type specific fields
                colIndex: r.colIndex ?? undefined,
                startPosition: r.startPosition ?? undefined, // For fixed_width
                endPosition: r.endPosition ?? undefined, // For fixed_width
                regex: r.regex ?? "",
                flags: r.flags ?? "",
                captureGroup: r.captureGroup ?? 1,

                substrStart: r.substrStart ?? undefined,
                substrLen: r.substrLen ?? undefined,
                trim: r.trimResult ?? true,

                colIndexes: r.cols || [],
                sep: r.valueSeparator || "",
                prefix: r.prefix || "",
                suffix: r.suffix || "",

                // XML-specific fields
                xmlPath: r.xmlPath ?? undefined,
                attributeName: r.attributeName ?? undefined,
                // Post-extraction transforms
                transforms: (r.postProcessSteps as PostTransform[]) || [],
              }) as Rule,
          );

          // Load amount adjustments
          this.amountComputationEnabled = fileTypeObj?.amountComputationEnabled ?? false;
          this.amountAdjustments = (fileTypeObj?.amountAdjustments || []).map((a: any) => ({
            id: a.id ?? null,
            columnIndex: a.columnIndex,
            operation: a.operation ?? 'ADD',
            label: a.label ?? '',
            enabled: a.enabled ?? true,
            priority: a.priority ?? 0,
          }));

          // Always re-run preview so RRN column shows correct values
          // Sometimes preview rows may not yet be populated when navigating into edit mode
          // (they may be loaded asynchronously). Attempt an immediate run, then poll a few
          // times for rows to appear and re-run preview once rows are available.
          try {
            this.runPreview();
          } catch (e) {
            // ignore
          }

          let attempts = 0;
          const maxAttempts = 6; // try for ~1.8s (6 * 300ms)
          const interval = setInterval(() => {
            attempts++;
            if (this.rows && this.rows.length > 0) {
              try {
                this.runPreview();
              } catch (e) {
                /* ignore */
              }
              clearInterval(interval);
            } else if (attempts >= maxAttempts) {
              clearInterval(interval);
            }
          }, 300);
        } else {
          this.pipeline = [];
          this.referencePipeline = undefined;
        }

        // Load balance configuration
        const balanceConfigObj = fileTypeObj?.balanceConfig;
        if (balanceConfigObj) {
          this.balanceConfig = {
            id: balanceConfigObj.id ?? null,
            enabled: balanceConfigObj.enabled ?? false,
            balanceSheetIndex: balanceConfigObj.balanceSheetIndex ?? null,
            useTransactionFilters: balanceConfigObj.useTransactionFilters ?? false,
            // Multi-balance mode fields
            multiBalanceMode: balanceConfigObj.multiBalanceMode ?? false,
            multiBalanceIdentifierCol: balanceConfigObj.multiBalanceIdentifierCol ?? null,
            multiBalanceOpeningCol: balanceConfigObj.multiBalanceOpeningCol ?? null,
            multiBalanceClosingCol: balanceConfigObj.multiBalanceClosingCol ?? null,
            multiBalanceSkipHeaderRows: balanceConfigObj.multiBalanceSkipHeaderRows ?? 1,
            openingBalanceRule: balanceConfigObj.openingBalanceRule
              ? {
                id: balanceConfigObj.openingBalanceRule.id ?? null,
                balanceType: "OPENING",
                enabled: balanceConfigObj.openingBalanceRule.enabled ?? false,
                sourceType:
                  balanceConfigObj.openingBalanceRule.sourceType ??
                  "FILE_EXTRACTION",
                extractionMethod:
                  balanceConfigObj.openingBalanceRule.sourceType ===
                    "DATABASE_QUERY"
                    ? "DATABASE_QUERY_BALANCE"
                    : (balanceConfigObj.openingBalanceRule.extractionMethod ??
                      "RUNNING_BALANCE"),
                balanceColumnIndex:
                  balanceConfigObj.openingBalanceRule.balanceColumnIndex,
                staticColumnIndex:
                  balanceConfigObj.openingBalanceRule.staticColumnIndex,
                staticRowPosition:
                  balanceConfigObj.openingBalanceRule.staticRowPosition ??
                  "FIRST",
                staticRowNumber:
                  balanceConfigObj.openingBalanceRule.staticRowNumber,
                identifierColumnIndex:
                  balanceConfigObj.openingBalanceRule.identifierColumnIndex,
                identifierValue:
                  balanceConfigObj.openingBalanceRule.identifierValue,
                identifierMatchType:
                  balanceConfigObj.openingBalanceRule.identifierMatchType ??
                  "CONTAINS",
                valueColumnIndex:
                  balanceConfigObj.openingBalanceRule.valueColumnIndex,
                calculationExpression:
                  balanceConfigObj.openingBalanceRule.calculationExpression,
                calculationColumns:
                  balanceConfigObj.openingBalanceRule.calculationColumns,
                regexPattern:
                  balanceConfigObj.openingBalanceRule.regexPattern,
                regexFlags: balanceConfigObj.openingBalanceRule.regexFlags,
                regexColumnIndex:
                  balanceConfigObj.openingBalanceRule.regexColumnIndex,
                regexCaptureGroup:
                  balanceConfigObj.openingBalanceRule.regexCaptureGroup ?? 1,
                xmlRecordPath:
                  balanceConfigObj.openingBalanceRule.xmlRecordPath ?? "",
                xmlValuePath:
                  balanceConfigObj.openingBalanceRule.xmlValuePath ?? "Amt",
                xmlConditionPath:
                  balanceConfigObj.openingBalanceRule.xmlConditionPath ??
                  "Tp.CdOrPrtry.Cd",
                xmlConditionValue:
                  balanceConfigObj.openingBalanceRule.xmlConditionValue ??
                  "PRCD",
                queryType: balanceConfigObj.openingBalanceRule.queryType,
                databaseQuery:
                  balanceConfigObj.openingBalanceRule.databaseQuery,
                queryParameters: ((
                  qp = balanceConfigObj.openingBalanceRule.queryParameters,
                ) =>
                  qp
                    ? {
                      ...qp,
                      reconDateOffset: Number(qp.reconDateOffset ?? 0),
                    }
                    : { sourceType: "SOURCE", reconDateOffset: 0 })(),
                fallbackValue:
                  balanceConfigObj.openingBalanceRule.fallbackValue,
                description: balanceConfigObj.openingBalanceRule.description,
                useConditionalFiltering:
                  balanceConfigObj.openingBalanceRule.useConditionalFiltering ?? false,
                searchDirection:
                  balanceConfigObj.openingBalanceRule.searchDirection ?? "FIRST",
                conditionLogic:
                  balanceConfigObj.openingBalanceRule.conditionLogic ?? "AND",
                conditions: (balanceConfigObj.openingBalanceRule.conditions || []).map(
                  (c: any) => ({
                    id: c.id ?? null,
                    columnIndex: c.columnIndex,
                    matchType: c.matchType ?? "CONTAINS",
                    value: c.value ?? null,
                    regexPattern: c.regexPattern ?? null,
                    regexFlags: c.regexFlags ?? null,
                  }),
                ),
              }
              : {
                // Default disabled opening balance rule when null from backend
                balanceType: "OPENING",
                enabled: false,
                sourceType: "FILE_EXTRACTION",
                extractionMethod: "RUNNING_BALANCE",
                staticRowPosition: "FIRST",
                identifierMatchType: "CONTAINS",
                regexCaptureGroup: 1,
                xmlRecordPath: "",
                xmlValuePath: "Amt",
                xmlConditionPath: "Tp.CdOrPrtry.Cd",
                xmlConditionValue: "PRCD",
                useConditionalFiltering: false,
                searchDirection: "FIRST",
                conditionLogic: "AND",
                conditions: [],
              },
            closingBalanceRule: balanceConfigObj.closingBalanceRule
              ? {
                id: balanceConfigObj.closingBalanceRule.id ?? null,
                balanceType: "CLOSING",
                enabled: balanceConfigObj.closingBalanceRule.enabled ?? true,
                sourceType:
                  balanceConfigObj.closingBalanceRule.sourceType ??
                  "FILE_EXTRACTION",
                extractionMethod:
                  balanceConfigObj.closingBalanceRule.sourceType ===
                    "CALCULATED"
                    ? "CALCULATE_FROM_TRANSACTIONS"
                    : balanceConfigObj.closingBalanceRule.sourceType ===
                      "DATABASE_QUERY"
                      ? "DATABASE_QUERY_BALANCE"
                      : (balanceConfigObj.closingBalanceRule
                        .extractionMethod ?? "RUNNING_BALANCE"),
                balanceColumnIndex:
                  balanceConfigObj.closingBalanceRule.balanceColumnIndex,
                staticColumnIndex:
                  balanceConfigObj.closingBalanceRule.staticColumnIndex,
                staticRowPosition:
                  balanceConfigObj.closingBalanceRule.staticRowPosition ??
                  "LAST",
                staticRowNumber:
                  balanceConfigObj.closingBalanceRule.staticRowNumber,
                identifierColumnIndex:
                  balanceConfigObj.closingBalanceRule.identifierColumnIndex,
                identifierValue:
                  balanceConfigObj.closingBalanceRule.identifierValue,
                identifierMatchType:
                  balanceConfigObj.closingBalanceRule.identifierMatchType ??
                  "CONTAINS",
                valueColumnIndex:
                  balanceConfigObj.closingBalanceRule.valueColumnIndex,
                calculationExpression:
                  balanceConfigObj.closingBalanceRule.calculationExpression,
                calculationColumns:
                  balanceConfigObj.closingBalanceRule.calculationColumns,
                regexPattern:
                  balanceConfigObj.closingBalanceRule.regexPattern,
                regexFlags: balanceConfigObj.closingBalanceRule.regexFlags,
                regexColumnIndex:
                  balanceConfigObj.closingBalanceRule.regexColumnIndex,
                regexCaptureGroup:
                  balanceConfigObj.closingBalanceRule.regexCaptureGroup ?? 1,
                xmlRecordPath:
                  balanceConfigObj.closingBalanceRule.xmlRecordPath ?? "",
                xmlValuePath:
                  balanceConfigObj.closingBalanceRule.xmlValuePath ?? "Amt",
                xmlConditionPath:
                  balanceConfigObj.closingBalanceRule.xmlConditionPath ??
                  "Tp.CdOrPrtry.Cd",
                xmlConditionValue:
                  balanceConfigObj.closingBalanceRule.xmlConditionValue ??
                  "CLBD",
                queryType: balanceConfigObj.closingBalanceRule.queryType,
                databaseQuery:
                  balanceConfigObj.closingBalanceRule.databaseQuery,
                queryParameters: ((
                  qp = balanceConfigObj.closingBalanceRule.queryParameters,
                ) =>
                  qp
                    ? {
                      ...qp,
                      reconDateOffset: Number(qp.reconDateOffset ?? -1),
                    }
                    : { sourceType: "SOURCE", reconDateOffset: -1 })(),
                calculationConfig: balanceConfigObj.closingBalanceRule
                  .calculationConfig
                  ? {
                    ...balanceConfigObj.closingBalanceRule
                      .calculationConfig,
                    transactionFilters:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .transactionFilters ??
                      balanceConfigObj.closingBalanceRule
                        .transactionFilters ??
                      [],
                    openingBalanceQuery: balanceConfigObj.closingBalanceRule
                      .calculationConfig.openingBalanceQuery ?? {
                      query: "",
                      parameters: {},
                    },
                    staticOpeningValue:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .staticOpeningValue ?? "0",
                    tranTypeSource:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .tranTypeSource ?? "use_step2_config",
                    debitOperation:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .debitOperation ?? "SUBTRACT",
                    creditOperation:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .creditOperation ?? "ADD",
                    useOpeningBalance:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .useOpeningBalance ?? true,
                    applyTransactionFiltering:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .applyTransactionFiltering ?? false,
                    filterLogic:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .filterLogic ?? "AND",
                    includeAllTransactions:
                      balanceConfigObj.closingBalanceRule.calculationConfig
                        .includeAllTransactions ?? true,
                  }
                  : undefined,
                fallbackValue:
                  balanceConfigObj.closingBalanceRule.fallbackValue,
                description: balanceConfigObj.closingBalanceRule.description,
                // Balance Verification fields
                verifyClosingBalance:
                  balanceConfigObj.closingBalanceRule.verifyClosingBalance ?? false,
                verificationWindowSize:
                  balanceConfigObj.closingBalanceRule.verificationWindowSize ?? 10,
                verificationDebitColIndex:
                  balanceConfigObj.closingBalanceRule.verificationDebitColIndex ?? null,
                verificationCreditColIndex:
                  balanceConfigObj.closingBalanceRule.verificationCreditColIndex ?? null,
                verificationTranTypeColIndex:
                  balanceConfigObj.closingBalanceRule.verificationTranTypeColIndex ?? null,
                verificationAmountColIndex:
                  balanceConfigObj.closingBalanceRule.verificationAmountColIndex ?? null,
                useConditionalFiltering:
                  balanceConfigObj.closingBalanceRule.useConditionalFiltering ?? false,
                searchDirection:
                  balanceConfigObj.closingBalanceRule.searchDirection ?? "LAST",
                conditionLogic:
                  balanceConfigObj.closingBalanceRule.conditionLogic ?? "AND",
                conditions: (balanceConfigObj.closingBalanceRule.conditions || []).map(
                  (c: any) => ({
                    id: c.id ?? null,
                    columnIndex: c.columnIndex,
                    matchType: c.matchType ?? "CONTAINS",
                    value: c.value ?? null,
                    regexPattern: c.regexPattern ?? null,
                    regexFlags: c.regexFlags ?? null,
                  }),
                ),
              }
              : {
                // Default disabled closing balance rule when null from backend
                balanceType: "CLOSING",
                enabled: false,
                sourceType: "FILE_EXTRACTION",
                extractionMethod: "RUNNING_BALANCE",
                staticRowPosition: "LAST",
                identifierMatchType: "CONTAINS",
                regexCaptureGroup: 1,
                xmlRecordPath: "",
                xmlValuePath: "Amt",
                xmlConditionPath: "Tp.CdOrPrtry.Cd",
                xmlConditionValue: "CLBD",
                useConditionalFiltering: false,
                searchDirection: "LAST",
                conditionLogic: "AND",
                conditions: [],
              },
          };
        }

        if (fileTypeObj?.columns && Array.isArray(fileTypeObj.columns)) {
          this.initializeColumnMappings(fileTypeObj.columns);

          // Derive verificationAmountMode from loaded data
          if (this.balanceConfig.closingBalanceRule?.verificationAmountColIndex != null) {
            this.verificationAmountMode = 'signed';
          } else {
            this.verificationAmountMode = 'split';
          }
        } else {
          this.initializeColumnMappings();
        }

        // Load file value bindings
        if (fileTypeObj?.fileValueBindings && Array.isArray(fileTypeObj.fileValueBindings)) {
          this.fileValueBindings = fileTypeObj.fileValueBindings.map((b: any) => {
            // Derive a fallback header from the targetField label if header is null/empty
            const derivedHeader = (() => {
              if (b.header || b.description) return b.header ?? b.description;
              for (const group of this.FILE_VALUE_TARGET_FIELDS) {
                const match = group.fields.find((f: any) => f.value === b.targetField);
                if (match) return match.label.split(' — ')[1] ?? match.label;
              }
              return b.targetField ?? '';
            })();
            return {
              id: b.id ?? null,
              targetField: b.targetField ?? 'columnF',
              sourceRow: b.sourceRow ?? 0,
              sourceColIndex: b.sourceColIndex ?? null,
              sourceStartPosition: b.sourceStartPosition ?? null,
              sourceEndPosition: b.sourceEndPosition ?? null,
              regexPattern: b.regexPattern ?? null,
              regexGroup: b.regexGroup ?? 0,
              header: derivedHeader,
              enabled: b.enabled ?? true,
              extractionMode: b.extractionMode ?? 'FIXED_POSITION',
              identifierColumn: b.identifierColumn ?? null,
              identifierMatchType: b.identifierMatchType ?? 'CONTAINS',
              identifierValue: b.identifierValue ?? null,
              valueExtractionType: b.valueExtractionType ?? 'SAME_CELL_AFTER_MARKER',
              valueColumn: b.valueColumn ?? null,
              scopeMode: b.scopeMode ?? 'GLOBAL',
              _extractionMode: (b.sourceColIndex !== null && b.sourceColIndex !== undefined) ? 'column' : 'position',
            };
          });
        } else {
          this.fileValueBindings = [];
        }

        this.loading = false;
        this.renderPreview();

        // Don't auto-load preview - let user click the preview button manually
        // Preview data will be loaded when user clicks "Test Preview" button in Step 4
      },
      error: (err) => {
        this.loading = false;
        this.snackBar.alertError(err.message);
      },
    });
  }

  testPreview(): void {
    // Reset previewId to ensure a fresh preview request instead of using cached data
    this.previewId = "";

    // Guard: sourceType must be present in the body — backend looks up the
    // file config by (fileConfigId, glMaintenanceId, sourceType).
    if (
      !this.basicConfig.fileConfigId ||
      !this.basicConfig.glMaintenanceId ||
      !this.basicConfig.sourceType
    ) {
      this.snackBar.alertError(
        "Missing GL Maintenance / File Configuration / Source Type. Please revisit Step 1.",
      );
      return;
    }

    const configData = this.buildConfigData();

    // NOTE: /api/v1/gfr/preview only reads reconDate, page, size, sort,
    // direction, searchValue, previewId from the query string. Everything
    // else (glMaintenanceId, fileConfigId, sourceType, mgtType) travels in
    // the request body via buildConfigData().
    const params = new HttpParams()
      .set("reconDate", this.previewConfig.previewDate!)
      .set("page", String(Math.max(0, this.currentPage - 1)))
      .set("size", String(this.pageSize))
      .set("searchValue", this.filterText)
      .set("previewId", this.previewId)
      .set("sort", this.sortKey)
      .set("direction", this.sortDir);

    this.previewLoading = true;
    this.loading = true;

    this.rows = [];
    this.headers = [];
    this.previewQuality = null;
    this.totalElements = 0;
    this.totalPages = 0;
    this.currentPage = 1;
    this.pageSize = 10;

    this.service.previewConfig(configData, params).subscribe({
      next: (res: any) => {
        this.previewLoading = false;
        this.loading = false;
        this.previewLoaded = true;

        //setup previewId - this is used to fetch data from backend cache since data is not stored in a db during preview
        if (!this.previewId) {
          this.previewId = res.previewId;
        }

        this.headers = Array.isArray(res.headers) ? res.headers : [];
        this.rows = Array.isArray(res.rows) ? res.rows : [];
        this.previewQuality = res.aiReadQuality || null;
        this.currentPage = typeof res.page === "number" ? res.page + 1 : 1;
        this.pageSize = typeof res.size === "number" ? res.size : this.pageSize;
        this.rowsPerPage = this.pageSize;
        this.totalElements =
          typeof res.totalElements === "number" ? res.totalElements : 0;
        this.totalPages =
          typeof res.totalPages === "number"
            ? res.totalPages
            : Math.max(1, Math.ceil(this.totalElements / this.pageSize));

        this.applyHeaderLabels();

        // Automatically run RRN preview after loading preview data
        if (this.pipeline && this.pipeline.length > 0) {
          this.runPreview();
        }
      },
      error: (err: any) => {
        this.previewLoading = false;
        this.loading = false;
        this.previewLoaded = false;
        this.snackBar.alertError(
          "Preview test failed: " + err?.error?.message,
        );
      },
    });
  }

  private buildConfigData() {
    const columnsData = this.columnMappings
      .filter((col: any) => {
        // Only include columns that have an actual mapping defined
        // Unmapped columns (no colIndex, no positions, no xmlPath) are excluded
        // from the payload — they are always re-derived from COLUMN_FIELDS on load
        const hasMappingForDelimited =
          col.colIndex !== null &&
          col.colIndex !== undefined &&
          col.colIndex !== "";
        const hasMappingForFixedWidth =
          (col.startPosition !== null &&
            col.startPosition !== undefined &&
            col.startPosition !== "") ||
          (col.endPosition !== null &&
            col.endPosition !== undefined &&
            col.endPosition !== "");
        const hasMappingForXml = col.xmlPath && col.xmlPath.trim() !== "";
        const hasMappingForBridge =
          col.advancedType === "bridge" &&
          col.bridgeColumnName !== null &&
          col.bridgeColumnName !== undefined &&
          col.bridgeColumnName !== "";
        return (
          hasMappingForDelimited ||
          hasMappingForFixedWidth ||
          hasMappingForXml ||
          hasMappingForBridge
        );
      })
      .map((col: any) => {
        const colIndex =
          col.colIndex === "" || col.colIndex === null
            ? null
            : typeof col.colIndex === "string"
              ? parseInt(col.colIndex)
              : col.colIndex;

        const startPosition =
          col.startPosition === "" || col.startPosition === null
            ? null
            : typeof col.startPosition === "string"
              ? parseInt(col.startPosition)
              : col.startPosition;

        const endPosition =
          col.endPosition === "" || col.endPosition === null
            ? null
            : typeof col.endPosition === "string"
              ? parseInt(col.endPosition)
              : col.endPosition;

        // Parse xmlPath to extract attributeName if format is "Tag@attribute"
        let xmlPath = col.xmlPath || null;
        let attributeName = null;

        if (
          col.extractionType === "attribute" &&
          xmlPath &&
          xmlPath.includes("@")
        ) {
          const parts = xmlPath.split("@");
          xmlPath = parts[0];
          attributeName = parts[1] || null;
        }

        return {
          id: col.id || null,
          colName: col.colName,
          colIndex: colIndex,
          format: col.format,
          mandatory: col.mandatory,
          advancedType: col.advancedType != null ? col.advancedType : null,
          startPosition: col.startPosition != null ? col.startPosition : null,
          endPosition: col.endPosition != null ? col.endPosition : null,
          regexPattern: col.regexPattern != null ? col.regexPattern : null,
          regexGroup: col.regexGroup != null ? col.regexGroup : null,
          bridgeColumnName:
            col.bridgeColumnName != null ? col.bridgeColumnName : null,
          comparisonSourceColumnName:
            col.comparisonSourceColumnName != null
              ? col.comparisonSourceColumnName
              : null,
          comparisonBridgeColumnName:
            col.comparisonBridgeColumnName != null
              ? col.comparisonBridgeColumnName
              : null,
          type: col.type,
          header: col.header,
          // XML-specific fields
          xmlPath: xmlPath,
          extractionType: col.extractionType || null,
          attributeName: attributeName,
          defaultValue: col.defaultValue || null,
        };
      });

    // Build lineFilters array with all new fields
    const lineFilters = this.lineConfig.lineFilters.map((filter) => ({
      id: filter.id ?? null,
      type: filter.type,
      value: filter.value || "",
      enabled: filter.enabled,
      priority: filter.priority,

      // New enhanced filtering fields
      applyTo: filter.applyTo,
      columnIndex: filter.columnIndex,
      negate: filter.negate,
      logicOperator: filter.logicOperator,
      groupId: filter.groupId,
      groupLogic: filter.groupLogic,
      action: filter.action,
      caseSensitive: filter.caseSensitive,

      // Regex fields
      regexFlags: filter.regexFlags || null,
      captureGroup: filter.captureGroup ?? 0,

      // Documentation
      description: filter.description,
    }));

    const trantypeFilter = {
      id: this.lineConfig.tranTypeFilterId,
      tranTypeIdentifier: this.lineConfig.tranTypeIdentifier,
      tranTypeIdentifierValue: this.lineConfig.tranTypeIdentifierValue || null,
      staticTranType: this.lineConfig.staticTranType,

      // Send both legacy single identifiers and new array identifiers
      debitIdentifier:
        this.lineConfig.debitIdentifiers.length > 0
          ? this.lineConfig.debitIdentifiers[0]
          : null, // For backward compatibility
      creditIdentifier:
        this.lineConfig.creditIdentifiers.length > 0
          ? this.lineConfig.creditIdentifiers[0]
          : null, // For backward compatibility
      debitIdentifiers: this.lineConfig.debitIdentifiers,
      creditIdentifiers: this.lineConfig.creditIdentifiers,
      // Negative amount handling
      hasNegativeAmounts: this.lineConfig.hasNegativeAmounts,
      negativeAmountHandling: this.lineConfig.negativeAmountHandling,

      // Unmatched/inverse fallback
      unmatchedTranType: this.lineConfig.unmatchedTranType,

      // Per-side identification methods
      debitIdentifierMethod: this.lineConfig.debitIdentifierMethod,
      creditIdentifierMethod: this.lineConfig.creditIdentifierMethod,

      colName: this.lineConfig.colName || null,
    };

    const rrnPipeline = {
      id: this.referencePipeline?.id ?? null,
      createdBy: this.referencePipeline?.createdBy ?? null,
      createdAt: this.referencePipeline?.createdAt ?? null,
      updatedBy: this.referencePipeline?.updatedBy ?? null,
      updatedAt: this.referencePipeline?.updatedAt ?? null,
      rules: (this.pipeline || []).map((rule) => {
        // For XML, convert colIndexes to xmlPaths
        let cols: any[] = rule.colIndexes || [];
        let xmlPaths: string[] | null = null;

        if (this.basicConfig.parsingMethod === "xml" && cols.length > 0) {
          // Map indices to XML paths
          xmlPaths = cols
            .map((idx: number) => {
              const column = this.columnMappings[idx];
              if (column && column.xmlPath) {
                // Parse xmlPath to get just the path (strip @attribute if present)
                let xmlPath = column.xmlPath;
                if (
                  column.extractionType === "attribute" &&
                  xmlPath.includes("@")
                ) {
                  xmlPath = xmlPath.split("@")[0];
                }
                return xmlPath;
              }
              return null;
            })
            .filter((p: any) => p !== null) as string[];

          // For XML, don't send cols (indices), only send xmlPaths
          cols = [];
        }

        return {
          id: rule.id ?? null,
          name: rule.name,
          type: rule.type,
          fallbackValue: rule.fallbackValue || null,
          priorityOrder: rule.priorityOrder,
          colIndex: rule.colIndex ?? null,
          conditionLogic: rule.conditionLogic || "AND",
          startPosition: rule.startPosition ?? null,
          endPosition: rule.endPosition ?? null,
          value: null, // Not used in frontend currently
          cols: cols,
          xmlPaths: xmlPaths,
          separator: rule.sep || null,
          prefix: rule.prefix || null,
          suffix: rule.suffix || null,
          regex: rule.regex || null,
          flags: rule.flags || null,
          captureGroup: rule.captureGroup ?? null,
          substrStart: rule.substrStart ?? null,
          substrLen: rule.substrLen ?? null,
          trimResult: rule.trim ?? true,
          xmlPath: rule.xmlPath || null,
          attributeName: rule.attributeName || null,
          conditions: (rule.conditions || []).map((cond) => ({
            col: cond.col,
            operator: cond.operator,
            value: cond.value,
            caseSensitive: cond.caseSensitive ?? false,
          })),
          postProcessSteps:
            rule.transforms && rule.transforms.length > 0
              ? rule.transforms
              : null,
        };
      }),
    };

    // Build balance configuration
    const balanceConfiguration = this.balanceConfig.enabled
      ? {
        id: this.balanceConfig.id ?? null,
        enabled: this.balanceConfig.enabled,
        balanceSheetIndex: this.balanceConfig.balanceSheetIndex ?? null,
        useTransactionFilters: this.balanceConfig.useTransactionFilters || false,
        multiBalanceMode: this.balanceConfig.multiBalanceMode || false,
        multiBalanceIdentifierCol: this.balanceConfig.multiBalanceMode
          ? (this.balanceConfig.multiBalanceIdentifierCol ?? null)
          : null,
        multiBalanceOpeningCol: this.balanceConfig.multiBalanceMode
          ? (this.balanceConfig.multiBalanceOpeningCol ?? null)
          : null,
        multiBalanceClosingCol: this.balanceConfig.multiBalanceMode
          ? (this.balanceConfig.multiBalanceClosingCol ?? null)
          : null,
        multiBalanceSkipHeaderRows: this.balanceConfig.multiBalanceMode
          ? (this.balanceConfig.multiBalanceSkipHeaderRows ?? 1)
          : null,
        openingBalanceRule: (!this.balanceConfig.multiBalanceMode && this.balanceConfig.openingBalanceRule?.enabled)
          ? {
            id: this.balanceConfig.openingBalanceRule.id ?? null,
            balanceType: this.balanceConfig.openingBalanceRule.balanceType,
            enabled: this.balanceConfig.openingBalanceRule.enabled,
            sourceType:
              this.balanceConfig.openingBalanceRule.sourceType ??
              "FILE_EXTRACTION",

            // Database Query fields — only sent for DATABASE_QUERY
            queryType:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "DATABASE_QUERY"
                ? (this.balanceConfig.openingBalanceRule.queryType ?? null)
                : null,
            databaseQuery:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "DATABASE_QUERY"
                ? (this.balanceConfig.openingBalanceRule.databaseQuery ??
                  null)
                : null,
            queryParameters:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "DATABASE_QUERY"
                ? (() => {
                  const qp =
                    this.balanceConfig.openingBalanceRule.queryParameters;
                  if (!qp) return null;
                  return {
                    ...qp,
                    reconDateOffset: Number(qp.reconDateOffset ?? 0),
                  };
                })()
                : null,

            // FILE_EXTRACTION fields — only sent for FILE_EXTRACTION
            // DATABASE_QUERY sends stable marker; CALCULATED not applicable for opening
            extractionMethod:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.extractionMethod ??
                  null)
                : null,
            balanceColumnIndex:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .balanceColumnIndex ?? null)
                : null,
            useConditionalFiltering:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .useConditionalFiltering ?? false)
                : false,
            searchDirection:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.searchDirection ??
                  "FIRST")
                : null,
            conditionLogic:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.conditionLogic ??
                  "AND")
                : null,
            conditions:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.conditions?.map(
                  (cond) => ({
                    columnIndex: cond.columnIndex,
                    matchType: cond.matchType,
                    value: cond.value ?? null,
                    regexPattern: cond.regexPattern ?? null,
                    regexFlags: cond.regexFlags ?? null,
                  }),
                ) ?? [])
                : [],
            staticColumnIndex:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .staticColumnIndex ?? null)
                : null,
            staticRowPosition:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .staticRowPosition ?? null)
                : null,
            staticRowNumber:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.staticRowNumber ??
                  null)
                : null,
            identifierColumnIndex:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .identifierColumnIndex ?? null)
                : null,
            identifierValue:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.identifierValue ??
                  null)
                : null,
            identifierMatchType:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .identifierMatchType ?? null)
                : null,
            valueColumnIndex:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.valueColumnIndex ??
                  null)
                : null,
            calculationExpression:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .calculationExpression ?? null)
                : null,
            calculationColumns:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .calculationColumns ?? null)
                : null,
            regexPattern:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.regexPattern ??
                  null)
                : null,
            regexFlags:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.regexFlags ?? null)
                : null,
            regexColumnIndex:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.regexColumnIndex ??
                  null)
                : null,
            regexCaptureGroup:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .regexCaptureGroup ?? null)
                : null,
            xmlRecordPath:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.xmlRecordPath ??
                  null)
                : null,
            xmlValuePath:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.xmlValuePath ??
                  null)
                : null,
            xmlConditionPath:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule.xmlConditionPath ??
                  null)
                : null,
            xmlConditionValue:
              this.balanceConfig.openingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.openingBalanceRule
                  .xmlConditionValue ?? null)
                : null,
            fallbackValue:
              this.balanceConfig.openingBalanceRule.fallbackValue ?? null,
            description:
              this.balanceConfig.openingBalanceRule.description ?? null,
          }
          : null,
        closingBalanceRule: (!this.balanceConfig.multiBalanceMode && this.balanceConfig.closingBalanceRule?.enabled)
          ? {
            id: this.balanceConfig.closingBalanceRule.id ?? null,
            balanceType: this.balanceConfig.closingBalanceRule.balanceType,
            enabled: this.balanceConfig.closingBalanceRule.enabled,
            sourceType:
              this.balanceConfig.closingBalanceRule.sourceType ??
              "FILE_EXTRACTION",

            // Database Query fields — only sent for DATABASE_QUERY
            queryType:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "DATABASE_QUERY"
                ? (this.balanceConfig.closingBalanceRule.queryType ?? null)
                : null,
            databaseQuery:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "DATABASE_QUERY"
                ? (this.balanceConfig.closingBalanceRule.databaseQuery ??
                  null)
                : null,
            queryParameters:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "DATABASE_QUERY"
                ? (() => {
                  const qp =
                    this.balanceConfig.closingBalanceRule.queryParameters;
                  if (!qp) return null;
                  return {
                    ...qp,
                    reconDateOffset: Number(qp.reconDateOffset ?? -1),
                  };
                })()
                : null,

            // Calculated Balance Configuration — only sent for CALCULATED
            calculationConfig:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "CALCULATED" &&
                this.balanceConfig.closingBalanceRule.calculationConfig
                ? {
                  useOpeningBalance:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.useOpeningBalance ?? true,
                  openingBalanceSource:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.openingBalanceSource ??
                    "opening_rule",
                  staticOpeningValue:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.staticOpeningValue ?? null,
                  openingBalanceQuery: (() => {
                    const oq: any =
                      this.balanceConfig.closingBalanceRule
                        .calculationConfig.openingBalanceQuery;
                    if (!oq || !oq.query) return null;
                    return oq;
                  })(),
                  applyTransactionFiltering:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.applyTransactionFiltering ??
                    false,
                  transactionFilters:
                    this.balanceConfig.closingBalanceRule.calculationConfig.transactionFilters?.map(
                      (filter) => ({
                        id: filter.id ?? null,
                        type: filter.type,
                        value: filter.value || "",
                        enabled: filter.enabled ?? true,
                        priority: filter.priority,
                        applyTo: filter.applyTo,
                        columnIndex: filter.columnIndex ?? null,
                        action: filter.action,
                        negate: filter.negate ?? false,
                        logicOperator: filter.logicOperator ?? "AND",
                        caseSensitive: filter.caseSensitive ?? false,
                        regexFlags: filter.regexFlags || null,
                        captureGroup: filter.captureGroup ?? 0,
                        description: filter.description ?? null,
                      }),
                    ) ?? [],
                  filterLogic:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.filterLogic ?? "AND",
                  tranTypeSource:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.tranTypeSource ??
                    "use_step2_config",
                  customTranTypeConfig:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.tranTypeSource === "custom"
                      ? (this.balanceConfig.closingBalanceRule
                        .calculationConfig.customTranTypeConfig ?? null)
                      : null,
                  debitOperation:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.debitOperation ?? "SUBTRACT",
                  creditOperation:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.creditOperation ?? "ADD",
                  includeAllTransactions:
                    this.balanceConfig.closingBalanceRule
                      .calculationConfig.includeAllTransactions ?? true,
                }
                : null,

            // FILE_EXTRACTION fields — only sent for FILE_EXTRACTION
            // Stable markers: DATABASE_QUERY → "DATABASE_QUERY_BALANCE", CALCULATED → "CALCULATE_FROM_TRANSACTIONS"
            extractionMethod:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.extractionMethod ??
                  null)
                : null,
            balanceColumnIndex:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .balanceColumnIndex ?? null)
                : null,
            useConditionalFiltering:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .useConditionalFiltering ?? false)
                : false,
            searchDirection:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.searchDirection ??
                  "LAST")
                : null,
            conditionLogic:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.conditionLogic ??
                  "AND")
                : null,
            conditions:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.conditions?.map(
                  (cond) => ({
                    columnIndex: cond.columnIndex,
                    matchType: cond.matchType,
                    value: cond.value ?? null,
                    regexPattern: cond.regexPattern ?? null,
                    regexFlags: cond.regexFlags ?? null,
                  }),
                ) ?? [])
                : [],
            staticColumnIndex:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .staticColumnIndex ?? null)
                : null,
            staticRowPosition:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .staticRowPosition ?? null)
                : null,
            staticRowNumber:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.staticRowNumber ??
                  null)
                : null,
            identifierColumnIndex:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .identifierColumnIndex ?? null)
                : null,
            identifierValue:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.identifierValue ??
                  null)
                : null,
            identifierMatchType:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .identifierMatchType ?? null)
                : null,
            valueColumnIndex:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.valueColumnIndex ??
                  null)
                : null,
            calculationExpression:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .calculationExpression ?? null)
                : null,
            calculationColumns:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .calculationColumns ?? null)
                : null,
            regexPattern:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.regexPattern ??
                  null)
                : null,
            regexFlags:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.regexFlags ?? null)
                : null,
            regexColumnIndex:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.regexColumnIndex ??
                  null)
                : null,
            regexCaptureGroup:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .regexCaptureGroup ?? null)
                : null,
            xmlRecordPath:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.xmlRecordPath ??
                  null)
                : null,
            xmlValuePath:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.xmlValuePath ??
                  null)
                : null,
            xmlConditionPath:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule.xmlConditionPath ??
                  null)
                : null,
            xmlConditionValue:
              this.balanceConfig.closingBalanceRule.sourceType ===
                "FILE_EXTRACTION"
                ? (this.balanceConfig.closingBalanceRule
                  .xmlConditionValue ?? null)
                : null,
            fallbackValue:
              this.balanceConfig.closingBalanceRule.fallbackValue ?? null,
            description:
              this.balanceConfig.closingBalanceRule.description ?? null,
            // Balance Verification fields
            verifyClosingBalance:
              this.balanceConfig.closingBalanceRule.verifyClosingBalance ?? false,
            verificationWindowSize:
              this.balanceConfig.closingBalanceRule.verifyClosingBalance
                ? (this.balanceConfig.closingBalanceRule.verificationWindowSize ?? 10)
                : null,
            verificationDebitColIndex:
              this.balanceConfig.closingBalanceRule.verifyClosingBalance
                ? (this.balanceConfig.closingBalanceRule.verificationDebitColIndex ?? null)
                : null,
            verificationCreditColIndex:
              this.balanceConfig.closingBalanceRule.verifyClosingBalance
                ? (this.balanceConfig.closingBalanceRule.verificationCreditColIndex ?? null)
                : null,
            verificationTranTypeColIndex:
              this.balanceConfig.closingBalanceRule.verifyClosingBalance
                ? (this.balanceConfig.closingBalanceRule.verificationTranTypeColIndex ?? null)
                : null,
            verificationAmountColIndex:
              this.balanceConfig.closingBalanceRule.verifyClosingBalance
                ? (this.balanceConfig.closingBalanceRule.verificationAmountColIndex ?? null)
                : null,
          }
          : null,
      }
      : null;

    // Generate unique config name: {glMaintenanceId}~{fileConfigId}{mgtType}
    const configName = this.generateConfigName();

    const configData = {
      id: null,
      ...this.basicConfig,
      sessionName: this.basicConfig.sessionName || null,
      configName,
      lineFilters,
      trantypeFilter,
      columns: columnsData,
      referencePipeline: rrnPipeline,
      balanceConfig: balanceConfiguration,
      amountComputationEnabled: this.amountComputationEnabled || false,
      amountAdjustments: this.amountComputationEnabled
        ? this.amountAdjustments.filter(a => a.enabled).map((a, i) => ({
          id: a.id ?? null,
          columnIndex: a.columnIndex,
          operation: a.operation,
          label: a.label || null,
          enabled: a.enabled,
          priority: i + 1,
        }))
        : [],
      fileValueBindings: (this.fileValueBindings || [])
        .filter((b) => b.enabled !== false)
        .map((b) => ({
          id: b.id ?? null,
          targetField: b.targetField,
          sourceRow: b.extractionMode === 'FIXED_POSITION' ? (b.sourceRow ?? 0) : null,
          sourceColIndex: b.extractionMode === 'FIXED_POSITION' && b._extractionMode === 'column' ? b.sourceColIndex : null,
          sourceStartPosition: b.extractionMode === 'FIXED_POSITION' && b._extractionMode === 'position' ? b.sourceStartPosition : null,
          sourceEndPosition: b.extractionMode === 'FIXED_POSITION' && b._extractionMode === 'position' ? b.sourceEndPosition : null,
          regexPattern: b.regexPattern || null,
          regexGroup: b.regexGroup ?? 0,
          header: b.header != null && b.header !== '' ? b.header : null,
          enabled: b.enabled,
          extractionMode: b.extractionMode ?? 'FIXED_POSITION',
          identifierColumn: b.identifierColumn ?? null,
          identifierMatchType: b.identifierMatchType ?? 'CONTAINS',
          identifierValue: b.identifierValue || null,
          valueExtractionType: b.valueExtractionType ?? 'SAME_CELL_AFTER_MARKER',
          valueColumn: b.valueColumn ?? null,
          scopeMode: b.scopeMode ?? 'GLOBAL',
        })),
    };

    console.log("buildConfigData - Request body being sent:", {
      moduleTypeId: configData.moduleTypeId,
      sessionId: configData.sessionId,
      glMaintenanceId: configData.glMaintenanceId,
      fileConfigId: configData.fileConfigId,
      fullConfig: configData,
    });

    return configData;
  }

  private generateConfigName(): string {
    const glId = this.basicConfig.glMaintenanceId || "";
    const fileId = this.basicConfig.fileConfigId || "";
    const mgtType = this.basicConfig.mgtType?.toUpperCase() || "";

    return `${glId}~${fileId}${mgtType}`;
  }

  saveConfiguration() {
    this.loading = true;

    const configData = this.buildConfigData();
    if (this.isEditMode && this.editingConfigId) {
      configData.id = this.editingConfigId;
    }

    const apiCall = this.isEditMode
      ? this.service.updateConfiguration(configData)
      : this.service.createConfiguration(configData);

    apiCall.subscribe({
      next: (res) => {
        this.loading = false;
        this.snackBar.alertSuccess(`Configuration ${this.isEditMode ? "updated" : "created"} successfully`);

        this.showOnSuccessDialog();
      },
      error: (err) => {
        this.loading = false;
        this.snackBar.alertError(
          `Failed to ${this.isEditMode ? "update" : "create"} configuration: ${err.message}`,
        );
      },
    });
  }

  currentStep = 1;

  basicConfig: BasicConfig = {
    moduleTypeId: null,
    moduleTypeName: "",
    hasSessions: false,
    hasBridgeFile: false,
    sessionId: null,
    sessionName: "",
    glMaintenanceId: null,
    glMaintenanceName: "",
    fileConfigId: null,
    fileConfigName: "",
    sourceType: "",
    mgtType: "",
    parsingMethod: "delimited",
    delimiter: "|",
    customDelimiter: "",
    amountFormat: "split_columns",
    totalColumns: 0,
    // Excel-specific
    dataSheetIndexes: [0],
    fileExtension: "",
    // XML-specific
    recordPath: "",
    namespace: "",
    useNamespace: false,
  };

  lineConfig: LineConfig = {
    lineFilterId: null,
    lineFilters: [],
    skipHeaderLines: 0, // Keep for backward compatibility
    skipFooterLines: 0, // Keep for backward compatibility
    tranTypeFilterId: null,
    tranTypeIdentifier: "column",
    tranTypeIdentifierValue: "",
    staticTranType: "D", // For static_type method

    // Legacy single identifiers (backward compatibility)
    debitIdentifier: "",
    creditIdentifier: "",

    // New array-based identifiers
    debitIdentifiers: [],
    creditIdentifiers: [],

    // Negative amount handling
    hasNegativeAmounts: false,
    negativeAmountHandling: "ignore",

    // Unmatched/inverse fallback
    unmatchedTranType: "unknown",

    // Per-side identification methods
    debitIdentifierMethod: "column",
    creditIdentifierMethod: "column",

    colName: "",
  };

  previewConfig: PreviewConfig = {
    previewDate: "",
  };

  columnMappings: ColumnMapping[] = [];
  searchTerm = "";
  useAiMapping = false;
  showAiMappingModal = false;

  // AI mapping modal state
  aiMappingDate = "";
  aiMappingFileName = "";
  aiMappingFile: File | null = null;
  aiMappingText = "";
  aiMappingHeaders: any[] = [];
  aiMappingRows: any[][] = [];
  // AI read verdict for the loaded file (null when the file was not read by the AI path)
  aiMappingQuality: any = null;
  aiMappingLoaded = false;
  aiMappingLoading = false;
  aiMappingMapping = false;
  aiMappingDragActive = false;
  aiMappingView: "original" | "configure" | "output" = "original";
  aiMappingSuggestions: AiMappingSuggestion[] = [];
  aiMappingModel = "";
  aiMappingError = "";
  aiMappingJobId = "";
  aiMappingApplyMessage = "";
  // Document analysis returned by the AI: skipped header/footer lines,
  // transaction count, how it identified them, and the parsing-method suggestion.
  aiMappingDocument: {
    transactionCount?: number;
    headerLines?: { line?: number; text?: string }[];
    footerLines?: { line?: number; text?: string }[];
    identification?: string;
  } | null = null;
  aiMappingParsingSuggestion: {
    method?: string;
    reason?: string;
    delimiter?: string;
    amountFormat?: string;
    totalColumns?: number;
  } | null = null;
  aiMappingTransactionType: AiMappingTransactionType | null = null;
  aiMappingReadSettingsApplied = false;
  /** How many stale column mappings were cleared while applying reading settings. */
  aiMappingStaleCleared = 0;
  aiMappingElapsed = 0;
  aiMappingJobStatus = "";
  private aiMappingStartedAt = 0;
  private aiMappingPollTimer: any = null;
  private aiMappingPollCount = 0;
  previewData: PreviewRow[] = [];
  rawFileContent = "";
  previewLoading = false;
  balanceExtractionLoading = false;
  today: string = new Date().toISOString().slice(0, 10);

  // XML-specific properties
  xmlContent: string = "";
  xmlTree: XMLTreeNode | null = null;
  xmlValidationStatus: XMLValidationStatus | null = null;
  private expandedNodes: Set<string> = new Set(); // Track expanded node paths
  copiedItem: string | null = null; // Track currently copied item for visual feedback

  // Expose constants to template
  MGT_TYPES = MGT_TYPES;
  readonly DELIMITER_OPTIONS = DELIMITER_OPTIONS;
  readonly PARSING_METHODS = PARSING_METHODS;
  readonly LINE_IDENTIFIER_TYPES = LINE_IDENTIFIER_TYPES;
  readonly TRANSACTION_IDENTIFIER_TYPES = TRANSACTION_IDENTIFIER_TYPES;
  readonly NEGATIVE_AMOUNT_HANDLING_TYPES = NEGATIVE_AMOUNT_HANDLING_TYPES;
  readonly UNMATCHED_TRAN_TYPES = UNMATCHED_TRAN_TYPES;
  readonly IDENTIFIER_METHODS = IDENTIFIER_METHODS;
  COLUMN_FIELDS = COLUMN_FIELDS;

  onBasicConfigChange(): void {
    // Config name is no longer needed - using config ID as reference
    this.triggerAutosave();
  }

  onParsingMethodChange(): void {
    // The OCR method reads every file through the AI/OCR model
    this.basicConfig.alwaysUseAiRead = this.basicConfig.parsingMethod === "ocr";
    // Only reinitialize if we have data in basicConfig (not during initial load).
    // PDF/OCR still map columns by index, so keep the existing mapping rows.
    if (
      (this.basicConfig.glMaintenanceId || this.basicConfig.fileConfigId) &&
      this.basicConfig.parsingMethod !== "pdf" &&
      this.basicConfig.parsingMethod !== "ocr"
    ) {
      this.initializeColumnMappings();
    }
    this.triggerAutosave();
  }

  /** Column-index-based mapping applies to delimited files, PDF text extraction and AI/OCR reads. */
  isColumnIndexParsing(): boolean {
    return (
      this.basicConfig.parsingMethod === "delimited" ||
      this.basicConfig.parsingMethod === "pdf" ||
      this.basicConfig.parsingMethod === "ocr"
    );
  }

  // Generic change handler for any config field
  onConfigChange(): void {
    this.triggerAutosave();
  }

  initializeColumnMappings(columnsFromBackend?: ColumnMapping[]): void {
    if (columnsFromBackend && columnsFromBackend.length) {
      this.columnMappings = columnsFromBackend.map((col) => {
        // Combine xmlPath and attributeName for UI display (Tag@attribute format)
        let xmlPathDisplay = col.xmlPath ?? "";
        if (col.extractionType === "attribute" && col.attributeName) {
          xmlPathDisplay = `${col.xmlPath}@${col.attributeName}`;
        }

        return {
          id: col.id ?? null,
          colName: col.colName ?? col.colName ?? "",
          type: col.type ?? "text",
          required: col.required ?? false,
          header: col.header ?? "",
          colIndex: col.colIndex != null ? col.colIndex : null,
          startPosition: col.startPosition != null ? col.startPosition : null,
          endPosition: col.endPosition != null ? col.endPosition : null,
          format: col.format ?? this.getDefaultFormat(col.type ?? "text"),
          mandatory: col.mandatory ?? false,

          // XML fields - combine path and attribute for UI
          xmlPath: xmlPathDisplay,
          extractionType: col.extractionType ?? "element",
          attributeName: col.attributeName ?? "", // Keep for reference
          defaultValue: col.defaultValue ?? "",

          // --- NEW: Regex fields ---
          regexPattern: col.regexPattern ?? "",
          regexGroup: col.regexGroup != null ? col.regexGroup : null,

          // --- Bridge extraction fields ---
          bridgeColumnName:
            col.bridgeColumnName != null ? col.bridgeColumnName : null,
          comparisonSourceColumnName:
            col.comparisonSourceColumnName != null
              ? col.comparisonSourceColumnName
              : null,
          comparisonBridgeColumnName:
            col.comparisonBridgeColumnName != null
              ? col.comparisonBridgeColumnName
              : null,

          // --- UPDATED: Advanced Type logic ---
          advancedType:
            // 1. Check if it's a Bridge extraction (unambiguous — bridgeColumnName only ever set for this type)
            col.bridgeColumnName != null
              ? "bridge"
              : // 2. Check if it's a Regex extraction
              (col.regexPattern && col.regexPattern.trim() !== "") ||
                col.regexGroup != null
                ? "regex"
                : // 3. Check if it's a Start-End extraction
                col.startPosition != null ||
                  col.endPosition != null ||
                  (col.defaultValue && col.defaultValue.trim() !== "")
                  ? "start-end"
                  : // 4. Default to None
                  "none",
        };
      });

      // Append any COLUMN_FIELDS entries not present in the saved config
      // (handles newly added columns that didn't exist when config was first saved)
      const savedColNames = new Set(this.columnMappings.map((c) => c.colName));
      const missingColumns = COLUMN_FIELDS.filter(
        (field) => !savedColNames.has(field.colName),
      ).map((field) => ({
        ...field,
        id: null,
        colIndex: null,
        startPosition: null,
        endPosition: null,
        regexPattern: "",
        regexGroup: null,
        bridgeColumnName: null,
        comparisonSourceColumnName: null,
        comparisonBridgeColumnName: null,
        format: this.getDefaultFormat(field.type),
        mandatory: field.required,
        xmlPath: "",
        extractionType: "element" as const,
        attributeName: "",
        defaultValue: "",
        advancedType: "none",
      }));

      if (missingColumns.length) {
        this.columnMappings = [...this.columnMappings, ...missingColumns];
      }

      // Bridge dropdowns need the bridge file's column names when editing a saved config
      if (this.columnMappings.some((col) => col.advancedType === "bridge")) {
        this.loadBridgeFileColumns();
      }

      // Rebuild the FormArray to sync with loaded columnMappings (fixes mandatory override bug)
      this.rebuildColumnsFormArray();
    } else {
      this.columnMappings = COLUMN_FIELDS.map((field) => ({
        ...field,
        colIndex: null,
        startPosition: null,
        endPosition: null,
        regexPattern: "",
        regexGroup: null,
        format: this.getDefaultFormat(field.type),
        mandatory: field.required,
        // XML fields
        xmlPath: "",
        extractionType: "element" as const,
        attributeName: "",
        defaultValue: "",
      }));
    }
  }

  getDefaultFormat(type: string): string {
    const formats: { [key: string]: string } = {
      date: "yyyy-MM-dd",
      number: "0.00",
      text: "text",
    };
    return formats[type] || "text";
  }

  /**
   * Rebuild the columns FormArray to match current columnMappings state.
   * This ensures the form reflects saved mandatory values from the backend
   * instead of the static COLUMN_FIELDS defaults set during buildForms().
   */
  private rebuildColumnsFormArray(): void {
    const newFormArray = this.fb.array(
      this.columnMappings.map((col) =>
        this.fb.group({
          id: [col.id || null],
          colName: [col.colName],
          colIndex: [
            col.colIndex,
            [Validators.pattern("^[0-9]*$"), Validators.min(0)],
          ],
          format: [col.format || ""],
          mandatory: [col.mandatory],
          startPosition: [col.startPosition || null],
          endPosition: [col.endPosition || null],
          defaultValue: [col.defaultValue || ""],
          regexPattern: [col.regexPattern || ""],
          regexGroup: [col.regexGroup || null],
          type: [col.type || "text"],
          header: [col.header || ""],
          xmlPath: [col.xmlPath || ""],
          extractionType: [col.extractionType || "element"],
          attributeName: [col.attributeName || ""],
          advancedType: [col.advancedType || "none"],
        }),
      ),
    );
    this.columnTypeConfigForm.setControl("columns", newFormArray);
  }

  showAlert(message: string, type: Alert["type"] = "info"): void {
    const id = Date.now();
    this.alerts.push({ id, message, type });
    setTimeout(() => this.dismissAlert(id), 5000);
  }

  dismissAlert(id: number): void {
    this.alerts = this.alerts.filter((a) => a.id !== id);
  }

  validateStep(step: number): boolean {
    switch (step) {
      case 1:
        if (!this.basicConfig.glMaintenanceId || !this.basicConfig.mgtType) {
          this.showAlert("Please fill all required fields", "danger");
          return false;
        }
        if (
          this.basicConfig.delimiter === "custom" &&
          !this.basicConfig.customDelimiter
        ) {
          this.showAlert("Please specify custom delimiter", "danger");
          return false;
        }
        return true;

      case 2:
        // Validate line filters - check that enabled filters with needsValue have values
        const invalidFilters = this.lineConfig.lineFilters.filter(
          (f) => f.enabled && this.needsValue(f.type) && !f.value.trim(),
        );
        if (invalidFilters.length > 0) {
          this.showAlert(
            "Please provide values for all enabled line filters that require them",
            "danger",
          );
          return false;
        }

        // Validate transaction type identifiers (adaptive based on unmatchedTranType)
        // Applies to all identifier-based methods: column, contains, starts_with, ends_with, regex
        if (
          this.lineConfig.tranTypeIdentifier !== "amount_columns" &&
          this.lineConfig.tranTypeIdentifier !== "static_type"
        ) {
          const unmatched = this.lineConfig.unmatchedTranType;
          if (
            unmatched === "unknown" &&
            (this.lineConfig.debitIdentifiers.length === 0 ||
              this.lineConfig.creditIdentifiers.length === 0)
          ) {
            this.showAlert(
              "Please specify at least one debit and one credit identifier",
              "danger",
            );
            return false;
          } else if (
            unmatched === "credit" &&
            this.lineConfig.debitIdentifiers.length === 0
          ) {
            this.showAlert(
              "Please specify at least one debit identifier (unmatched lines will be credits)",
              "danger",
            );
            return false;
          } else if (
            unmatched === "debit" &&
            this.lineConfig.creditIdentifiers.length === 0
          ) {
            this.showAlert(
              "Please specify at least one credit identifier (unmatched lines will be debits)",
              "danger",
            );
            return false;
          }
        }
        return true;

      case 3:
        const mandatoryUnmapped = this.columnMappings.filter((c) => {
          // Skip tranType validation if it's not being used as a column
          if (
            c.colName === "tranType" &&
            this.lineConfig.tranTypeIdentifier !== "column"
          ) {
            return false;
          }

          if (!c.mandatory) return false;

          // Check based on parsing method
          if (
            this.basicConfig.parsingMethod === "delimited" ||
            this.basicConfig.parsingMethod === "pdf" ||
            this.basicConfig.parsingMethod === "ocr"
          ) {
            // pdf/ocr reads still address columns by index (pdf: the saved
            // delimiter splits extracted text lines; ocr: the AI's output columns).
            return c.colIndex === null || c.colIndex === undefined;
          } else if (this.basicConfig.parsingMethod === "fixed_width") {
            return c.startPosition === null || c.endPosition === null;
          } else if (this.basicConfig.parsingMethod === "xml") {
            return !c.xmlPath || c.xmlPath.trim() === "";
          }
          return false;
        });

        if (mandatoryUnmapped.length > 0) {
          this.showAlert(
            `Please map mandatory fields: ${mandatoryUnmapped.map((c) => c.colName).join(", ")}`,
            "danger",
          );
          return false;
        }

        const mapped = this.columnMappings.filter((c) => {
          // Skip tranType from count if it's not being used as a column
          if (
            c.colName === "tranType" &&
            this.lineConfig.tranTypeIdentifier !== "column"
          ) {
            return false;
          }

          if (
            this.basicConfig.parsingMethod === "delimited" ||
            this.basicConfig.parsingMethod === "pdf" ||
            this.basicConfig.parsingMethod === "ocr"
          ) {
            return c.colIndex !== null && c.colIndex !== undefined;
          } else if (this.basicConfig.parsingMethod === "fixed_width") {
            return c.startPosition !== null && c.endPosition !== null;
          } else if (this.basicConfig.parsingMethod === "xml") {
            return c.xmlPath && c.xmlPath.trim() !== "";
          }
          return false;
        });

        if (mapped.length === 0) {
          this.showAlert("Please map at least one column", "danger");
          return false;
        }
        return true;

      default:
        return true;
    }
  }

  changeStep(direction: number): void {
    if (direction === 1) {
      if (!this.validateStep(this.currentStep)) return;
      if (this.currentStep < 6) {
        this.currentStep++;
        if (this.currentStep === 6) {
          // Auto-preview balances when entering step 6
          if (this.balanceConfig.enabled && this.rows.length > 0) {
            setTimeout(() => this.previewBalances(), 300);
          }
        }
      }
    } else {
      if (this.currentStep > 1) {
        this.currentStep--;
      }
    }
  }

  goToStep(step: number): void {
    if (step < 1 || step > 7) return;
    if (step > this.currentStep) {
      // Going forward - validate current step
      if (!this.validateStep(this.currentStep)) return;
    }
    this.currentStep = step;
    if (step === 7) this.loading = false;
    if (step === 6) {
      // Auto-preview balances when entering step 6
      if (this.balanceConfig.enabled && this.rows.length > 0) {
        setTimeout(() => this.previewBalances(), 300);
      }
    }
  }

  handleFileUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      this.rawFileContent = e.target?.result as string;
      this.showAlert("File loaded successfully", "success");
    };
    reader.readAsText(file);
  }

  loadSampleData(type: keyof typeof SAMPLE_DATA): void {
    this.rawFileContent = SAMPLE_DATA[type];
    this.showAlert(`Loaded ${type} sample data`, "success");
  }

  __testPreview(): void {
    if (!this.rawFileContent) {
      this.showAlert("Please upload a file or load sample data", "warning");
      return;
    }

    this.previewLoading = true;

    setTimeout(() => {
      try {
        const lines = this.rawFileContent.split("\n").filter((l) => l.trim());
        let processedLines = [...lines];

        // Apply line filtering pipeline in priority order
        const enabledFilters = this.lineConfig.lineFilters
          .filter((f) => f.enabled)
          .sort((a, b) => a.priority - b.priority);

        for (const filter of enabledFilters) {
          switch (filter.type) {
            case "skip_header":
              const headerLines = parseInt(filter.value) || 0;
              if (headerLines > 0) {
                processedLines = processedLines.slice(headerLines);
              }
              break;
            case "skip_footer":
              const footerLines = parseInt(filter.value) || 0;
              if (footerLines > 0) {
                processedLines = processedLines.slice(0, -footerLines);
              }
              break;
            case "starts_with":
              processedLines = processedLines.filter((line) =>
                line.startsWith(filter.value),
              );
              break;
            case "ends_with":
              processedLines = processedLines.filter((line) =>
                line.endsWith(filter.value),
              );
              break;
            case "contains":
              processedLines = processedLines.filter((line) =>
                line.includes(filter.value),
              );
              break;
            case "not_contains":
              processedLines = processedLines.filter(
                (line) => !line.includes(filter.value),
              );
              break;
            case "equals":
              processedLines = processedLines.filter(
                (line) => line === filter.value,
              );
              break;
            case "not_equals":
              processedLines = processedLines.filter(
                (line) => line !== filter.value,
              );
              break;
            case "matches":
              try {
                const regex = new RegExp(filter.value);
                processedLines = processedLines.filter((line) =>
                  regex.test(line),
                );
              } catch {
                // Invalid regex, skip this filter
              }
              break;
            case "not_matches":
              try {
                const regex = new RegExp(filter.value);
                processedLines = processedLines.filter(
                  (line) => !regex.test(line),
                );
              } catch {
                // Invalid regex, skip this filter
              }
              break;
            case "is_empty":
              processedLines = processedLines.filter((line) => !line.trim());
              break;
            case "not_empty":
              processedLines = processedLines.filter((line) => line.trim());
              break;
          }
        }

        // Parse lines based on method
        const parsedData: PreviewRow[] = processedLines.map((line, idx) => {
          const row: PreviewRow = {
            _rowNum: idx + 1,
            _rawLine: line,
            _transactionType: "UNKNOWN",
          };

          if (this.isColumnIndexParsing()) {
            let delimiter: string | RegExp =
              this.basicConfig.delimiter === "\\t"
                ? "\t"
                : this.basicConfig.delimiter === "custom"
                  ? this.basicConfig.customDelimiter
                  : this.basicConfig.delimiter;
            if (this.basicConfig.delimiter === "regex") {
              try {
                delimiter = new RegExp(this.basicConfig.customDelimiter);
              } catch {
                delimiter = /\s{2,}/;
              }
            }
            const parts = line.split(delimiter);

            this.columnMappings.forEach((col) => {
              if (col.colIndex !== null && col.colIndex !== undefined) {
                row[col.colName] = parts[col.colIndex] || "";
              }
            });
          } else {
            // Fixed width parsing
            this.columnMappings.forEach((col) => {
              if (col.startPosition !== null && col.endPosition !== null) {
                row[col.colName] = line
                  .substring(col.startPosition, col.endPosition)
                  .trim();
              }
            });
          }

          // Determine transaction type
          if (this.lineConfig.tranTypeIdentifier === "amount_columns") {
            // Determine based on debit/credit amount columns with negative handling
            const debitAmt = parseFloat(row["debitAmount"]) || 0;
            const creditAmt = parseFloat(row["creditAmount"]) || 0;

            // Apply negative amount handling if enabled
            if (
              this.lineConfig.hasNegativeAmounts &&
              this.lineConfig.negativeAmountHandling === "invert_type"
            ) {
              // Negative in debit column = credit, negative in credit column = debit
              if (debitAmt !== 0 && creditAmt === 0) {
                row._transactionType = debitAmt < 0 ? "CREDIT" : "DEBIT";
                row._amount = Math.abs(debitAmt);
              } else if (creditAmt !== 0 && debitAmt === 0) {
                row._transactionType = creditAmt < 0 ? "DEBIT" : "CREDIT";
                row._amount = Math.abs(creditAmt);
              } else {
                row._transactionType = "UNKNOWN";
              }
            } else if (
              this.lineConfig.hasNegativeAmounts &&
              this.lineConfig.negativeAmountHandling === "negatives_as_debit"
            ) {
              // Any negative amount = debit
              if (debitAmt !== 0 && creditAmt === 0) {
                row._transactionType = debitAmt < 0 ? "DEBIT" : "DEBIT";
                row._amount = Math.abs(debitAmt);
              } else if (creditAmt !== 0 && debitAmt === 0) {
                row._transactionType = creditAmt < 0 ? "DEBIT" : "CREDIT";
                row._amount = Math.abs(creditAmt);
              } else {
                row._transactionType = "UNKNOWN";
              }
            } else if (
              this.lineConfig.hasNegativeAmounts &&
              this.lineConfig.negativeAmountHandling === "negatives_as_credit"
            ) {
              // Any negative amount = credit
              if (debitAmt !== 0 && creditAmt === 0) {
                row._transactionType = debitAmt < 0 ? "CREDIT" : "DEBIT";
                row._amount = Math.abs(debitAmt);
              } else if (creditAmt !== 0 && debitAmt === 0) {
                row._transactionType = creditAmt < 0 ? "CREDIT" : "CREDIT";
                row._amount = Math.abs(creditAmt);
              } else {
                row._transactionType = "UNKNOWN";
              }
            } else {
              // ignore - use column position only, ignore sign
              row._transactionType =
                debitAmt !== 0
                  ? "DEBIT"
                  : creditAmt !== 0
                    ? "CREDIT"
                    : "UNKNOWN";
              row._amount = Math.abs(debitAmt !== 0 ? debitAmt : creditAmt);
            }
          } else if (this.lineConfig.tranTypeIdentifier === "static_type") {
            // Static type assignment - handle negatives for single amount column
            const amount = parseFloat(row["tranAmount"]) || 0;
            const baseTranType =
              this.lineConfig.staticTranType === "D" ? "DEBIT" : "CREDIT";

            // Apply negative handling based on checkbox and selected option
            if (this.lineConfig.hasNegativeAmounts && amount < 0) {
              if (this.lineConfig.negativeAmountHandling === "invert_type") {
                // Invert the static type for negative amounts
                row._transactionType =
                  baseTranType === "DEBIT" ? "CREDIT" : "DEBIT";
              } else if (
                this.lineConfig.negativeAmountHandling === "negatives_as_debit"
              ) {
                row._transactionType = "DEBIT";
              } else if (
                this.lineConfig.negativeAmountHandling === "negatives_as_credit"
              ) {
                row._transactionType = "CREDIT";
              } else {
                // ignore
                row._transactionType = baseTranType;
              }
            } else {
              row._transactionType = baseTranType;
            }
            row._amount = Math.abs(amount); // Always store absolute value
          } else {
            // Identifier-based methods: column, contains, starts_with, ends_with, regex
            // Each side uses its own method via debitIdentifierMethod/creditIdentifierMethod
            const matchesDebit = this.matchIdentifiers(
              this.lineConfig.debitIdentifiers,
              this.lineConfig.debitIdentifierMethod,
              row,
              line,
            );
            const matchesCredit = this.matchIdentifiers(
              this.lineConfig.creditIdentifiers,
              this.lineConfig.creditIdentifierMethod,
              row,
              line,
            );

            // Apply unmatched fallback
            const fallback =
              this.lineConfig.unmatchedTranType === "debit"
                ? "DEBIT"
                : this.lineConfig.unmatchedTranType === "credit"
                  ? "CREDIT"
                  : "UNKNOWN";
            row._transactionType = matchesDebit
              ? "DEBIT"
              : matchesCredit
                ? "CREDIT"
                : fallback;

            // Handle negatives for single amount column (always store absolute)
            const amount = parseFloat(row["tranAmount"]) || 0;
            if (this.lineConfig.hasNegativeAmounts && amount < 0) {
              if (this.lineConfig.negativeAmountHandling === "invert_type") {
                row._transactionType =
                  row._transactionType === "DEBIT"
                    ? "CREDIT"
                    : row._transactionType === "CREDIT"
                      ? "DEBIT"
                      : "UNKNOWN";
              } else if (
                this.lineConfig.negativeAmountHandling === "negatives_as_debit"
              ) {
                row._transactionType = "DEBIT";
              } else if (
                this.lineConfig.negativeAmountHandling === "negatives_as_credit"
              ) {
                row._transactionType = "CREDIT";
              }
            }
            row._amount = Math.abs(amount);
          }

          return row;
        });

        this.previewData = parsedData;
        this.showAlert(
          `Successfully parsed ${parsedData.length} records`,
          "success",
        );
      } catch (error: any) {
        this.showAlert(`Error parsing file: ${error.message}`, "danger");
      } finally {
        this.previewLoading = false;
      }
    }, 500);
  }

  autoDetectMappings(): void {
    // Auto-detect mappings based on preview data headers if available
    // This attempts to match column names intelligently rather than just sequential assignment

    if (!this.previewData || this.previewData.length === 0) {
      this.showAlert(
        "Please run a preview first to enable auto-detection",
        "warning",
      );
      return;
    }

    // Get the first row to extract available column keys
    const firstRow = this.previewData[0];
    const availableColumns = Object.keys(firstRow).filter(
      (key) => !key.startsWith("_"),
    );

    let mappedCount = 0;

    this.columnMappings = this.columnMappings.map((col) => {
      // Skip if already mapped
      if (this.isColumnIndexParsing() && col.colIndex !== null) {
        return col;
      }
      if (
        !this.isColumnIndexParsing() &&
        col.startPosition !== null &&
        col.endPosition !== null
      ) {
        return col;
      }

      // Try to find a matching column name in preview data
      const matchIndex = availableColumns.findIndex(
        (availCol) =>
          availCol.toLowerCase() === col.colName.toLowerCase() ||
          availCol.toLowerCase().includes(col.colName.toLowerCase()) ||
          col.colName.toLowerCase().includes(availCol.toLowerCase()),
      );

      if (matchIndex >= 0) {
        mappedCount++;
        if (this.isColumnIndexParsing()) {
          return { ...col, colIndex: matchIndex };
        }
      }

      return col;
    });

    if (mappedCount > 0) {
      this.showAlert(
        `Auto-detected ${mappedCount} column mapping(s)`,
        "success",
      );
    } else {
      this.showAlert(
        "Could not auto-detect any mappings. Please map columns manually.",
        "info",
      );
    }
  }

  clearAllMappings(): void {
    this.columnMappings = this.columnMappings.map((col) => ({
      ...col,
      colIndex: null,
      startPos: null,
      endPos: null,
      xmlPath: "",
      defaultValue: "",
    }));
    this.showAlert("Cleared all mappings", "info");
  }

  // === XML Parsing Methods ===

  handleXMLFileUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const content = e.target?.result as string;
        this.xmlContent = content;
        this.parseXMLStructure(content);
      };
      reader.readAsText(file);
    }
  }

  loadSampleXML(): void {
    // Load the SWIFT MT940 sample XML from assets
    fetch("/assets/data/sample-swift-mt940.xml")
      .then((response) => response.text())
      .then((xmlContent) => {
        this.xmlContent = xmlContent;
        this.parseXMLStructure(xmlContent);

        // Auto-configure for SWIFT MT940 structure
        this.basicConfig.recordPath =
          "Saa:DataPDU.Saa:Body.Document.BkToCstmrStmt.Stmt.Ntry";
        this.basicConfig.useNamespace = true;

        this.showAlert("Loaded SWIFT MT940 sample XML", "success");
      })
      .catch((error) => {
        this.showAlert("Failed to load sample XML file", "danger");
      });
  }

  parseXMLStructure(xmlString: string): void {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(xmlString, "text/xml");

      // Check for parsing errors
      const parserError = xmlDoc.querySelector("parsererror");
      if (parserError) {
        this.xmlValidationStatus = {
          success: false,
          message: "Invalid XML structure",
          details: parserError.textContent,
        };
        return;
      }

      // Build tree structure
      const tree = this.buildTreeFromNode(xmlDoc.documentElement);
      this.xmlTree = tree;

      // Auto-expand first 2 levels
      this.expandedNodes.clear();
      this.autoExpandToLevel(tree, 0, 2);

      this.xmlValidationStatus = {
        success: true,
        message: "XML parsed successfully",
        details: null,
      };
    } catch (error: any) {
      this.xmlValidationStatus = {
        success: false,
        message: "Failed to parse XML",
        details: error.message,
      };
    }
  }

  private autoExpandToLevel(
    node: XMLTreeNode,
    currentLevel: number,
    maxLevel: number,
  ): void {
    if (currentLevel < maxLevel) {
      this.expandedNodes.add(node.path);
      node.children.forEach((child) => {
        this.autoExpandToLevel(child, currentLevel + 1, maxLevel);
      });
    }
  }

  toggleNodeExpansion(node: XMLTreeNode): void {
    if (this.expandedNodes.has(node.path)) {
      this.expandedNodes.delete(node.path);
    } else {
      this.expandedNodes.add(node.path);
    }
  }

  isNodeExpanded(node: XMLTreeNode): boolean {
    return this.expandedNodes.has(node.path);
  }

  buildTreeFromNode(
    node: Element,
    path: string = "",
    siblingIndex: number = 0,
  ): XMLTreeNode {
    // Create unique path by including sibling index to differentiate between multiple nodes with same name
    const currentPath = path
      ? `${path}.${node.nodeName}[${siblingIndex}]`
      : `${node.nodeName}[0]`;

    const result: XMLTreeNode = {
      name: node.nodeName,
      path: currentPath,
      type: "element",
      attributes: [],
      children: [],
      value: null,
    };

    // Get attributes
    if (node.attributes) {
      for (let i = 0; i < node.attributes.length; i++) {
        const attr = node.attributes[i];
        result.attributes.push({
          name: attr.name,
          value: attr.value,
          path: `${currentPath}@${attr.name}`,
        });
      }
    }

    // Get children - track indices per tag name for unique paths
    if (node.childNodes) {
      const childElementIndices: { [tagName: string]: number } = {};

      for (let i = 0; i < node.childNodes.length; i++) {
        const child = node.childNodes[i];
        if (child.nodeType === 1) {
          // Element nodes
          const childElement = child as Element;
          const tagName = childElement.nodeName;

          // Increment index for this tag name
          if (!childElementIndices[tagName]) {
            childElementIndices[tagName] = 0;
          }

          result.children.push(
            this.buildTreeFromNode(
              childElement,
              currentPath,
              childElementIndices[tagName],
            ),
          );

          childElementIndices[tagName]++;
        } else if (child.nodeType === 3 && child.nodeValue?.trim()) {
          // Text nodes
          result.value = child.nodeValue.trim();
        }
      }
    }

    return result;
  }

  testXMLExtraction(): void {
    try {
      const parser = new DOMParser();
      const xmlDoc = parser.parseFromString(this.xmlContent, "text/xml");

      // Check for parser errors
      const parserError = xmlDoc.querySelector("parsererror");
      if (parserError) {
        throw new Error("Invalid XML: " + parserError.textContent);
      }

      if (
        !this.basicConfig.recordPath ||
        this.basicConfig.recordPath.trim() === ""
      ) {
        throw new Error(
          "Please specify the Record Path (e.g., Document.BkToCstmrStmt.Stmt.Ntry)",
        );
      }

      // Navigate to record path - handle both namespace-aware and non-namespace paths
      const pathParts = this.basicConfig.recordPath.split(".");
      let currentNodes: Element[] = [xmlDoc.documentElement];

      // Navigate through each path segment
      for (let i = 1; i < pathParts.length; i++) {
        const tagName = pathParts[i];
        const nextNodes: Element[] = [];

        // For each current node, find matching children
        currentNodes.forEach((node) => {
          // Try exact match first
          let found = Array.from(node.getElementsByTagName(tagName));

          // If not found and we have namespace prefix, try without namespace
          if (found.length === 0 && tagName.includes(":")) {
            const localName = tagName.split(":")[1];
            found = Array.from(node.getElementsByTagName(localName));
          }

          // If still not found, try with all possible namespace prefixes
          if (found.length === 0) {
            const allElements = Array.from(node.getElementsByTagName("*"));
            found = allElements.filter((el) => {
              const localName = el.localName || el.tagName.split(":").pop();
              return (
                localName === tagName || localName === tagName.split(":").pop()
              );
            });
          }

          nextNodes.push(...found);
        });

        if (nextNodes.length === 0) {
          throw new Error(
            `Path segment not found: ${tagName} in ${pathParts.slice(0, i + 1).join(".")}`,
          );
        }

        currentNodes = nextNodes;
      }

      const records = currentNodes;
      if (records.length === 0) {
        throw new Error(
          `No records found at path: ${this.basicConfig.recordPath}`,
        );
      }

      const extractedData: PreviewRow[] = [];

      for (let i = 0; i < Math.min(records.length, 100); i++) {
        // Limit to 100 records for preview
        const record = records[i];
        const rowData: PreviewRow = {
          _rowNum: i + 1,
          _rawLine: "",
          _transactionType: "UNKNOWN",
        };

        this.columnMappings.forEach((mapping) => {
          if (!mapping.xmlPath || mapping.xmlPath.trim() === "") {
            rowData[mapping.colName || ""] = mapping.defaultValue || "";
            return;
          }

          let value = "";

          try {
            if (mapping.extractionType === "attribute") {
              // Handle attribute extraction: "ElementName@attributeName" or "@attributeName"
              if (mapping.xmlPath.includes("@")) {
                const [elementPath, attrName] = mapping.xmlPath.split("@");

                if (elementPath) {
                  // Get element first, then attribute
                  const element = this.getElementByPath(record, elementPath);
                  if (element) {
                    value =
                      element.getAttribute(attrName) ||
                      element.getAttribute(attrName.split(":").pop() || "") ||
                      "";
                  }
                } else {
                  // Direct attribute on record element
                  value =
                    record.getAttribute(attrName) ||
                    record.getAttribute(attrName.split(":").pop() || "") ||
                    "";
                }
              }
            } else if (mapping.extractionType === "element") {
              // Direct element text content
              const element = this.getElementByPath(record, mapping.xmlPath);
              if (element) {
                value = element.textContent?.trim() || "";
              }
            } else if (mapping.extractionType === "mixed") {
              // Try element first, then attribute
              const element = this.getElementByPath(record, mapping.xmlPath);
              if (element) {
                value = element.textContent?.trim() || "";
              } else if (mapping.xmlPath.includes("@")) {
                const [elementPath, attrName] = mapping.xmlPath.split("@");
                const elem = elementPath
                  ? this.getElementByPath(record, elementPath)
                  : record;
                if (elem) {
                  value =
                    elem.getAttribute(attrName) ||
                    elem.getAttribute(attrName.split(":").pop() || "") ||
                    "";
                }
              }
            }

            // Apply default value if no value found
            if (!value && mapping.defaultValue) {
              value = mapping.defaultValue;
            }
          } catch (err: any) {
            value = mapping.defaultValue || "";
          }

          rowData[mapping.colName || ""] = value;
        });

        // Determine transaction type from tranType or CdtDbtInd
        const tranTypeValue = (
          rowData["tranType"] ||
          rowData["CdtDbtInd"] ||
          ""
        )
          .toString()
          .toUpperCase();
        if (
          tranTypeValue.includes("DBIT") ||
          tranTypeValue.includes("DEBIT") ||
          tranTypeValue === "D"
        ) {
          rowData._transactionType = "DEBIT";
        } else if (
          tranTypeValue.includes("CRDT") ||
          tranTypeValue.includes("CREDIT") ||
          tranTypeValue === "C"
        ) {
          rowData._transactionType = "CREDIT";
        }

        extractedData.push(rowData);
      }

      this.previewData = extractedData;
      this.xmlValidationStatus = {
        success: true,
        message: `Successfully extracted ${extractedData.length} records from ${this.basicConfig.recordPath}`,
        details: `Total found: ${records.length} records${records.length > 100 ? " (showing first 100)" : ""}`,
      };

      this.showAlert(
        `Extracted ${extractedData.length} transactions successfully`,
        "success",
      );
    } catch (error: any) {
      this.xmlValidationStatus = {
        success: false,
        message: "Extraction failed",
        details: error.message,
      };
      this.previewData = [];
      this.showAlert(`Extraction failed: ${error.message}`, "danger");
    }
  }

  /**
   * Helper method to get an element by nested path with namespace support
   * Example paths: "NtryDtls.TxDtls.Refs.MsgId" or "Amt" or "BkTxCd.Prtry.Cd"
   */
  private getElementByPath(rootElement: Element, path: string): Element | null {
    const parts = path.split(".");
    let currentElement: Element | null = rootElement;

    for (const tagName of parts) {
      if (!currentElement) return null;

      // Try exact match first
      let found = currentElement.getElementsByTagName(tagName);

      // If not found and we have namespace prefix, try without namespace
      if (found.length === 0 && tagName.includes(":")) {
        const localName = tagName.split(":")[1];
        found = currentElement.getElementsByTagName(localName);
      }

      // If still not found, try matching local name
      if (found.length === 0) {
        const allElements = Array.from(
          currentElement.getElementsByTagName("*"),
        );
        const matched = allElements.find((el) => {
          const localName = el.localName || el.tagName.split(":").pop();
          return (
            localName === tagName || localName === tagName.split(":").pop()
          );
        });
        if (matched) {
          currentElement = matched;
          continue;
        }
      }

      if (found.length > 0) {
        currentElement = found[0] as Element;
      } else {
        return null;
      }
    }

    return currentElement;
  }

  autoDetectXMLMappings(): void {
    if (!this.xmlTree) {
      this.showAlert(
        "Please load XML first to enable auto-detection",
        "warning",
      );
      return;
    }

    // Smart mapping based on common XML tag patterns for SWIFT and banking files
    const fieldMappings: { [key: string]: string[] } = {
      // Transaction identifiers
      tranId: [
        "MsgId",
        "TranID",
        "InstrId",
        "TxId",
        "TransactionId",
        "RefNum",
        "UETR",
      ],
      refNum: [
        "InstrId",
        "MsgId",
        "EndToEndId",
        "RefNum",
        "Reference",
        "TxRef",
      ],

      // Dates
      tranDate: [
        "BookgDt",
        "TranDate",
        "TransactionDate",
        "Dt",
        "Date",
        "CreDtTm",
      ],
      valueDate: ["ValDt", "ValueDate", "Dt"],

      // Amounts
      tranAmount: ["Amt", "Amount", "TranAmount", "TransactionAmount"],
      debitAmount: ["DbAmt", "DebitAmount", "Dbt"],
      creditAmount: ["CrAmt", "CreditAmount", "Cdt"],

      // Transaction type
      tranType: ["CdtDbtInd", "TranType", "TransactionType", "Type", "Cd"],

      // Account info
      accountNumber: ["Acct", "Account", "AcctNum", "IBAN", "Id"],
      transactionCurrency: ["Ccy", "Currency", "Curr"],

      // Description/Particulars
      tranParticular: [
        "AddtlTxInf",
        "Description",
        "Desc",
        "Narrative",
        "Ustrd",
      ],

      // Other fields
      glAccount: ["GLAccount", "GL", "LedgerAccount"],
      branchCode: ["Branch", "BranchCode", "BrnchId"],
    };

    const findMatchingPath = (
      columnName: string,
      node: XMLTreeNode,
      currentPath: string = "",
      maxDepth: number = 10,
      currentDepth: number = 0,
    ): string | null => {
      if (currentDepth > maxDepth) return null;

      const possibleNames = fieldMappings[columnName] || [columnName];
      const nodePath = currentPath ? `${currentPath}.${node.name}` : node.name;

      // Check if current node name matches any possible name
      for (const possibleName of possibleNames) {
        const nodeLocalName = node.name.split(":").pop() || node.name;
        const possibleLocalName = possibleName.split(":").pop() || possibleName;

        if (nodeLocalName.toLowerCase() === possibleLocalName.toLowerCase()) {
          // Return path without root element and index notation
          const cleanPath = nodePath
            .split(".")
            .filter((p) => !p.match(/\[0\]$/))
            .map((p) => p.replace(/\[\d+\]$/, ""))
            .slice(1) // Remove root element
            .join(".");
          return cleanPath || node.name.replace(/\[\d+\]$/, "");
        }
      }

      // Check attributes
      for (const attr of node.attributes) {
        for (const possibleName of possibleNames) {
          const attrLocalName = attr.name.split(":").pop() || attr.name;
          const possibleLocalName =
            possibleName.split(":").pop() || possibleName;

          if (attrLocalName.toLowerCase() === possibleLocalName.toLowerCase()) {
            const cleanPath = nodePath
              .split(".")
              .filter((p) => !p.match(/\[0\]$/))
              .map((p) => p.replace(/\[\d+\]$/, ""))
              .slice(1)
              .join(".");
            return `${cleanPath}@${attr.name}`;
          }
        }
      }

      // Recursively check children
      for (const child of node.children) {
        const result = findMatchingPath(
          columnName,
          child,
          nodePath,
          maxDepth,
          currentDepth + 1,
        );
        if (result) return result;
      }

      return null;
    };

    let mappedCount = 0;
    let skippedCount = 0;

    this.columnMappings = this.columnMappings.map((mapping) => {
      // Only auto-detect for mandatory/required fields
      if (!mapping.mandatory) {
        skippedCount++;
        return mapping;
      }

      // Skip if already mapped
      if (mapping.xmlPath && mapping.xmlPath.trim() !== "") {
        return mapping;
      }

      const matchedPath = findMatchingPath(
        mapping.colName || "",
        this.xmlTree!,
      );
      if (matchedPath) {
        mappedCount++;

        // Determine extraction type based on path
        const extractionType = matchedPath.includes("@")
          ? "attribute"
          : "element";

        return {
          ...mapping,
          xmlPath: matchedPath,
          extractionType: extractionType,
        };
      }
      return mapping;
    });

    if (mappedCount > 0) {
      this.showAlert(
        `Auto-detected ${mappedCount} mandatory field mapping(s)${skippedCount > 0 ? ` (skipped ${skippedCount} optional fields)` : ""}`,
        "success",
      );
    } else {
      this.showAlert(
        "Could not auto-detect any mappings for mandatory fields. Please map tags manually.",
        "info",
      );
    }
  }

  copyToClipboard(text: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }

    navigator.clipboard
      .writeText(text)
      .then(() => {
        // Set the copied item for visual feedback
        this.copiedItem = text;

        // Clear the feedback after 1.5 seconds
        setTimeout(() => {
          this.copiedItem = null;
        }, 1500);
      })
      .catch(() => {
        this.showAlert("Failed to copy to clipboard", "danger");
      });
  }

  isCopied(text: string): boolean {
    return this.copiedItem === text;
  }

  onUseAiMappingToggle(enabled: boolean): void {
    this.useAiMapping = enabled;
    this.showAiMappingModal = enabled;
    if (!enabled) {
      this.resetAiMappingState();
    }
  }

  closeAiMappingModal(): void {
    this.useAiMapping = false;
    this.showAiMappingModal = false;
    this.resetAiMappingState();
  }

  resetAiMappingState(): void {
    this.stopAiMappingPolling();
    this.aiMappingDate = "";
    this.aiMappingFileName = "";
    this.aiMappingFile = null;
    this.aiMappingText = "";
    this.aiMappingHeaders = [];
    this.aiMappingRows = [];
    this.aiMappingQuality = null;
    this.aiMappingLoaded = false;
    this.aiMappingLoading = false;
    this.aiMappingMapping = false;
    this.aiMappingDragActive = false;
    this.aiMappingView = "original";
    this.aiMappingSuggestions = [];
    this.aiMappingModel = "";
    this.aiMappingError = "";
    this.aiMappingJobId = "";
    this.aiMappingApplyMessage = "";
    this.aiMappingDocument = null;
    this.aiMappingParsingSuggestion = null;
    this.aiMappingReadSettingsApplied = false;
    this.aiMappingStaleCleared = 0;
    this.aiMappingElapsed = 0;
    this.aiMappingJobStatus = "";
    this.aiMappingStartedAt = 0;
  }

  private stopAiMappingPolling(): void {
    if (this.aiMappingPollTimer) {
      clearTimeout(this.aiMappingPollTimer);
      this.aiMappingPollTimer = null;
    }
    this.aiMappingPollCount = 0;
  }

  onAiMappingDateSelected(value: string): void {
    this.aiMappingDate = value;
    if (value) {
      this.loadAiMappingByDate();
    }
  }

  loadAiMappingByDate(): void {
    if (!this.aiMappingDate) {
      this.aiMappingError = "Select a recon date first.";
      return;
    }
    if (
      !this.basicConfig.fileConfigId ||
      !this.basicConfig.glMaintenanceId ||
      !this.basicConfig.sourceType
    ) {
      this.aiMappingError =
        "Missing GL Maintenance / File Configuration / Source Type. Please revisit Step 1.";
      return;
    }

    this.aiMappingLoading = true;
    this.aiMappingError = "";
    this.aiMappingApplyMessage = "";
    this.aiMappingJobId = "";
    this.stopAiMappingPolling();

    const configData = this.buildConfigData();
    const params = new HttpParams()
      .set("reconDate", this.aiMappingDate)
      .set("page", "0")
      .set("size", "50")
      .set("searchValue", "")
      .set("previewId", "");

    this.service.previewConfig(configData, params).subscribe({
      next: (res: any) => {
        this.aiMappingLoading = false;
        this.aiMappingFile = null;
        this.aiMappingFileName = `Recon date ${this.aiMappingDate}`;
        this.aiMappingHeaders = Array.isArray(res?.headers) ? res.headers : [];
        this.aiMappingRows = Array.isArray(res?.rows) ? res.rows : [];
        this.aiMappingQuality = res?.aiReadQuality || null;
        this.aiMappingText = Array.isArray(res?.rawFileLines)
          ? res.rawFileLines.join("\n")
          : this.rowsToText(this.aiMappingHeaders, this.aiMappingRows);
        this.aiMappingLoaded = true;
        this.aiMappingView = "original";
        this.aiMappingSuggestions = [];
        this.aiMappingModel = "";
      },
      error: (err: any) => {
        this.aiMappingLoading = false;
        this.aiMappingError =
          err?.error?.message || err?.message || "Could not load the file for that date.";
      },
    });
  }

  onAiMappingDragOver(event: DragEvent): void {
    event.preventDefault();
    this.aiMappingDragActive = true;
  }

  onAiMappingDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.aiMappingDragActive = false;
  }

  onAiMappingDrop(event: DragEvent): void {
    event.preventDefault();
    this.aiMappingDragActive = false;
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.useAiMappingFile(file);
    }
  }

  onAiMappingFileInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.useAiMappingFile(file);
    }
    input.value = "";
  }

  private useAiMappingFile(file: File): void {
    const name = file.name.toLowerCase();
    const isText = /\.(txt|csv|dat|tsv|xml)$/.test(name);

    this.stopAiMappingPolling();
    this.aiMappingJobId = "";
    this.aiMappingApplyMessage = "";
    this.aiMappingError = "";
    this.aiMappingSuggestions = [];
    this.aiMappingModel = "";
    this.aiMappingFileName = file.name;
    this.aiMappingLoaded = true;
    this.aiMappingView = "original";

    if (isText) {
      const reader = new FileReader();
      reader.onload = () => {
        this.aiMappingFile = null;
        this.aiMappingHeaders = [];
        this.aiMappingRows = [];
        this.aiMappingText = String(reader.result || "");
      };
      reader.onerror = () => {
        this.aiMappingError = "Could not read that file.";
      };
      reader.readAsText(file);
      return;
    }

    const isBinarySupported = /\.(xlsx|xls|pdf|png|jpe?g|gif|bmp|webp|tiff?)$/.test(name);
    if (!isBinarySupported) {
      this.aiMappingLoaded = false;
      this.aiMappingError = "Unsupported file type. Use CSV, TXT, XML, XLSX, PDF or an image.";
      return;
    }

    this.aiMappingFile = file;
    this.aiMappingText = "";
    this.aiMappingHeaders = [];
    this.aiMappingRows = [];
    this.aiMappingQuality = null;
  }

  runAiMapping(): void {
    if (!this.aiMappingLoaded || this.aiMappingMapping) return;

    const fields = this.columnMappings.map((c) => ({
      colName: c.colName,
      type: c.type,
      header: c.header,
      required: !!c.required || !!c.mandatory,
    }));

    this.stopAiMappingPolling();
    this.aiMappingMapping = true;
    this.aiMappingError = "";
    this.aiMappingApplyMessage = "";
    this.aiMappingJobId = "";
    this.aiMappingSuggestions = [];
    this.aiMappingTransactionType = null;
    this.aiMappingModel = "";
    this.aiMappingView = "configure";
    this.aiMappingStartedAt = Date.now();
    this.aiMappingElapsed = 0;
    this.aiMappingJobStatus = "QUEUED";

    const onStarted = (res: any) => {
      const jobId = res?.jobId;
      if (!jobId) {
        this.aiMappingMapping = false;
        this.aiMappingError = res?.message || "The AI mapping job did not start.";
        return;
      }
      this.aiMappingJobId = jobId;
      this.pollAiMappingJob(jobId);
    };

    const onStartError = (err: any) => {
      this.aiMappingMapping = false;
      this.aiMappingError =
        err?.error?.message || err?.message || "AI mapping could not start. Please try again.";
    };

    if (this.aiMappingFile) {
      this.service.aiMapFile(this.aiMappingFile, fields).subscribe({ next: onStarted, error: onStartError });
      return;
    }

    const sampleLines = this.aiMappingText
      ? this.aiMappingText.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 120)
      : [];

    this.service
      .aiMap({
        fileName: this.aiMappingFileName,
        fileType: this.aiMappingFileTypeHint(),
        parsingMethod: this.basicConfig.parsingMethod,
        delimiter: this.basicConfig.delimiter,
        sampleLines,
        headers: this.aiMappingHeaders,
        rows: this.aiMappingRows,
        fields,
      })
      .subscribe({ next: onStarted, error: onStartError });
  }

  private aiMappingFileTypeHint(): string {
    const dot = this.aiMappingFileName.lastIndexOf(".");
    return dot >= 0 ? this.aiMappingFileName.slice(dot + 1).toLowerCase() : "";
  }

  private pollAiMappingJob(jobId: string): void {
    this.stopAiMappingPolling();
    this.scheduleAiMappingPoll(jobId);
  }

  // Slow local models can take minutes. Poll instead of holding the HTTP request open,
  // otherwise the reverse proxy returns a 504 before the model finishes.
  private scheduleAiMappingPoll(jobId: string): void {
    this.aiMappingPollTimer = setTimeout(() => {
      this.aiMappingPollTimer = null;
      if (!this.showAiMappingModal || this.aiMappingJobId !== jobId) return;

      this.aiMappingPollCount++;
      this.aiMappingElapsed = this.aiMappingStartedAt
        ? Math.round((Date.now() - this.aiMappingStartedAt) / 1000)
        : 0;
      if (this.aiMappingPollCount > 240) {
        this.aiMappingMapping = false;
        this.aiMappingError =
          "The model is taking too long. Check the configured model or try a smaller file.";
        return;
      }

      this.service.aiMapJob(jobId).subscribe({
        next: (job: any) => {
          this.aiMappingJobStatus = job?.status || this.aiMappingJobStatus;
          if (job?.status === "COMPLETED") {
            this.onAiMappingJobComplete(job.result);
            return;
          }
          if (job?.status === "FAILED") {
            this.aiMappingMapping = false;
            this.aiMappingJobId = "";
            this.aiMappingError = job?.error || "AI mapping failed. Please try again.";
            return;
          }
          this.scheduleAiMappingPoll(jobId);
        },
        error: (err: any) => {
          this.aiMappingMapping = false;
          this.aiMappingError =
            err?.error?.message || err?.message || "Lost contact with the AI mapping job. Please try again.";
        },
      });
    }, 2500);
  }

  private onAiMappingJobComplete(result: any): void {
    this.aiMappingMapping = false;
    this.aiMappingJobId = "";
    this.aiMappingJobStatus = "";
    // Drop rows with no source column name: they carry nothing the user can
    // verify (e.g. positional guesses like "Seventh column" on PDF/OCR reads).
    this.aiMappingSuggestions = (
      Array.isArray(result?.suggestions) ? result.suggestions : []
    ).filter((s: AiMappingSuggestion) => !!String(s.sourceHeader ?? "").trim());
    // Scanned PDFs/images produce no parsed rows; use the rows the vision model
    // read so the Output preview has data to show.
    if (!this.aiMappingRows.length && Array.isArray(result?.sampleRows)) {
      this.aiMappingRows = result.sampleRows;
    }
    this.aiMappingDocument = result?.document ?? null;
    this.aiMappingParsingSuggestion = result?.parsingSuggestion ?? null;
    this.aiMappingTransactionType = result?.transactionType ?? null;
    this.aiMappingReadSettingsApplied = false;
    this.aiMappingModel = result?.model || "";
    if (!this.aiMappingText && result?.extractedText) {
      this.aiMappingText = result.extractedText;
    }
    if (result?.message) {
      this.aiMappingError = result.message;
    }
    this.aiMappingView = "configure";
  }

  onAiMappingSuggestionFieldChange(index: number, colName: string): void {
    const suggestion = this.aiMappingSuggestions[index];
    if (!suggestion) return;

    suggestion.colName = colName;
    if (colName) {
      // Re-derive the index from this row's source column. Never clears the
      // current index: the AI's value (or a typed one) stays when no header
      // match is available, and other rows are never touched.
      const idx = this.guessAiMappingSourceIndex(suggestion);
      if (idx !== null) suggestion.columnIndex = idx;
    }
    this.aiMappingApplyMessage = "";
  }

  // When the AI is unsure of a column it returns the row without a source
  // index. If the user assigns a field, recover the index by matching the
  // suggested source header against the file headers so Apply has something
  // to write. Falls back to locating the header token in the first sample
  // line for files parsed without a header row.
  private guessAiMappingSourceIndex(suggestion: AiMappingSuggestion): number | null {
    const wanted = (suggestion.sourceHeader || "").trim().toLowerCase();
    if (!wanted) return null;
    const idx = (this.aiMappingHeaders || []).findIndex(
      (h) => String(h ?? "").trim().toLowerCase() === wanted
    );
    if (idx >= 0) return idx;
    const firstLine = (this.aiMappingText || "")
      .split(/\r?\n/)
      .find((l) => l.trim().length > 0);
    if (firstLine) {
      const tokens = this.splitAiMappingLine(firstLine);
      const tokenIdx = tokens.findIndex((t) => t.trim().toLowerCase() === wanted);
      if (tokenIdx >= 0) return tokenIdx;
    }
    // Scanned files have no headers or text; reuse what the AI already
    // identified — another row with the same source header knows its index.
    const sibling = this.aiMappingSuggestions.find(
      (s) => s !== suggestion
        && (s.sourceHeader || "").trim().toLowerCase() === wanted
        && s.columnIndex !== null && s.columnIndex !== undefined
    );
    return sibling ? sibling.columnIndex : null;
  }

  private splitAiMappingLine(line: string): string[] {
    return this.splitLineWith(this.basicConfig?.delimiter, this.basicConfig?.customDelimiter, line);
  }

  private splitLineWith(delimiter: string | undefined, customDelimiter: string | undefined, line: string): string[] {
    if (delimiter === "regex" && customDelimiter) {
      try {
        return line.split(new RegExp(customDelimiter));
      } catch {
        // fall through to the default splitting below
      }
    }
    if (delimiter === "custom" && customDelimiter) {
      return line.split(customDelimiter);
    }
    if (delimiter && delimiter !== "custom" && delimiter !== "regex") {
      return line.split(delimiter === "\\t" ? "\t" : delimiter);
    }
    return line.includes("|") ? line.split("|") : line.split(/[,;\t]/);
  }

  /**
   * Delimiter spec (as stored in basicConfig) derived from the AI's parsing
   * suggestion, or null when the suggestion carries nothing usable.
   */
  private aiSuggestionDelimiterSpec(): { delimiter: string; custom: string } | null {
    const suggestion = this.aiMappingParsingSuggestion;
    const method = (suggestion?.method || "").toUpperCase();
    const d = (suggestion?.delimiter || "").trim();
    if (method === "REGEX" && d) return { delimiter: "regex", custom: d };
    if (method !== "DELIMITED") return null;
    if (d === "\t" || d === "\\t" || /^tab$/i.test(d)) return { delimiter: "\\t", custom: "" };
    if (["|", ",", ";", "~"].includes(d)) return { delimiter: d, custom: "" };
    if (d === " " || /^spaces?$/i.test(d)) {
      // PDF text extraction aligns columns with runs of spaces.
      return this.aiMappingFileName.toLowerCase().endsWith(".pdf")
        ? { delimiter: "regex", custom: "\\s{2,}" }
        : { delimiter: "custom", custom: " " };
    }
    if (d) return { delimiter: "custom", custom: d };
    return null;
  }

  /**
   * The model sometimes names a delimiter that does not actually occur in the
   * file (it reads the rendered table, not the raw bytes). Verify the suggested
   * delimiter against the real lines and fall back to the separator that
   * actually splits them into the most columns.
   */
  private verifyAiDelimiter(spec: { delimiter: string; custom: string }): { delimiter: string; custom: string } {
    const lines = (this.aiMappingText || "")
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0)
      .slice(0, 8);
    if (!lines.length) return spec;
    const candidates: { delimiter: string; custom: string }[] = [
      spec,
      { delimiter: "\\t", custom: "" },
      { delimiter: "|", custom: "" },
      { delimiter: ";", custom: "" },
      { delimiter: ",", custom: "" },
      { delimiter: "regex", custom: "\\s{2,}" },
      { delimiter: "custom", custom: " " },
    ];
    let best = spec;
    let bestCells = 0;
    const target = this.aiMappingParsingSuggestion?.totalColumns ?? 0;
    for (const cand of candidates) {
      let cells = 0;
      for (const line of lines) {
        cells = Math.max(cells, this.splitLineWith(cand.delimiter, cand.custom, line).length);
      }
      if (cells > bestCells) {
        best = cand;
        bestCells = cells;
      }
      if (target > 0 && bestCells >= target) break;
    }
    return bestCells >= 2 ? best : spec;
  }

  onAiMappingSuggestionSourceChange(index: number, sourceHeader: string): void {
    const suggestion = this.aiMappingSuggestions[index];
    if (!suggestion) return;
    suggestion.sourceHeader = sourceHeader;
    // Keep the index in sync with the source column the user typed, but keep
    // the existing index when the typed name can't be located.
    const idx = this.guessAiMappingSourceIndex(suggestion);
    if (idx !== null) suggestion.columnIndex = idx;
    this.aiMappingApplyMessage = "";
  }

  addAiMappingSuggestion(): void {
    const used = new Set(this.aiMappingSuggestions.map((s) => s.colName));
    const next = this.columnMappings.find((c) => !!c.colName && !used.has(c.colName));
    this.aiMappingSuggestions.push({
      colName: next?.colName || "",
      columnIndex: null,
      sourceHeader: "",
      confidence: null,
      reason: "Added manually",
    });
    this.aiMappingApplyMessage = "";
  }

  removeAiMappingSuggestion(index: number): void {
    this.aiMappingSuggestions.splice(index, 1);
    this.aiMappingApplyMessage = "";
  }

  private aiMappingFieldOptionsCache: { colName: string; header: string }[] = [];
  private aiMappingFieldOptionsSource: ColumnMapping[] | null = null;

  // Stable array identity: the <select> loses its selected option when this
  // getter returns a new array on every change-detection pass.
  get aiMappingFieldOptions(): { colName: string; header: string }[] {
    if (this.aiMappingFieldOptionsSource !== this.columnMappings) {
      this.aiMappingFieldOptionsSource = this.columnMappings;
      this.aiMappingFieldOptionsCache = this.columnMappings
        .filter((c) => !!c.colName)
        .map((c) => {
          const header = (c.header || "").trim();
          return {
            colName: c.colName as string,
            header: header || (c.colName as string),
          };
        });
    }
    return this.aiMappingFieldOptionsCache;
  }

  trackByFieldColName(_: number, field: { colName: string }): string {
    return field.colName;
  }

  aiMappingHasField(colName: string): boolean {
    return this.aiMappingFieldOptions.some((f) => f.colName === colName);
  }

  // Index-based: rows are positional in the table; a stable key keeps the
  // <select> DOM alive across change-detection passes so the browser's own
  // selection display is never destroyed and reset.
  trackBySuggestionRow(index: number): number {
    return index;
  }

  // True when another row claims the same source index — one index holds one field.
  aiMappingIndexUsedElsewhere(index: number): boolean {
    const idx = this.aiMappingSuggestions[index]?.columnIndex;
    if (idx === null || idx === undefined) return false;
    return this.aiMappingSuggestions.some(
      (s, i) => i !== index && s.columnIndex === idx
    );
  }

  get aiMappingOutputColumns(): { colName: string; header: string; columnIndex: number | null }[] {
    return this.aiMappingSuggestions
      .filter((s) => !!s.colName)
      .map((s) => {
        const column = this.columnMappings.find((c) => c.colName === s.colName);
        return {
          colName: s.colName,
          header: column?.header || s.colName,
          columnIndex: s.columnIndex ?? null,
        };
      });
  }

  get aiMappingOutputRows(): string[][] {
    const columns = this.aiMappingOutputColumns;
    if (!columns.length) return [];
    return this.aiMappingDataRows(50).map((row) =>
      columns.map((column) => {
        if (column.columnIndex === null) return "—";
        const cell = row[column.columnIndex];
        return cell === null || cell === undefined || String(cell).trim() === "" ? "—" : String(cell);
      })
    );
  }

  private aiMappingDataRows(limit = 5): any[][] {
    // Prefer the real file text: the model's sampleRows are often a single row
    // (vision reads especially), which leaves the Output preview with nothing
    // to scroll. Scanned files have no text — fall back to sampleRows there.
    if (this.aiMappingText) {
      const lines = this.aiMappingText.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length > 1) {
        const split = this.verifyAiDelimiter(
          this.aiSuggestionDelimiterSpec() ?? { delimiter: this.basicConfig?.delimiter, custom: this.basicConfig?.customDelimiter }
        );
        const headerIdx = this.aiMappingTableStart(lines);
        return lines
          .slice(headerIdx + 1, headerIdx + 1 + limit)
          .map((line) => this.splitLineWith(split.delimiter, split.custom, line).map((v) => v.trim()));
      }
    }
    if (this.aiMappingRows?.length) return this.aiMappingRows.slice(0, limit);
    return [];
  }

  /**
   * Line index of the transaction table's header row: the first line that
   * contains several of the source headers the AI mapped. Report-style files
   * have a preamble (title, totals) before the table, which the AI may not
   * have flagged as header lines — without this the preview lists preamble
   * lines as if they were transactions.
   */
  private aiMappingTableStart(lines: string[]): number {
    const headers = this.aiMappingSuggestions
      .map((s) => (s.sourceHeader || "").trim().toLowerCase())
      .filter((h) => h.length > 0);
    let bestIdx = -1;
    let bestScore = 0;
    if (headers.length) {
      for (let i = 0; i < Math.min(lines.length, 40); i++) {
        const lower = lines[i].toLowerCase();
        const score = headers.reduce((n, h) => n + (lower.includes(h) ? 1 : 0), 0);
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
    }
    if (bestScore >= Math.max(2, Math.ceil(headers.length / 2))) return bestIdx;
    const reported = this.aiMappingDocument?.headerLines?.length;
    if (reported !== undefined && reported > 0) return reported - 1;
    return lines.length > 1 ? 0 : -1;
  }

  /**
   * The modal's single apply action: writes the mapped column indexes, then the
   * reading config the same analysis produced (parsing method, delimiter, amount
   * structure, column count, line filters, transaction-type detection), saves,
   * and closes the modal on success.
   */
  applyAiMappingSuggestions(): void {
    const applicable = this.aiMappingSuggestions.filter(
      (s) => s.colName && s.columnIndex !== null && s.columnIndex !== undefined
        && this.columnMappings.some((c) => c.colName === s.colName)
    );
    const hasReadingConfig = !!this.aiMappingDocument || !!this.aiMappingParsingSuggestion;
    if (!applicable.length && !hasReadingConfig) {
      this.aiMappingApplyMessage = "Nothing to apply — map at least one column or run the AI analysis.";
      return;
    }

    if (applicable.length) {
      // Replace, not merge: clear every previous column assignment so stale
      // indexes from an earlier config don't survive alongside the new ones.
      for (const column of this.columnMappings) {
        column.colIndex = null;
      }
      for (const suggestion of applicable) {
        const target = this.columnMappings.find((c) => c.colName === suggestion.colName);
        if (target) target.colIndex = Number(suggestion.columnIndex);
      }
    }
    if (hasReadingConfig) {
      // The same analysis knows how the file is structured — apply its parsing
      // method, delimiter, amount structure, column count, line filters and
      // transaction-type detection so the saved config reads the file on its own.
      this.applyAiReadingConfig();
      this.aiMappingReadSettingsApplied = true;
    }
    this.aiMappingApplyMessage = "";
    this.triggerAutosave();
    this.closeAiMappingModal();
  }

  private applyAiReadingConfig(): void {
    const doc = this.aiMappingDocument;
    const suggestion = this.aiMappingParsingSuggestion;

    const headerCount = doc?.headerLines?.length ?? 0;
    const footerCount = doc?.footerLines?.length ?? 0;

    // Replace, not merge: drop previous AI-derived skip rules (and any legacy
    // skip_header/skip_footer rules) then add fresh ones from this analysis.
    this.lineConfig.lineFilters = this.lineConfig.lineFilters.filter(
      (f) => !["skip_header", "skip_footer"].includes(f.type)
    );
    let priority = Math.max(0, ...this.lineConfig.lineFilters.map((f) => f.priority || 0)) + 1;
    const nextId = () =>
      Math.max(0, ...this.lineConfig.lineFilters.map((f) => f.id || 0)) + 1;

    if (headerCount > 0) {
      this.lineConfig.lineFilters.push({
        id: nextId(),
        type: "skip_header",
        value: String(headerCount),
        enabled: true,
        priority: priority++,
        applyTo: "entire_line",
        columnIndex: undefined,
        negate: false,
        logicOperator: "AND",
        groupId: undefined,
        groupLogic: undefined,
        action: "EXCLUDE",
        caseSensitive: true,
        regexFlags: "",
        captureGroup: 0,
        description: `AI: ${headerCount} header line(s) skipped (${doc?.identification || "identified by AI"})`,
      });
    }
    if (footerCount > 0) {
      this.lineConfig.lineFilters.push({
        id: nextId(),
        type: "skip_footer",
        value: String(footerCount),
        enabled: true,
        priority: priority++,
        applyTo: "entire_line",
        columnIndex: undefined,
        negate: false,
        logicOperator: "AND",
        groupId: undefined,
        groupLogic: undefined,
        action: "EXCLUDE",
        caseSensitive: true,
        regexFlags: "",
        captureGroup: 0,
        description: `AI: ${footerCount} footer line(s) skipped (${doc?.identification || "identified by AI"})`,
      });
    }
    this.lineConfig.lineFilters.sort((a, b) => a.priority - b.priority);

    const method = (suggestion?.method || "").toUpperCase();
    this.basicConfig.aiParsingSuggestion = method || null;
    this.basicConfig.aiParsingSuggestionReason = suggestion?.reason || null;
    this.basicConfig.alwaysUseAiRead = method === "AI";
    // Seed the module's fixed AI read rules from the analysis when the operator has
    // not written any yet — they can edit before applying.
    if (method === "AI" && !this.basicConfig.aiReadRules && suggestion?.reason) {
      this.basicConfig.aiReadRules = suggestion.reason;
    }

    // Parsing method + delimiter. Fields are set directly (not through
    // onParsingMethodChange) so the column indexes just applied survive.
    // PDF reads are routed by file extension, not this value, but "pdf" is the
    // honest label; the saved delimiter splits the extracted text lines.
    const isPdfSource = this.aiMappingFileName.toLowerCase().endsWith(".pdf");
    if (method === "AI") {
      this.basicConfig.parsingMethod = "ocr";
    } else if (method === "FIXED_WIDTH") {
      if (isPdfSource) {
        // PDF text extraction aligns columns with runs of spaces — the closest
        // deterministic equivalent of fixed-width parsing for a PDF read.
        this.basicConfig.parsingMethod = "pdf";
        this.basicConfig.delimiter = "regex";
        this.basicConfig.customDelimiter = "\\s{2,}";
      } else {
        this.basicConfig.parsingMethod = "fixed_width";
      }
    } else if (method === "REGEX" && suggestion?.delimiter) {
      this.basicConfig.parsingMethod = isPdfSource ? "pdf" : "delimited";
      this.basicConfig.delimiter = "regex";
      this.basicConfig.customDelimiter = suggestion.delimiter;
    } else if (method === "DELIMITED") {
      this.basicConfig.parsingMethod = isPdfSource ? "pdf" : "delimited";
      const spec = this.aiSuggestionDelimiterSpec();
      if (spec) {
        // The model reads the rendered table, not the raw bytes — verify the
        // delimiter actually splits the file's lines before saving it.
        const verified = this.verifyAiDelimiter(spec);
        this.basicConfig.delimiter = verified.delimiter;
        this.basicConfig.customDelimiter = verified.custom;
      }
    } else if (isPdfSource) {
      // No usable suggestion for a PDF: deterministic parsing has nothing
      // reliable to work with — read through the AI on every run instead.
      this.basicConfig.parsingMethod = "ocr";
      this.basicConfig.alwaysUseAiRead = true;
    }

    // Amount structure: prefer the AI's normalized value, else derive it
    // from the amount columns that were just mapped.
    const af = (suggestion?.amountFormat || "").toUpperCase();
    if (af === "SPLIT_COLUMNS" || af === "SINGLE_COLUMN") {
      this.basicConfig.amountFormat =
        af === "SPLIT_COLUMNS" ? "split_columns" : "single_column";
    } else {
      const mapped = new Set(
        this.columnMappings
          .filter((c) => c.colIndex !== null && c.colIndex !== undefined)
          .map((c) => c.colName)
      );
      if (mapped.has("debitAmount") && mapped.has("creditAmount")) {
        this.basicConfig.amountFormat = "split_columns";
      } else if (mapped.has("tranAmount")) {
        this.basicConfig.amountFormat = "single_column";
      }
    }

    // Total columns: the model's self-reported count is unreliable on dense
    // statements — it has emitted rows wider than its own totalColumns claim
    // (claim 19, rows 21–22 wide), which would both wipe valid mappings and
    // fail the strict runtime width check. Use the widest evidence instead:
    // the mapped indexes, the transcribed sample rows, and the suggestion.
    const mappedMax = Math.max(
      0,
      ...this.columnMappings
        .filter((c) => c.colIndex !== null && c.colIndex !== undefined)
        .map((c) => Number(c.colIndex) + 1),
    );
    const rowMax = Math.max(
      0,
      ...(this.aiMappingRows || []).map((r) => (Array.isArray(r) ? r.length : 0)),
    );
    const effectiveTotal = Math.max(
      suggestion?.totalColumns || 0,
      mappedMax,
      rowMax,
    );
    if (effectiveTotal > 0) {
      this.basicConfig.totalColumns = effectiveTotal;
      // Column indexes from an earlier layout (a different file or column
      // count) must not survive this analysis: anything mapped beyond the new
      // column count is stale and crashes the next preview read with an
      // out-of-bounds error.
      const stale = this.columnMappings.filter(
        (c) => c.colIndex !== null && c.colIndex !== undefined
          && Number(c.colIndex) >= effectiveTotal
      );
      for (const c of stale) c.colIndex = null;
      if (stale.length) this.aiMappingStaleCleared = stale.length;
    }

    // Transaction type detection.
    const tt = this.aiMappingTransactionType;
    if (tt?.identifier) {
      const id = tt.identifier;
      this.lineConfig.tranTypeIdentifier = id;
      this.lineConfig.debitIdentifierMethod = id;
      this.lineConfig.creditIdentifierMethod = id;
      const value = (tt.debitIdentifiers?.[0] || tt.creditIdentifiers?.[0] || "").trim();
      if (value && id !== "column" && id !== "amount_columns") {
        this.lineConfig.tranTypeIdentifierValue = value;
      }
      if (Array.isArray(tt.debitIdentifiers)) {
        this.lineConfig.debitIdentifiers = [...tt.debitIdentifiers];
      }
      if (Array.isArray(tt.creditIdentifiers)) {
        this.lineConfig.creditIdentifiers = [...tt.creditIdentifiers];
      }
      if (id === "column" && tt.columnIndex !== null && tt.columnIndex !== undefined) {
        const tranCol = this.columnMappings.find((c) => c.colName === "tranType");
        if (tranCol) tranCol.colIndex = Number(tt.columnIndex);
      }
    }
  }

  aiMappingConfidence(s: AiMappingSuggestion): number {
    return Math.round((s.confidence ?? 0) * 100);
  }

  get aiMappingSkippedHeaderLines(): string {
    return this.formatSkippedLines(this.aiMappingDocument?.headerLines);
  }

  get aiMappingSkippedFooterLines(): string {
    return this.formatSkippedLines(this.aiMappingDocument?.footerLines);
  }

  get aiMappingDelimiterLabel(): string {
    const s = this.aiMappingParsingSuggestion;
    if (!s?.delimiter) return "—";
    const d = s.delimiter;
    if (d === "\t" || d === "\\t") return "Tab";
    if (s.method === "REGEX") return `Regex: ${d}`;
    if (d === " ") return "Space";
    return d;
  }

  get aiMappingAmountFormatLabel(): string {
    const af = (this.aiMappingParsingSuggestion?.amountFormat || "").toUpperCase();
    if (af === "SPLIT_COLUMNS") return "Split columns";
    if (af === "SINGLE_COLUMN") return "Single column";
    return "—";
  }

  get aiMappingTransactionTypeLabel(): string {
    const tt = this.aiMappingTransactionType;
    if (!tt?.identifier) return "—";
    switch (tt.identifier) {
      case "column": {
        const dr = (tt.debitIdentifiers || []).join("/") || "DR";
        const cr = (tt.creditIdentifiers || []).join("/") || "CR";
        return `Type column (${dr} / ${cr})`;
      }
      case "amount_columns":
        return "Amount columns";
      case "contains":
      case "starts_with":
      case "ends_with":
      case "regex": {
        const dr = (tt.debitIdentifiers || []).join("/") || "—";
        const cr = (tt.creditIdentifiers || []).join("/") || "—";
        return `${tt.identifier}: ${dr} / ${cr}`;
      }
      default:
        return tt.identifier;
    }
  }

  private formatSkippedLines(
    lines: { line?: number; text?: string }[] | undefined
  ): string {
    if (!lines?.length) return "";
    return lines
      .map((l) => "#" + ((l && l.line != null ? l.line : 0) + 1))
      .join(", ");
  }

  get aiMappingSourceBadge(): string {
    return this.aiMappingFile ? "Uploaded file" : "Loaded from source";
  }

  private rowsToText(headers: any[], rows: any[][]): string {
    const lines: string[] = [];
    if (headers?.length) {
      lines.push(headers.map((h) => (h == null ? "" : String(h))).join(" | "));
    }
    for (const row of rows || []) {
      lines.push((row || []).map((v) => (v == null ? "" : String(v))).join(" | "));
    }
    return lines.join("\n");
  }

  updateMapping(index: number, field: keyof ColumnMapping, value: any): void {
    this.columnMappings[index] = {
      ...this.columnMappings[index],
      [field]: value,
    };
    this.triggerAutosave();
  }

  get filteredColumns(): ColumnMapping[] {
    return this.columnMappings.filter((col) => {
      // Filter by search term
      const matchesSearch = col.colName
        .toLowerCase()
        .includes(this.searchTerm.toLowerCase());

      // If tranType column, only show it when tranTypeIdentifier is 'column'
      if (col.colName === "tranType") {
        return matchesSearch && this.lineConfig.tranTypeIdentifier === "column";
      }

      return matchesSearch;
    });
  }

  get mappedCount(): number {
    return this.columnMappings.filter((c) => {
      // If tranType column, only count it when tranTypeIdentifier is 'column'
      if (
        c.colName === "tranType" &&
        this.lineConfig.tranTypeIdentifier !== "column"
      ) {
        return false;
      }

      if (this.basicConfig.parsingMethod === "xml") {
        return (
          c.xmlPath !== null && c.xmlPath !== undefined && c.xmlPath !== ""
        );
      } else if (this.isColumnIndexParsing()) {
        return c.colIndex !== null && c.colIndex !== undefined;
      } else {
        return c.startPosition !== null && c.endPosition !== null;
      }
    }).length;
  }

  get mandatoryCount(): number {
    return this.columnMappings.filter((c) => {
      // If tranType column, only count it as mandatory when tranTypeIdentifier is 'column'
      if (
        c.colName === "tranType" &&
        this.lineConfig.tranTypeIdentifier !== "column"
      ) {
        return false;
      }
      return c.mandatory;
    }).length;
  }

  getTypeColor(type: string): string {
    const colors: { [key: string]: string } = {
      date: "blue",
      number: "green",
      text: "gray",
    };
    return colors[type] || "gray";
  }

  get mappedColumns(): ColumnMapping[] {
    return this.columnMappings.filter((c) => {
      // If tranType column, only include it when tranTypeIdentifier is 'column'
      if (
        c.colName === "tranType" &&
        this.lineConfig.tranTypeIdentifier !== "column"
      ) {
        return false;
      }

      if (this.basicConfig.parsingMethod === "xml") {
        return (
          c.xmlPath !== null && c.xmlPath !== undefined && c.xmlPath !== ""
        );
      } else if (this.isColumnIndexParsing()) {
        return c.colIndex !== null && c.colIndex !== undefined;
      } else {
        return c.startPosition !== null && c.endPosition !== null;
      }
    });
  }

  getPreviewSlice(): PreviewRow[] {
    return this.previewData.slice(0, 20);
  }

  getParsingMethodLabel(): string {
    return (
      PARSING_METHODS.find((m) => m.value === this.basicConfig.parsingMethod)
        ?.label || ""
    );
  }

  getDelimiterLabel(): string {
    return (
      DELIMITER_OPTIONS.find((d) => d.value === this.basicConfig.delimiter)
        ?.label || ""
    );
  }

  getLineIdentifierLabel(): string {
    const enabledFilters = this.lineConfig.lineFilters.filter((f) => f.enabled);
    if (enabledFilters.length === 0) return "No filters";
    if (enabledFilters.length === 1) {
      return (
        LINE_IDENTIFIER_TYPES.find((t) => t.value === enabledFilters[0].type)
          ?.label || enabledFilters[0].type
      );
    }
    return `${enabledFilters.length} filters active`;
  }

  getTransactionIdentifierLabel(): string {
    return (
      TRANSACTION_IDENTIFIER_TYPES.find(
        (t) => t.value === this.lineConfig.tranTypeIdentifier,
      )?.label || ""
    );
  }

  trackByIndex(index: number): number {
    return index;
  }

  trackByAlertId(index: number, alert: Alert): number {
    return alert.id;
  }

  // ======= DRAFT MANAGEMENT (localStorage) =======
  private readonly DRAFT_KEY = "gfr_config_draft";
  private autosaveSubject = new Subject<void>();

  /**
   * Setup autosave mechanism - saves draft to localStorage on changes (debounced)
   */
  private setupAutosave(): void {
    // Don't autosave in edit mode - only for new configs
    if (this.isEditMode) {
      return;
    }

    this.autosaveSubject
      .pipe(debounceTime(1000)) // Wait 1 second after last change
      .subscribe(() => {
        this.saveDraftToLocalStorage();
      });
  }

  /**
   * Trigger autosave (call this when form values change)
   */
  triggerAutosave(): void {
    this.autosaveSubject.next();
  }

  /**
   * Save current configuration state to localStorage
   */
  saveDraftToLocalStorage(): void {
    // Don't save draft in edit mode
    if (this.isEditMode) {
      return;
    }

    try {
      const draft = {
        currentStep: this.currentStep,
        basicConfig: this.basicConfig,
        lineConfig: this.lineConfig,
        columnMappings: this.columnMappings,
        balanceConfig: this.balanceConfig,
        pipeline: this.pipeline,
        referencePipeline: this.referencePipeline,
        previewConfig: this.previewConfig,
        fileValueBindings: this.fileValueBindings,
        timestamp: new Date().toISOString(),
      };

      localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    } catch (error) {
      console.error("Error saving draft to localStorage:", error);
      // Silently fail - don't interrupt user experience
    }
  }

  /**
   * Load draft configuration from localStorage
   */
  loadDraftFromLocalStorage(): void {
    try {
      const draftJson = localStorage.getItem(this.DRAFT_KEY);

      if (!draftJson) {
        return; // No draft found
      }

      const draft = JSON.parse(draftJson);

      // Check if draft is not too old (optional - 7 days)
      const draftAge =
        new Date().getTime() - new Date(draft.timestamp).getTime();
      const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days in milliseconds

      if (draftAge > maxAge) {
        this.clearDraftFromLocalStorage();
        return;
      }

      // Restore configuration state
      if (draft.currentStep) {
        this.currentStep = draft.currentStep;
      }
      if (draft.basicConfig) {
        this.basicConfig = { ...this.basicConfig, ...draft.basicConfig };

        // Restore module type if selected
        if (this.basicConfig.moduleTypeId) {
          const moduleType = this.moduleTypes.find(
            (mt) => mt.id === this.basicConfig.moduleTypeId,
          );
          if (moduleType) {
            this.moduleTypeSearchControl = this.displayModuleType(moduleType);
            this.sessions = moduleType.sessions || [];

            // Filter GL maintenances based on module type
            const moduleGLIds = (moduleType.glMaintenances || []).map(
              (gl: any) => gl.id,
            );
            if (moduleGLIds.length > 0) {
              this.glMaintenances = this.allGLMaintenances.filter((gl) =>
                moduleGLIds.includes(gl.id),
              );
            } else {
              this.glMaintenances = [...this.allGLMaintenances];
            }
          }
        }

        // Re-fetch file configs if GL maintenance is selected
        if (this.basicConfig.glMaintenanceId) {
          this.fetchFileConfigs(this.basicConfig.glMaintenanceId);

          // Set GL maintenance search control for display
          const glMaintenance = this.glMaintenances.find(
            (gl) => gl.id === this.basicConfig.glMaintenanceId,
          );
          if (glMaintenance) {
            this.glMaintenanceSearchControl =
              this.displayGLMaintenance(glMaintenance);
          }
        }
      }
      if (draft.lineConfig) {
        this.lineConfig = { ...this.lineConfig, ...draft.lineConfig };
      }

      // IMPORTANT: Initialize column mappings just like edit mode does
      if (
        draft.columnMappings &&
        Array.isArray(draft.columnMappings) &&
        draft.columnMappings.length > 0
      ) {
        this.initializeColumnMappings(draft.columnMappings);
      } else {
        this.initializeColumnMappings();
      }

      if (draft.balanceConfig) {
        this.balanceConfig = draft.balanceConfig;
        // Ensure queryParameters is never null and reconDateOffset is always a number
        if (
          this.balanceConfig.closingBalanceRule?.sourceType === "DATABASE_QUERY"
        ) {
          const qp = this.balanceConfig.closingBalanceRule.queryParameters;
          this.balanceConfig.closingBalanceRule.queryParameters = qp
            ? { ...qp, reconDateOffset: Number(qp.reconDateOffset ?? -1) }
            : { sourceType: "SOURCE", reconDateOffset: -1 };
        }
        if (
          this.balanceConfig.openingBalanceRule?.sourceType === "DATABASE_QUERY"
        ) {
          const qp = this.balanceConfig.openingBalanceRule.queryParameters;
          this.balanceConfig.openingBalanceRule.queryParameters = qp
            ? { ...qp, reconDateOffset: Number(qp.reconDateOffset ?? 0) }
            : { sourceType: "SOURCE", reconDateOffset: 0 };
        }
        // Ensure transactionFilters is never null after restoring draft
        if (
          this.balanceConfig.closingBalanceRule?.calculationConfig &&
          !this.balanceConfig.closingBalanceRule.calculationConfig
            .transactionFilters
        ) {
          this.balanceConfig.closingBalanceRule.calculationConfig.transactionFilters =
            [];
        }
      }
      if (draft.pipeline && Array.isArray(draft.pipeline)) {
        this.pipeline = draft.pipeline;
      }
      if (draft.referencePipeline) {
        this.referencePipeline = draft.referencePipeline;
      }
      if (draft.previewConfig) {
        this.previewConfig = { ...this.previewConfig, ...draft.previewConfig };
      }
      if (draft.fileValueBindings && Array.isArray(draft.fileValueBindings)) {
        this.fileValueBindings = draft.fileValueBindings;
      }

      this.snackBar.alertInfo("Draft configuration restored");

      // Show the current step
      this.showStep(this.currentStep);
    } catch (error) {
      console.error("Error loading draft from localStorage:", error);
      // Clear corrupted draft
      this.clearDraftFromLocalStorage();
    }
  }

  /**
   * Clear draft from localStorage
   */
  clearDraftFromLocalStorage(): void {
    try {
      localStorage.removeItem(this.DRAFT_KEY);
    } catch (error) {
      console.error("Error clearing draft from localStorage:", error);
    }
  }

  /**
   * Check if a draft exists in localStorage
   */
  hasDraft(): boolean {
    try {
      const draftJson = localStorage.getItem(this.DRAFT_KEY);
      return !!draftJson;
    } catch {
      return false;
    }
  }

  /**
   * Manually clear draft and reset form (triggered by user button)
   */
  clearDraftAndReset(): void {
    if (
      confirm(
        "Are you sure you want to clear the draft and start fresh? This action cannot be undone.",
      )
    ) {
      // Clear from localStorage
      this.clearDraftFromLocalStorage();

      // Reset all config objects to initial state
      this.currentStep = 1;

      this.basicConfig = {
        moduleTypeId: null,
        moduleTypeName: "",
        hasSessions: false,
        hasBridgeFile: false,
        sessionId: null,
        sessionName: "",
        glMaintenanceId: null,
        glMaintenanceName: "",
        fileConfigId: null,
        fileConfigName: "",
        sourceType: "",
        mgtType: "",
        parsingMethod: "delimited",
        delimiter: "|",
        customDelimiter: "",
        amountFormat: "split_columns",
        totalColumns: 0,
        dataSheetIndexes: [0],
        fileExtension: "",
        recordPath: "",
        namespace: "",
        useNamespace: false,
        alwaysUseAiRead: false,
        aiParsingSuggestion: "",
        aiParsingSuggestionReason: "",
        aiReadRules: "",
      };

      // Reset module type related fields
      this.moduleTypeSearchControl = "";
      this.sessions = [];
      this.glMaintenances = [...this.allGLMaintenances]; // Reset to show all GL maintenances
      this.glMaintenanceSearchControl = "";
      this.fileConfigs = [];

      this.lineConfig = {
        lineFilterId: null,
        lineFilters: [],
        skipHeaderLines: 0,
        skipFooterLines: 0,
        tranTypeFilterId: null,
        tranTypeIdentifier: "column",
        tranTypeIdentifierValue: "",
        staticTranType: "D",
        debitIdentifier: "",
        creditIdentifier: "",
        colName: "",
        debitIdentifiers: [],
        creditIdentifiers: [],
        hasNegativeAmounts: false,
        negativeAmountHandling: "ignore",
        unmatchedTranType: "unknown",
        debitIdentifierMethod: "column",
        creditIdentifierMethod: "column",
      };

      this.previewConfig = {
        previewDate: "",
      };

      this.balanceConfig = {
        enabled: false,
        openingBalanceRule: undefined,
        closingBalanceRule: undefined,
      };

      this.pipeline = [];
      this.referencePipeline = undefined;
      this.fileValueBindings = [];

      // Reinitialize column mappings with defaults
      this.initializeColumnMappings();

      // Clear preview data
      this.rows = [];
      this.headers = [];
      this.previewLoaded = false;
      this.previewId = "";

      // Reset alerts
      this.alerts = [];

      // Show step 1
      this.showStep(1);

      this.snackBar.alertSuccess("Draft cleared successfully - Starting fresh");
    }
  }
}

// interface ColumnMapping {
//   id?: number | null;
//   colName: string;
//   colIndex: number | null | string;
//   format: string;
//   mandatory: boolean;
//   type: string;
//   description: string;
// }

interface TxnRow {
  row: number;
  transactionDate: string;
  transactionId: string;
  amount: number;
  accountNumber: string;
  referenceNumber: string;
  currency: string;
  transactionType: string;
  debitAmount: number;
  creditAmount: number;
  [k: string]: any;
}

interface ReferencePipeline {
  id?: number;
  createdBy?: string;
  createdAt?: Date;
  updatedBy?: string;
  updatedAt: Date;
  rules: Rule[];
}

type BalanceType = "OPENING" | "CLOSING";
type BalanceExtractionMethod =
  | "RUNNING_BALANCE"
  | "STATIC_VALUE"
  | "ROW_IDENTIFIER"
  | "CALCULATION"
  | "REGEX_EXTRACTION"
  | "XML_EXTRACTION"
  | "CALCULATE_FROM_TRANSACTIONS"
  | "DATABASE_QUERY_BALANCE";

interface BalanceRule {
  id?: number;
  balanceType: BalanceType;
  enabled: boolean;

  // NEW: Source type for balance
  sourceType: "DATABASE_QUERY" | "FILE_EXTRACTION" | "CALCULATED";

  // For DATABASE_QUERY
  databaseQuery?: string;
  queryType?: "closing_balance_yesterday" | "opening_balance_today" | "custom";
  queryParameters?: {
    sourceType?: "SOURCE" | "DESTINATION";
    reconDateOffset?: number;
    [key: string]: any;
  };

  // For FILE_EXTRACTION (existing methods)
  extractionMethod?: BalanceExtractionMethod;

  // For RUNNING_BALANCE
  balanceColumnIndex?: number;

  // NEW: Conditional filtering for RUNNING_BALANCE
  useConditionalFiltering?: boolean;
  searchDirection?: "FIRST" | "LAST";
  conditionLogic?: "AND" | "OR";
  conditions?: BalanceCondition[];

  // For STATIC_VALUE
  staticColumnIndex?: number;
  staticRowPosition?: "FIRST" | "LAST" | "SPECIFIC";
  staticRowNumber?: number;

  // For ROW_IDENTIFIER
  identifierColumnIndex?: number;
  identifierValue?: string;
  identifierMatchType?:
  | "EQUALS"
  | "CONTAINS"
  | "STARTS_WITH"
  | "ENDS_WITH"
  | "REGEX";
  valueColumnIndex?: number;

  // For CALCULATION
  calculationExpression?: string;
  calculationColumns?: number[];

  // For REGEX_EXTRACTION
  regexPattern?: string;
  regexFlags?: string;
  regexColumnIndex?: number;
  regexCaptureGroup?: number;

  // For XML
  xmlRecordPath?: string; // e.g., "Document.BkToCstmrStmt.Stmt.Bal"
  xmlValuePath?: string; // e.g., "Amt"
  xmlConditionPath?: string; // e.g., "Tp.CdOrPrtry.Cd"
  xmlConditionValue?: string; // e.g., "PRCD" or "CLBD"

  // NEW: For CALCULATED (only for closing balance)
  calculationConfig?: BalanceCalculationConfig;

  // Common
  fallbackValue?: number;
  description?: string;

  // Balance Verification (for RUNNING_BALANCE closing balance)
  verifyClosingBalance?: boolean;
  verificationWindowSize?: number;
  verificationDebitColIndex?: number | null;
  verificationCreditColIndex?: number | null;
  verificationTranTypeColIndex?: number | null;
  verificationAmountColIndex?: number | null;
}

interface BalanceCalculationConfig {
  useOpeningBalance: boolean; // Whether to start with opening balance
  openingBalanceSource: "opening_rule" | "static_value" | "query"; // Source for opening balance

  // For static_value source
  staticOpeningValue?: string; // Static opening balance value

  // For query source
  openingBalanceQuery?: {
    query: string;
    parameters: { [key: string]: any };
  };

  // Transaction filtering (uses same architecture as Line Filters)
  applyTransactionFiltering: boolean;
  transactionFilters: TransactionFilter[];
  filterLogic: "AND" | "OR";

  // Debit/Credit identification for balance calculation
  tranTypeSource: "use_step2_config" | "custom"; // How to identify debit vs credit transactions
  // When "use_step2_config": reuses the Transaction Type Identification rules from Step 2
  // When "custom": uses the customTranTypeConfig below
  customTranTypeConfig?: {
    tranTypeIdentifier: string; // Same options as trantypeFilter: static_type, amount_columns, column, contains, starts_with, ends_with, regex
    tranTypeIdentifierValue?: string;
    staticTranType?: string;
    debitIdentifiers: string[];
    creditIdentifiers: string[];
    debitIdentifierMethod?: string;
    creditIdentifierMethod?: string;
    colName?: string;
  };

  // Transaction type handling
  debitOperation: "ADD" | "SUBTRACT"; // Usually SUBTRACT
  creditOperation: "ADD" | "SUBTRACT"; // Usually ADD

  // Additional options
  includeAllTransactions: boolean; // If true, ignore filters
}

interface TransactionFilter {
  id: number;
  type: string; // Reuses LINE_IDENTIFIER_TYPES values: contains, equals, starts_with, ends_with, matches, is_empty, length_greater, length_less, length_equals
  value: string; // Match value or count
  enabled: boolean;
  priority: number;

  // Column-specific filtering (same as LineFilter)
  applyTo: "entire_line" | "column";
  columnIndex?: number; // 0-based column index when applyTo = 'column'

  // Action on match
  action: "INCLUDE" | "EXCLUDE";

  // Negation toggle
  negate: boolean;

  // Logical operators
  logicOperator: "AND" | "OR";

  // Case sensitivity
  caseSensitive: boolean;

  // Regex-specific fields
  regexFlags?: string;
  captureGroup?: number;

  // Documentation
  description?: string;
}

interface BalanceCondition {
  columnIndex: number;
  matchType:
  | "CONTAINS"
  | "EQUALS"
  | "STARTS_WITH"
  | "ENDS_WITH"
  | "REGEX"
  | "IS_EMPTY"
  | "IS_NOT_EMPTY";
  value?: string; // For non-regex matches
  regexPattern?: string; // For regex matches
  regexFlags?: string; // For regex flags
}

interface BalanceConfig {
  id?: number;
  enabled: boolean;
  balanceSheetIndex?: number | null;

  // Use full transaction filters for balance extraction (default: false)
  useTransactionFilters?: boolean;

  // Multi-balance mode fields
  multiBalanceMode?: boolean;
  multiBalanceIdentifierCol?: number | null;
  multiBalanceOpeningCol?: number | null;
  multiBalanceClosingCol?: number | null;
  multiBalanceSkipHeaderRows?: number;

  // Single-balance mode fields
  openingBalanceRule?: BalanceRule;
  closingBalanceRule?: BalanceRule;
}

interface AmountAdjustment {
  id?: number;
  columnIndex: number;
  operation: 'ADD' | 'SUBTRACT';
  label?: string;
  enabled: boolean;
  priority: number;
}

interface BalancePreview {
  openingBalance: number | null;
  closingBalance: number | null;
  openingSource: string;
  closingSource: string;
  status: "SUCCESS" | "PARTIAL" | "FAILED";
  errors: string[];
  // Multi-balance mode
  multiBalanceMode?: boolean;
  balancesList?: MultiBalanceEntry[];
}

interface MultiBalanceEntry {
  identifier: string;
  openingBalance: number | null;
  closingBalance: number | null;
}

type RuleType =
  | "DIRECT"
  | "REGEX"
  | "SUBSTRING"
  | "COMBINE"
  | "DB_LOOKUP"
  | "CROSS_REFERENCE";
type ConditionOperator =
  | "CONTAINS"
  | "NOT_CONTAINS"
  | "EQUALS"
  | "NOT_EQUALS"
  | "MATCHES"
  | "NOT_MATCHES"
  | "IS_EMPTY"
  | "NOT_EMPTY";

interface Condition {
  col: number;
  operator: ConditionOperator;
  value?: string;
  caseSensitive?: boolean;
}

interface Rule {
  id?: number;
  type: RuleType;
  name: string;
  conditions?: Condition[];
  conditionLogic?: "AND" | "OR";
  colIndex?: number;
  startPosition?: number; // For fixed_width extraction
  endPosition?: number; // For fixed_width extraction
  regex?: string;
  flags?: string;
  captureGroup?: number;
  start?: number; // For SUBSTRING
  len?: number; // For SUBSTRING
  substrStart?: number;
  substrLen?: number;
  trim?: boolean;
  colIndexes?: number[];
  sep?: string;
  prefix?: string;
  suffix?: string;
  fallbackValue?: string;
  priorityOrder: number;
  // XML-specific fields for RRN extraction
  xmlPath?: string;
  attributeName?: string;
  // Post-extraction transforms (REGEX rules only)
  transforms?: PostTransform[];
}

interface PostTransform {
  type: "replace" | "split" | "trim" | "uppercase" | "lowercase";
  from?: string;
  to?: string;
  useRegex?: boolean;
  delimiter?: string;
  index?: number;
}

// PreviewResult interface removed - RRN is now embedded in row data from backend

interface FileValueBindingRequest {
  id: number | null;
  targetField: string;
  sourceRow: number | null;
  sourceColIndex: number | null;
  sourceStartPosition: number | null;
  sourceEndPosition: number | null;
  regexPattern: string | null;
  regexGroup: number | null;
  header: string | null;
  enabled: boolean;
  // ── Extraction mode ────────────────────────────────────────────────────
  extractionMode: 'FIXED_POSITION' | 'IDENTIFIER_ANCHORED';
  // ── IDENTIFIER_ANCHORED ─────────────────────────────────────────────────
  identifierColumn: number | null;         // null = entire line
  identifierMatchType: 'CONTAINS' | 'STARTS_WITH' | 'EQUALS' | 'REGEX';
  identifierValue: string | null;          // e.g. "File Name::"
  valueExtractionType: 'SAME_CELL_AFTER_MARKER' | 'COLUMN_ON_SAME_ROW';
  valueColumn: number | null;
  scopeMode: 'GLOBAL' | 'BLOCK_SCOPED';
  // UI-only: extraction mode toggle for FIXED_POSITION
  _extractionMode: 'column' | 'position';
}

interface Alert {
  id: number;
  message: string;
  type: "success" | "danger" | "warning" | "info";
}

interface BasicConfig {
  moduleTypeId: number | null;
  moduleTypeName?: string;
  hasSessions?: boolean;
  hasBridgeFile?: boolean;
  sessionId?: number | null;
  sessionName?: string;
  glMaintenanceId: number | null;
  glMaintenanceName?: string;
  fileConfigId: number | null;
  fileConfigName?: string;
  sourceType?: string;
  mgtType: string;
  parsingMethod: string;
  delimiter: string;
  customDelimiter: string;
  amountFormat: string;
  totalColumns: number;
  // Excel-specific fields
  dataSheetIndexes?: number[];
  fileExtension?: string;
  // XML-specific fields
  recordPath?: string;
  namespace?: string;
  useNamespace?: boolean;
  // AI reading settings
  alwaysUseAiRead?: boolean;
  aiParsingSuggestion?: string;
  aiParsingSuggestionReason?: string;
  /** Fixed module-specific rules injected into every AI read prompt for this file type. */
  aiReadRules?: string;
}

interface PreviewConfig {
  previewDate: string;
}

interface LineConfig {
  lineFilterId: number;
  lineFilters: LineFilter[]; // Changed from single filter to array
  skipHeaderLines: number;
  skipFooterLines: number;
  tranTypeFilterId: number;
  tranTypeIdentifier: string;
  tranTypeIdentifierValue: string;
  staticTranType?: string; // For static_type method: 'D' or 'C'

  // Enhanced: Array-based identifiers (backward compatible)
  debitIdentifier: string; // Legacy: single identifier (kept for backward compatibility)
  creditIdentifier: string; // Legacy: single identifier (kept for backward compatibility)
  debitIdentifiers: string[]; // New: multiple identifiers for debit
  creditIdentifiers: string[]; // New: multiple identifiers for credit

  // Enhanced: Negative amount handling (amounts always stored as absolute)
  hasNegativeAmounts: boolean; // Checkbox to enable negative handling
  negativeAmountHandling:
  | "ignore"
  | "invert_type"
  | "negatives_as_debit"
  | "negatives_as_credit";

  // Enhanced: Unmatched/inverse transaction type fallback
  unmatchedTranType: "unknown" | "debit" | "credit"; // What to assign to lines not matching any identifier

  // Enhanced: Per-side identification methods (allows different matching per transaction type)
  debitIdentifierMethod: string; // Method for matching debit identifiers
  creditIdentifierMethod: string; // Method for matching credit identifiers

  colName: string;
}

interface LineFilter {
  id: number;
  type: string;
  value: string;
  enabled: boolean;
  priority: number;

  // Column-specific filtering
  applyTo: "entire_line" | "column";
  columnIndex?: number; // 0-based column index when applyTo = 'column'

  // Negation toggle (replaces not_* filter types)
  negate: boolean; // Invert the match result

  // Logical operators
  logicOperator: "AND" | "OR"; // How this filter combines with the next filter

  // Grouping support
  groupId?: string; // Filters with same groupId are grouped together
  groupLogic?: "AND" | "OR"; // Logic operator within the group

  // Action on match
  action: "INCLUDE" | "EXCLUDE"; // What to do when filter matches

  // Case sensitivity
  caseSensitive: boolean; // Case-sensitive matching (for text filters)

  // Regex-specific fields
  regexFlags?: string; // e.g., 'i', 'g', 'm' (deprecated in favor of caseSensitive)
  captureGroup?: number; // Which capture group to extract (0 = full match, 1+ = groups)

  // Documentation
  description?: string; // Optional user notes for this filter
}

interface ColumnField {
  colName?: string;
  type: string;
  required: boolean;
  header: string;
}

interface ColumnMapping extends ColumnField {
  id?: number | null;
  colName?: string; // alias for backward compatibility
  colIndex: number | null;
  startPosition: number | null;
  endPosition: number | null;
  regexPattern: string;
  regexGroup: number;
  format: string;
  mandatory: boolean;
  // XML-specific fields
  xmlPath?: string;
  extractionType?: "element" | "attribute" | "mixed";
  attributeName?: string;
  defaultValue?: string;
  advancedType?: string;
  // Bridge extraction fields — reference columns by their configured colName
  bridgeColumnName?: string | null;
  comparisonSourceColumnName?: string | null;
  comparisonBridgeColumnName?: string | null;
}

interface XMLTreeNode {
  name: string;
  path: string;
  type: "element" | "text";
  attributes: { name: string; value: string; path: string }[];
  children: XMLTreeNode[];
  value: string | null;
}

interface XMLValidationStatus {
  success: boolean;
  message: string;
  details: string | null;
}

interface PreviewRow {
  _rowNum: number;
  _rawLine: string;
  _transactionType: string;
  [key: string]: any;
}

interface AiMappingSuggestion {
  colName: string;
  columnIndex: number | null;
  sourceHeader?: string | null;
  confidence?: number | null;
  reason?: string | null;
}

interface AiMappingTransactionType {
  identifier?: string;
  columnIndex?: number | null;
  sourceHeader?: string | null;
  debitIdentifiers?: string[];
  creditIdentifiers?: string[];
  reason?: string | null;
}

const SAMPLE_DATA = {
  delimited: `HEADER|2024-01-15|TRANSACTION FILE
ACC123456|2024-01-15|TXN001|DEPOSIT|500.00|USD|REF001|Branch A
ACC123456|2024-01-16|TXN002|WITHDRAWAL|200.00|USD|REF002|Branch B
FOOTER|TOTAL RECORDS: 2`,

  fixedWidth: `HDR20240115TRANSACTION FILE          
ACC123456202401151000012000050000USDREF001    DEPOSIT   Branch A
ACC123456202401161000022000020000USDREF002    WITHDRAWALBranch B
FTR00002TOTAL RECORDS`,

  tabDelimited: `HEADER\t2024-01-15\tTRANSACTION FILE
ACC123456\t2024-01-15\tTXN001\tDEPOSIT\t500.00\tUSD\tREF001\tBranch A
ACC123456\t2024-01-16\tTXN002\tWITHDRAWAL\t200.00\tUSD\tREF002\tBranch B
FOOTER\tTOTAL RECORDS: 2`,
};

const RECON_TYPES = [];
const FILE_TYPES = ["Statement", "Transaction", "Settlement", "Posting"];
const MGT_TYPES = ["Reconciliation", "Settlement", "Posting"];

const DELIMITER_OPTIONS = [
  { label: "Pipe (|)", value: "|" },
  { label: "Comma (,)", value: "," },
  { label: "Semicolon (;)", value: ";" },
  { label: "Tilde (~)", value: "~" },
  { label: "Tab (\\t)", value: "\\t" },
  {
    label: "Excel (Special)",
    value: "\u001F",
    description: "ASCII Unit Separator - Safe for Excel files",
  },
  { label: "Regex (pattern)", value: "regex" },
  { label: "Custom", value: "custom" },
];

const PARSING_METHODS = [
  { value: "delimited", label: "Delimited (with separator)" },
  { value: "fixed_width", label: "Fixed Width (position-based)" },
  { value: "xml", label: "XML (Hierarchical)" },
  { value: "pdf", label: "PDF (text extraction)" },
  { value: "ocr", label: "OCR (scanned documents — AI read)" },
];

const LINE_IDENTIFIER_TYPES = [
  // Special filters (entire line only)
  {
    value: "skip_header",
    label: "Skip Header Lines",
    needsValue: true,
    isRegex: false,
    supportsColumn: false,
    description: "Skip N lines from the top of the file",
  },
  {
    value: "skip_footer",
    label: "Skip Footer Lines",
    needsValue: true,
    isRegex: false,
    supportsColumn: false,
    description: "Skip N lines from the bottom of the file",
  },

  // Text matching filters (support both line and column)
  {
    value: "starts_with",
    label: "Starts With",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text starts with the specified value",
  },
  {
    value: "ends_with",
    label: "Ends With",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text ends with the specified value",
  },
  {
    value: "contains",
    label: "Contains",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text contains the specified value",
  },
  {
    value: "equals",
    label: "Equals",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text matches the value exactly",
  },

  // Regex matching (support both line and column)
  {
    value: "matches",
    label: "Matches Regex",
    needsValue: true,
    isRegex: true,
    supportsColumn: true,
    description: "Text matches the regular expression pattern",
  },

  // Empty checks (support both line and column)
  {
    value: "is_empty",
    label: "Is Empty",
    needsValue: false,
    isRegex: false,
    supportsColumn: true,
    description: "Text is empty or contains only whitespace",
  },

  // Length checks (support both line and column)
  {
    value: "length_greater",
    label: "Length Greater Than",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text length is greater than N characters",
  },
  {
    value: "length_less",
    label: "Length Less Than",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text length is less than N characters",
  },
  {
    value: "length_equals",
    label: "Length Equals",
    needsValue: true,
    isRegex: false,
    supportsColumn: true,
    description: "Text length equals exactly N characters",
  },
];

const TRANSACTION_IDENTIFIER_TYPES = [
  { value: "static_type", label: "Static Assignment (All Same Type)" },
  { value: "amount_columns", label: "From Amount Columns (Debit/Credit)" },
  { value: "column", label: "Column Value" },
  { value: "contains", label: "Line Contains" },
  { value: "starts_with", label: "Line Starts With" },
  { value: "ends_with", label: "Line Ends With" },
  { value: "regex", label: "Regex Pattern" },
];

const NEGATIVE_AMOUNT_HANDLING_TYPES = [
  {
    value: "ignore",
    label: "Ignore Sign",
    description:
      "Transaction type determined by column position or identifier only. Negative signs are ignored. All amounts stored as absolute values.",
  },
  {
    value: "invert_type",
    label: "Invert Transaction Type",
    description:
      "Negative amounts indicate opposite type. E.g., -100 in debit column becomes a credit transaction with amount 100.",
  },
  {
    value: "negatives_as_debit",
    label: "Negatives are Debits",
    description:
      "Any negative amount is treated as a debit transaction. Common for single amount column files. Amount stored as absolute value.",
  },
  {
    value: "negatives_as_credit",
    label: "Negatives are Credits",
    description:
      "Any negative amount is treated as a credit transaction. Common for single amount column files. Amount stored as absolute value.",
  },
];

const IDENTIFIER_METHODS = [
  { value: "column", label: "Column Value" },
  { value: "contains", label: "Contains" },
  { value: "starts_with", label: "Starts With" },
  { value: "ends_with", label: "Ends With" },
  { value: "regex", label: "Regex Pattern" },
];

const UNMATCHED_TRAN_TYPES = [
  {
    value: "unknown",
    label: "Mark as Unknown (Default)",
    description:
      "Lines not matching any identifier are marked UNKNOWN. Both debit and credit identifiers are required.",
  },
  {
    value: "debit",
    label: "Treat as Debit",
    description:
      "Any line not matching the specified identifiers becomes a DEBIT transaction. Credit identifiers become optional.",
  },
  {
    value: "credit",
    label: "Treat as Credit",
    description:
      "Any line not matching the specified identifiers becomes a CREDIT transaction. Debit identifiers become optional.",
  },
];

const COLUMN_FIELDS: ColumnField[] = [
  {
    colName: "glAccount",
    type: "text",
    required: true,
    header: "GL account number",
  },
  {
    colName: "accountNumber",
    type: "text",
    required: false,
    header: "Unique account number",
  },
  {
    colName: "customerAccount",
    type: "text",
    required: false,
    header: "Customer account number",
  },
  {
    colName: "statementAccount",
    type: "text",
    required: false,
    header: "Statement account number",
  },
  {
    colName: "phoneNumber",
    type: "text",
    required: false,
    header: "Phone number",
  },
  {
    colName: "cardNumber",
    type: "text",
    required: false,
    header: "Card number",
  },
  {
    colName: "tranDate",
    type: "date",
    required: true,
    header: "Transaction date",
  },
  {
    colName: "tranId",
    type: "text",
    required: true,
    header: "Transaction identifier(ID)",
  },
  {
    colName: "tranType",
    type: "text",
    required: true,
    header: "Transaction PartTranType",
  },
  { colName: "valueDate", type: "date", required: false, header: "Value Date" },
  {
    colName: "tranAmount",
    type: "number",
    required: true,
    header: "Transaction amount",
  },
  {
    colName: "debitAmount",
    type: "number",
    required: false,
    header: "Debit transaction amount",
  },
  {
    colName: "creditAmount",
    type: "number",
    required: false,
    header: "Credit transaction amount",
  },
  {
    colName: "tranParticular",
    type: "text",
    required: true,
    header: "Transaction particular",
  },
  {
    colName: "tranParticular2",
    type: "text",
    required: false,
    header: "Transaction particular 2",
  },
  {
    colName: "transactionCurrency",
    type: "text",
    required: false,
    header: "Transaction currency",
  },
  {
    colName: "accountCurrency",
    type: "text",
    required: false,
    header: "Currency of the account",
  },
  {
    colName: "refNum",
    type: "text",
    required: false,
    header: "Reference number for tracking",
  },
  {
    colName: "tranRemarks",
    type: "text",
    required: false,
    header: "Remarks or notes for the transaction",
  },
  {
    colName: "rate",
    type: "number",
    required: false,
    header: "Exchange or interest rate applied",
  },
  {
    colName: "solId",
    type: "text",
    required: false,
    header: "Branch system identifier",
  },
  {
    colName: "tranEventCode",
    type: "text",
    required: false,
    header: "Code representing the transaction event",
  },
  {
    colName: "invoiceId",
    type: "text",
    required: false,
    header: "Linked invoice identifier",
  },
  {
    colName: "consumerId",
    type: "text",
    required: false,
    header: "Customer/consumer identifier",
  },
  {
    colName: "paymentTrackingId",
    type: "text",
    required: false,
    header: "Identifier for tracking payment",
  },
  {
    colName: "channel",
    type: "text",
    required: false,
    header: "Transaction channel (ATM, Mobile, etc.) code",
  },
  {
    colName: "refCurrency",
    type: "text",
    required: false,
    header: "Reference currency code",
  },
  {
    colName: "branchCode",
    type: "text",
    required: false,
    header: "Branch identifier where transaction occurred",
  },
  {
    colName: "finResponseCode",
    type: "text",
    required: false,
    header: "Finacle response code",
  },
  {
    colName: "tranStatus",
    type: "text",
    required: false,
    header: "Status of the transaction",
  },
  {
    colName: "agentCode",
    type: "text",
    required: false,
    header: "Agent code",
  },
  {
    colName: "processedDate",
    type: "date",
    required: false,
    header: "Processed date",
  },
  {
    colName: "totalAmount",
    type: "number",
    required: false,
    header: "Total amount",
  },
  {
    colName: "feeAmount",
    type: "number",
    required: false,
    header: "Fee amount",
  },
  {
    colName: "commissionAmount",
    type: "number",
    required: false,
    header: "Commission amount",
  },
  {
    colName: "fxAmount",
    type: "number",
    required: false,
    header: "FX amount",
  },
  {
    colName: "serialNumber",
    type: "text",
    required: false,
    header: "Serial number",
  },
  {
    colName: "runningBal",
    type: "number",
    required: false,
    header: "Running balance",
  },
  {
    colName: "openingBalance",
    type: "number",
    required: false,
    header: "Opening balance",
  },
  {
    colName: "closingBalance",
    type: "number",
    required: false,
    header: "Closing balance",
  },
  {
    colName: "senderAccount",
    type: "text",
    required: false,
    header: "Sender account",
  },
  {
    colName: "receiverAccount",
    type: "text",
    required: false,
    header: "Receiver account",
  },
  { colName: "columnA", type: "number", required: false, header: "Column A" },
  { colName: "columnB", type: "number", required: false, header: "Column B" },
  { colName: "columnC", type: "number", required: false, header: "Column C" },
  { colName: "columnD", type: "number", required: false, header: "Column D" },
  { colName: "columnE", type: "number", required: false, header: "Column E" },
  { colName: "columnF", type: "text", required: false, header: "Column F" },
  { colName: "columnG", type: "text", required: false, header: "Column G" },
  { colName: "columnH", type: "text", required: false, header: "Column H" },
  { colName: "columnI", type: "text", required: false, header: "Column I" },
  { colName: "columnJ", type: "text", required: false, header: "Column J" },
  { colName: "columnK", type: "text", required: false, header: "Column K" },
  { colName: "columnL", type: "text", required: false, header: "Column L" },
  { colName: "columnM", type: "text", required: false, header: "Column M" },
  { colName: "columnN", type: "text", required: false, header: "Column N" },
  { colName: "columnO", type: "date", required: false, header: "Column O" },
  { colName: "columnP", type: "date", required: false, header: "Column P" },
  { colName: "columnQ", type: "date", required: false, header: "Column Q" },
  { colName: "columnR", type: "date", required: false, header: "Column R" },
  { colName: "columnS", type: "text", required: false, header: "Column S" },
  { colName: "columnT", type: "text", required: false, header: "Column T" },
  { colName: "columnU", type: "number", required: false, header: "Column U" },
  { colName: "columnV", type: "number", required: false, header: "Column V" },
  { colName: "columnW", type: "text", required: false, header: "Column W" },
  { colName: "columnX", type: "text", required: false, header: "Column X" },
  { colName: "columnY", type: "text", required: false, header: "Column Y" },
  { colName: "columnZ", type: "text", required: false, header: "Column Z" },
];
