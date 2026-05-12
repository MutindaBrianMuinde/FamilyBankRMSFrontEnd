import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject, Observable } from "rxjs";
import {
  takeUntil,
  debounceTime,
  distinctUntilChanged,
  map,
  startWith,
  finalize,
} from "rxjs/operators";
import { MatDialog } from "@angular/material/dialog";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { ReconService } from "src/app/admin/configurations/recon-status/recon.service";
import { MatSnackBar } from "@angular/material/snack-bar";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
  glNumberMatchWithStatementAccount?: boolean;
}

interface GlConfigData {
  glAccount: string;
  configType: string;
  moduleTypeId: number;
  currencyId: number;
  subsidiaryId?: number;
  status?: boolean;
}

@Component({
  standalone: false,
  selector: "app-add-gl-configs",
  templateUrl: "./add-gl-configs.component.html",
  styleUrls: ["./add-gl-configs.component.sass"],
})
export class AddGlConfigsComponent implements OnInit, OnDestroy {
  // Form Groups
  step1Form: FormGroup;
  step2Form: FormGroup;

  // Loading States
  loading = false;
  currentStep = 1;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;

  // Lookup Data
  currencies: LookupItem[] = [];
  moduleTypes: LookupItem[] = [];
  subsidiaries: LookupItem[] = [];

  configTypes = [
    "COMMISSION",
    "EXCISE_DUTY",
    "SETTLEMENT",
    "EXCHANGE",
    "WITHHOLDING_TAX",
    "MARKETING",
  ];

  // Loading states for lookups
  loadingCurrencies = false;
  loadingModuleTypes = false;

  // Filtered Lookup Data (for autocomplete)
  filteredCurrencies!: Observable<LookupItem[]>;
  filteredModuleTypes!: Observable<LookupItem[]>;
  filteredSubsidiaries!: Observable<LookupItem[]>;
  filteredConfigTypes!: Observable<string[]>;

  // File Upload
  selectedFile: File | null = null;
  showBulkUpload = false;
  currentUploadStep = 1;

  // Draft Key
  private readonly DRAFT_KEY = "settlement_gl_config_draft";
  private destroy$ = new Subject<void>();
  mode: "create" | "edit" | "view" = "create";
  glConfigId: number | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private snackbar: SnackbarService,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
  ) {
    this.step1Form = this.createStep1Form();
    this.step2Form = this.createStep2Form();
  }

  ngOnInit(): void {
    this.setupAutocomplete();
    this.loadLookupData();
    this.loadDraftFromSession();
    this.setupFormSubscriptions();

    const url = this.router.url;

    if (url.includes("/view/")) {
      this.mode = "view";
    } else if (url.includes("/edit/")) {
      this.mode = "edit";
    } else {
      this.mode = "create";
    }

    const id = this.route.snapshot.paramMap.get("id");
    if (id) {
      this.glConfigId = +id;
      this.loadConfig(this.glConfigId);
    }

    if (this.mode === "view") {
      this.disableAllForms();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private disableAllForms(): void {
    this.step1Form.disable();
    this.step2Form.disable();
  }

  trackByIndex(index: number, item: any): number {
    return index;
  }

  changeStep(direction: number): void {
    const newStep = this.currentStep + direction;
    if (newStep >= 1 && newStep <= 2) {
      this.currentStep = newStep;
    }
  }

  private createStep1Form(): FormGroup {
    const form = this.fb.group({
      glAccount: ["", [Validators.required, Validators.maxLength(100)]],
      configType: ["", Validators.required],
      configTypeSearch: ["", Validators.required],
      moduleTypeId: [null, Validators.required],
      moduleTypeSearch: ["", Validators.required],
      currencyId: [null, Validators.required],
      currencySearch: ["", Validators.required],
      subsidiaryId: [null],
      subsidiarySearch: [""],
    });

    if (this.mode === "edit") {
      (form as any).setControl("status", this.fb.control(true));
    }

    return form;
  }

  private createStep2Form(): FormGroup {
    return this.fb.group({
      dummyField: [""],
    });
  }

  private loadConfig(id: number): void {
    this.loading = true;
    this.configService
      .getSettlementGlConfigById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const data = res;
          this.populateForm(data);
          this.loading = false;
        },
        error: (err) => {
          this.loading = false;
          this.snackBar.open("Failed to load GL Config", "Close", {
            duration: 3000,
          });
        },
      });
  }

  private populateForm(data: any): void {
    this.step1Form.patchValue({
      glAccount: data.glAccount,
      configType: data.configType,
      configTypeSearch: data.configType,
      moduleTypeId: data.moduleTypeId,
      moduleTypeSearch: data.moduleTypeName,
      currencyId: data.currencyId,
      currencySearch: data.currencyName,
      subsidiaryId: data.subsidiaryId,
      subsidiarySearch: data.subsidiaryName,
    });

    if (this.mode === "edit") {
      this.step1Form.patchValue({ status: data.status });
    }
  }

  private setupAutocomplete(): void {
    this.filteredCurrencies = this.step1Form
      .get("currencySearch")!
      .valueChanges.pipe(
        startWith(""),
        debounceTime(300),
        distinctUntilChanged(),
        map((value) => this._filterCurrencies(value || "")),
      );

    this.filteredModuleTypes = this.step1Form
      .get("moduleTypeSearch")!
      .valueChanges.pipe(
        startWith(""),
        debounceTime(300),
        distinctUntilChanged(),
        map((value) => this._filterModuleTypes(value || "")),
      );

    this.filteredSubsidiaries = this.step1Form
      .get("subsidiarySearch")!
      .valueChanges.pipe(
        startWith(""),
        debounceTime(300),
        distinctUntilChanged(),
        map((value) => this._filterSubsidiaries(value || "")),
      );

    this.filteredConfigTypes = this.step1Form
      .get("configTypeSearch")!
      .valueChanges.pipe(
        startWith(""),
        debounceTime(300),
        distinctUntilChanged(),
        map((value) => this._filterConfigTypes(value || "")),
      );
  }

  private setupFormSubscriptions(): void {
    this.step1Form.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftToSession());

    this.step2Form.valueChanges
      .pipe(debounceTime(1000), takeUntil(this.destroy$))
      .subscribe(() => this.saveDraftToSession());
  }

  private loadLookupData(): void {
    this.loadCurrencies();
    this.loadModuleTypes();
    this.loadSubsidiaries();
  }

  private loadCurrencies(): void {
    this.loadingCurrencies = true;
    this.configService
      .getAllCurrencies(0, 100, "currencyName", "asc")
      .pipe(
        finalize(() => (this.loadingCurrencies = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response.result?.data || response;
          this.currencies = Array.isArray(data)
            ? data.map((item: any) => ({
                id: item.id,
                name: item.currencyName,
              }))
            : [];
        },
        error: (error) => {
          console.error("Error loading currencies:", error);
          this.snackBar.open("Failed to load currencies", "Close", {
            duration: 2000,
          });
        },
      });
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.reconService
      .getAllModuleTypes(0, 1000, "id", "asc")
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (moduleTypes: any[]) => {
          this.moduleTypes = moduleTypes.map((m: any) => ({
            id: m.id,
            name: m.name, // ReconService maps item.moduleName || item.name to 'name'
          }));
        },
        error: (error) => {
          console.error("Error loading module types:", error);
        },
      });
  }

  private loadSubsidiaries(): void {
    this.configService
      .getAllSubsidiaries(0, 100, "subsidiaryName", "asc")
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (subs: any) => {
          const data = subs?.result?.data || subs;
          this.subsidiaries = Array.isArray(data)
            ? data.map((s: any) => ({
                id: s.id,
                name: s.subsidiaryName,
              }))
            : [];
        },
      });
  }

  private _filterCurrencies(value: string): LookupItem[] {
    if (typeof value !== "string") return this.currencies;
    const filterValue = value.toLowerCase();
    return this.currencies.filter(
      (c) =>
        c.name.toLowerCase().includes(filterValue) ||
        (c.code && c.code.toLowerCase().includes(filterValue)),
    );
  }

  private _filterModuleTypes(value: string): LookupItem[] {
    if (typeof value !== "string") return this.moduleTypes;
    const filterValue = value.toLowerCase();
    return this.moduleTypes.filter((m) =>
      m.name.toLowerCase().includes(filterValue),
    );
  }

  private _filterSubsidiaries(value: string): LookupItem[] {
    if (typeof value !== "string") return this.subsidiaries;
    const filterValue = value.toLowerCase();
    return this.subsidiaries.filter((s) =>
      s.name.toLowerCase().includes(filterValue),
    );
  }

  private _filterConfigTypes(value: string): string[] {
    if (typeof value !== "string") return this.configTypes;
    const filterValue = value.toLowerCase();
    return this.configTypes.filter((t) =>
      t.toLowerCase().includes(filterValue),
    );
  }

  displayItem = (item: LookupItem): string => {
    return item?.name || "";
  };

  onCurrencySelected(event: any): void {
    const currency = event.option.value as LookupItem;
    this.step1Form.patchValue({
      currencyId: currency.id,
      currencySearch: currency.name,
    });
  }

  onModuleSelected(event: any): void {
    const moduleType = event.option.value as LookupItem;
    this.step1Form.patchValue({
      moduleTypeId: moduleType.id,
      moduleTypeSearch: moduleType.name,
    });
  }

  onSubsidiarySelected(event: any): void {
    const sub = event.option.value as LookupItem;
    this.step1Form.patchValue({
      subsidiaryId: sub.id,
      subsidiarySearch: sub.name,
    });
  }

  onConfigTypeSelected(event: any): void {
    const type = event.option.value as string;
    this.step1Form.patchValue({
      configType: type,
      configTypeSearch: type,
    });
  }

  // Session storage
  private saveDraftToSession(): void {
    const draft = {
      step1: this.step1Form.value,
      step2: this.step2Form.value,
      timestamp: new Date().toISOString(),
    };
    sessionStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
  }

  private loadDraftFromSession(): void {
    if (this.mode === "edit") return;

    const draftJson = sessionStorage.getItem(this.DRAFT_KEY);
    if (draftJson) {
      try {
        const draft = JSON.parse(draftJson);
        this.step1Form.patchValue(draft.step1);
        this.step2Form.patchValue(draft.step2);
        this.snackBar.open("Draft restored from previous session", "Close", {
          duration: 2000,
        });
      } catch (error) {
        console.error("Failed to load draft:", error);
      }
    }
  }

  private clearDraft(): void {
    sessionStorage.removeItem(this.DRAFT_KEY);
  }

  // Step validation
  isStepValid(stepIndex: number): boolean {
    switch (stepIndex) {
      case 0:
        return this.step1Form.valid;
      case 1:
        return this.step2Form.valid;
      default:
        return false;
    }
  }

  isAllDataComplete(): boolean {
    return this.step1Form.valid;
  }

  submitStep(stepIndex: number): void {
    if (!this.isStepValid(stepIndex)) {
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
      return;
    }

    this.loading = true;
    try {
      this.saveDraftToSession();
      this.snackBar.open("Step saved!", "Close", { duration: 2000 });
      this.changeStep(1);
    } catch (error: any) {
      this.handleError("Error saving step", error);
    } finally {
      this.loading = false;
    }
  }

  // Template download
  downloadTemplate(): void {
    this.snackBar.open("Template download is not available yet", "Close", {
      duration: 2000,
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = [
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ];
      if (allowedTypes.includes(file.type)) {
        this.selectedFile = file;
        this.snackBar.open(`File selected: ${file.name}`, "Close", {
          duration: 2000,
        });
      } else {
        this.snackBar.open(
          "Please select a valid Excel file (.xls or .xlsx)",
          "Close",
          { duration: 2000 },
        );
        event.target.value = "";
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.snackBar.open("Please select a file first", "Close", {
        duration: 2000,
      });
      return;
    }
    this.snackBar.open("Bulk upload is not available yet", "Close", {
      duration: 2000,
    });
  }

  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
  }

  onSubmit(): void {
    if (!this.isAllDataComplete()) {
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
      return;
    }

    this.loading = true;
    const payload: GlConfigData = {
      glAccount: this.step1Form.value.glAccount!,
      configType: this.step1Form.value.configType!,
      moduleTypeId: this.step1Form.value.moduleTypeId!,
      currencyId: this.step1Form.value.currencyId!,
      subsidiaryId: this.step1Form.value.subsidiaryId!,
    };

    if (this.mode === "edit" && this.step1Form.get("status")) {
      payload.status = this.step1Form.value.status;
    }

    const request =
      this.mode === "edit"
        ? this.configService.updateSettlementGlConfig(this.glConfigId!, payload)
        : this.configService.createSettlementGlConfig(payload);

    request.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        this.clearDraft();
        const successMessage =
          this.mode === "edit"
            ? "Settlement GL Config updated successfully!"
            : "Settlement GL Config added successfully!";
        this.snackBar.open(successMessage, "Close", { duration: 2000 });
        this.router.navigate(["/admin/configurations/settlement/gl-configs"]);
      },
      error: (error: any) => {
        this.loading = false;
        console.error("Failed to save GL Config:", error);
        const errorMessage =
          error.error?.message || error.message || "Failed to save GL Config";
        this.snackBar.open(errorMessage, "Close", { duration: 5000 });
      },
    });
  }

  private handleError(message: string, error: any): void {
    this.snackBar.open(message, "Close", { duration: 5000 });
    console.error(message, error);
  }

  clearForm(): void {
    if (
      confirm("Are you sure you want to clear all fields and the saved draft?")
    ) {
      this.step1Form.reset();
      this.clearDraft();
      this.snackBar.open("Form cleared", "Close", { duration: 2000 });
    }
  }

  onCancel(): void {
    if (this.step1Form.dirty) {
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

      dialogRef.afterClosed().subscribe((confirmed: any) => {
        if (confirmed) {
          this.router.navigate(["/admin/configurations/settlement/gl-configs"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/settlement/gl-configs"]);
    }
  }
}
