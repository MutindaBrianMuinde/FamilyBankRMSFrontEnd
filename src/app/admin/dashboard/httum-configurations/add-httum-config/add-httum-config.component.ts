import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from "rxjs";
import { takeUntil, finalize, debounceTime } from 'rxjs/operators';
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { AccountType, AmountSource, Column, EntryType, GlEntryConfig, HttumConfig, ModuleType, ServiceService,
  SourceType, TextPosition, TransactionCategory } from "src/app/users/services/service.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { GlMaintenance, MatchingConfigurationsService } from "src/app/admin/configurations/matching-configurations.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

interface GlEntryDisplay extends GlEntryConfig {
  valueDisplay?: string;
  narrationDisplay?: string;
}

@Component({
  selector: 'app-add-httum-config',
  templateUrl: './add-httum-config.component.html',
  styleUrl: './add-httum-config.component.sass',
  standalone: false,
})
export class AddHttumConfigComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  httumForm: FormGroup;
  glEntryForm: FormGroup;
  
  // Enums for dropdowns
  transactionCategories = Object.values(TransactionCategory);
  sourceTypes = Object.values(SourceType);
  entryTypes = Object.values(EntryType);
  accountTypes = Object.values(AccountType);
  amountSources = Object.values(AmountSource);
  textPositions = Object.values(TextPosition);
  
  moduleTypes: ModuleType[] = [];
  currencies: [] = [];
  allModules: any[] = [];
  glMaintenances: GlMaintenance[] = [];
  columns: Column[] = [];
  selectedGLNumber: string | null = null;
  loadingGlMaintenances = false;
  loadingModules = false;
  loadingCurrencies = false;
  loadingColumns = false;
  loading = false;

  page: number = 0;
  size: number = 200;
  sortBy: string = "id";
  direction: string = "desc";
  
  // Use the display interface for preview
  glEntriesPreview: GlEntryDisplay[] = [];
  customerAccountMode: 'gl' | 'column' | null = null; // null means neither selected yet
  draftSaved = false;
  currentStep = 1;
  mode: 'create' | 'edit' = 'create';
  private httumId: number | null = null;
  private destroy$ = new Subject<void>();
  private DRAFT_KEY = 'upload_file_config_draft';
  alertMessage: string = '';
  alertType: 'success' | 'error' = 'success';
  isEditingGlEntry = false;
  showPreview = true;

  // Table configuration - use GlEntryDisplay for formatter
  glEntryColumns = [
    { label: "Entry Order", field: "entryOrder" },
    { label: "Entry Type", field: "entryType" },
    { label: "Account Type", field: "accountType" },
    { label: "Amount Source", field: "amountSource" },
    { label: "Value", field: "valueDisplay", formatter: (row: GlEntryDisplay) => this.getValueDisplay(row) },
    { label: "Narration", field: "narrationDisplay", formatter: (row: GlEntryDisplay) => this.getNarrationDisplay(row) },
  ];

  glEntryActions: any[] = [];

  private editedGlEntryTemp: GlEntryDisplay | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private snackbar: NotificationToastService,
    private route: ActivatedRoute,
    private httumService: ServiceService,
    private configService: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog
  ) {
    this.httumForm = this.createHttumForm();
    this.glEntryForm = this.createGlEntryForm();
  }

  ngOnInit(): void {    
    this.searchModuleTypes();
    this.loadGlMaintenances();
    this.loadCurrencies();
    this.loadColumns();
    
    // Get mode and id from route parameters
    const modeParam = this.route.snapshot.paramMap.get('mode');
    const idParam = this.route.snapshot.paramMap.get('id');
    
    // Try to get data from navigation state
    const navigationState = this.router.getCurrentNavigation()?.extras.state || history.state;
    const httumData = navigationState?.['uploadFileConfig'];
    
    console.log('Mode parameter:', modeParam);
    console.log('ID parameter:', idParam);
    console.log('Navigation state data:', httumData);
    
    // Determine mode based on route parameters
    if (modeParam === 'edit' && idParam) {
      this.mode = 'edit';
      this.httumId = +idParam;
      console.log('Loading edit mode with ID:', this.httumId);
      
      if (httumData) {
        // Use data from navigation state
        this.populateForm(httumData);
      } else {
        // Fallback to API call if state is lost
        this.loadHttumConfig(this.httumId);
      }
    } else if (this.router.url.includes('/add')) {
      this.mode = 'create';
      console.log('Create mode detected');
      this.loadDraft();
    } else {
      this.mode = 'create';
      console.log('Defaulting to create mode');
      this.loadDraft();
    }

    // Set up actions
    this.glEntryActions = [
      { label: "Edit", icon: "edit", onClick: (row: GlEntryDisplay) => this.editGlEntry(row) },
      { label: "Delete", icon: "delete", color: "warn", onClick: (row: GlEntryDisplay) => this.removeGlEntryFromPreview(row) }
    ];

    // Auto-save draft
    this.httumForm.valueChanges.pipe(
      debounceTime(1000), 
      takeUntil(this.destroy$)
    ).subscribe(() => this.saveDraftIfNotView());
    
    this.glEntryForm.valueChanges.pipe(
      debounceTime(1000), 
      takeUntil(this.destroy$)
    ).subscribe(() => this.saveDraftIfNotView());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createHttumForm(): FormGroup {
    return this.fb.group({
      transactionCategory: ['', Validators.required],
      sourceCode: ['', [Validators.required, Validators.maxLength(100)]],
      uploadStat: ['O', Validators.required],
      ccyCd: ['', Validators.required],
      txnCode: ['', [Validators.required, Validators.maxLength(100)]],
      moduleTypeId: ['', Validators.required],
      sourceType: ['', Validators.required],
      customerAccountColumn: ['', Validators.required]
    });
  }

  private createGlEntryForm(glEntry?: GlEntryDisplay): FormGroup {
    const form = this.fb.group({
      instrumentNo: [glEntry?.instrumentNo || '', Validators.required],
      entryOrder: [glEntry?.entryOrder || this.glEntriesPreview.length + 1, [Validators.required, Validators.min(1)]],
      entryType: [glEntry?.entryType || '', Validators.required],
      accountType: [glEntry?.accountType || '', Validators.required],
      amountSource: [glEntry?.amountSource || '', Validators.required],
      percentageValue: [glEntry?.percentageValue || '', Validators.required],
      fixedAmount: [glEntry?.fixedAmount || '', Validators.required],
      amountColumn: [glEntry?.amountColumn || '', Validators.required],
      narrationConfig: this.fb.group({
        customText: [glEntry?.narrationConfig?.customText || '', [Validators.required, Validators.maxLength(100)]],
        columnName: [glEntry?.narrationConfig?.columnName || '', Validators.required],
        textPosition: [glEntry?.narrationConfig?.textPosition || '', Validators.required],
        separator: [glEntry?.narrationConfig?.separator || '', Validators.required],
        useColumn: [glEntry?.narrationConfig?.useColumn || false],
        useCustomText: [glEntry?.narrationConfig?.useCustomText || false]
      })
    });

    // Add conditional validators based on amount source
    form.get('amountSource')?.valueChanges.pipe(
      takeUntil(this.destroy$)
    ).subscribe((amountSource: AmountSource) => {
      this.updateAmountSourceValidators(form, amountSource);
    });

    return form;
  }

  private updateAmountSourceValidators(form: FormGroup, amountSource: AmountSource): void {
    const percentageControl = form.get('percentageValue');
    const fixedControl = form.get('fixedAmount');
    const columnControl = form.get('amountColumn');

    // Clear all validators first
    percentageControl?.clearValidators();
    fixedControl?.clearValidators();
    columnControl?.clearValidators();

    // Add validators based on amount source
    switch (amountSource) {
      case AmountSource.PERCENTAGE:
        percentageControl?.setValidators([Validators.required, Validators.min(0), Validators.max(100)]);
        break;
      case AmountSource.FIXED:
        fixedControl?.setValidators([Validators.required, Validators.min(0)]);
        break;
      case AmountSource.COLUMN:
        columnControl?.setValidators([Validators.required]);
        break;
      case AmountSource.MAIN_AMOUNT:
        // No additional validators needed
        break;
    }

    percentageControl?.updateValueAndValidity();
    fixedControl?.updateValueAndValidity();
    columnControl?.updateValueAndValidity();
  }

  private saveDraftIfNotView(): void {
    if (this.mode === 'create') {
      this.saveDraft();
    }
  }

  addGlEntryToPreview(): void {
    if (this.glEntryForm.valid) {
      const glEntryValue = this.glEntryForm.value;
      console.log('form', glEntryValue)
      
      // Create a GlEntryDisplay object with display properties
      const glEntryDisplay: GlEntryDisplay = {
        ...glEntryValue,
        valueDisplay: this.getValueDisplay(glEntryValue),
        narrationDisplay: this.getNarrationDisplay(glEntryValue)
      };

      console.log('gl entry', glEntryDisplay)

      if (this.isEditingGlEntry && this.editedGlEntryTemp) {
        this.glEntriesPreview = this.glEntriesPreview.filter(g => g !== this.editedGlEntryTemp);
      }

      this.glEntriesPreview = [...this.glEntriesPreview, glEntryDisplay];
      console.log('preview', this.glEntriesPreview)
      
      // Sort by entry order
      this.glEntriesPreview.sort((a, b) => a.entryOrder - b.entryOrder);
      
      this.cdr.detectChanges();

      this.showAlert('GL Entry ' + (this.isEditingGlEntry ? 'updated' : 'added') + ' successfully', 'success');
      this.resetGlEntryForm();
      this.saveDraftIfNotView();
    } else {
      this.glEntryForm.markAllAsTouched();
      this.showAlert('Please complete all required fields for GL Entry', 'error');
    }
  }

  editGlEntry(row: GlEntryDisplay): void {
    this.editedGlEntryTemp = row;
    this.glEntryForm.patchValue({
      instrumentNo: row.instrumentNo,
      entryOrder: row.entryOrder,
      entryType: row.entryType,
      accountType: row.accountType,
      amountSource: row.amountSource,
      percentageValue: row.percentageValue,
      fixedAmount: row.fixedAmount,
      amountColumn: row.amountColumn,
      narrationConfig: {
        customText: row.narrationConfig?.customText,
        columnName: row.narrationConfig?.columnName,
        textPosition: row.narrationConfig?.textPosition,
        separator: row.narrationConfig?.separator,
        useColumn: row.narrationConfig?.useColumn,
        useCustomText: row.narrationConfig?.useCustomText
      }
    });
    this.removeGlEntryFromPreview(row);
    this.isEditingGlEntry = true;
    this.cdr.detectChanges();
  }

  private resetGlEntryForm(): void {
    this.glEntryForm.reset({
      instrumentNo: '',
      entryOrder: this.glEntriesPreview.length + 1,
      entryType: '',
      accountType: '',
      amountSource: '',
      percentageValue: '',
      fixedAmount: '',
      amountColumn: '',
      narrationConfig: {
        customText: '',
        columnName: '',
        textPosition: '',
        separator: '',
        useColumn: false,
        useCustomText: false
      }
    });
    this.isEditingGlEntry = false;
    this.editedGlEntryTemp = null;
  }

  removeGlEntryFromPreview(row: GlEntryDisplay): void {
    this.glEntriesPreview = this.glEntriesPreview.filter(g => g !== row);
    // Reorder remaining entries
    this.glEntriesPreview.forEach((entry, index) => {
      entry.entryOrder = index + 1;
    });
    this.cdr.detectChanges();
    this.showAlert('GL Entry removed successfully', 'success');
    this.saveDraftIfNotView();
  }

  searchModuleTypes(searchTerm?: string) {
    this.loadingModules = true;
  
    const params = {
      page: 0,
      size: 1000,
      direction: 'asc',
      sortBy: 'moduleName',
      keyword: searchTerm ? searchTerm : ''
    };
  
    this.configService.searchAllModuleTypes(params).pipe(
      finalize(() => {
        this.loadingModules = false;
      }),
      takeUntil(this.destroy$))
    .subscribe({
      next: (res: any) => {
        this.moduleTypes = (res?.data || []).filter((m: any) => m.status === true).map((m: any) => ({
          id: m.id,
          name: m.moduleName,
          processType: m.processType,
          hasSessions: m.hasSessions,
          sessions: m.sessions || [],
          glMaintenances: m.glMaintenances
        }));
  
        this.loading = false;
      },
      error: () => (this.loading = false)
    });
  }

  checkModulesOnClick() {
    if (this.moduleTypes.length === 0 && !this.loadingModules) {
      this.snackbar.alertError('No modules found');
    }
  }

  loadGlMaintenances(): void {
    this.loadingGlMaintenances = true;
    this.matchingService
      .getAllGlMaintenances(0, 1000, 'glName', 'asc')
      .pipe(finalize(() => (this.loadingGlMaintenances = false)))
      .subscribe({
        next: (data) => {
          const allGLAccounts = data;
          this.glMaintenances = allGLAccounts.filter((sub: any) => sub.status === true);

          if (this.mode === 'edit') {
            const value = this.httumForm.get('customerAccountColumn')?.value;
            if (value) {
              const isGL = this.glMaintenances.some(gl => gl.glNumber === value);
              this.customerAccountMode = isGL ? 'gl' : 'column';
            }
          }
        },
        error: (err: HttpErrorResponse) => {
          console.error('GL load failed:', err);
          this.showAlert('Failed to load GL maintenances', 'error');
        }
      });
  }

  checkGlsOnClick() {
    if (this.glMaintenances.length === 0 && !this.loadingGlMaintenances) {
      this.snackbar.alertError('No GLs found');
    }
  }

  onGLSelect(glNumber: string) {
    if (glNumber) {
      this.customerAccountMode = 'gl';
      this.httumForm.get('customerAccountColumn')?.setValue(glNumber);
    } else {
      this.customerAccountMode = null;
      this.httumForm.get('customerAccountColumn')?.setValue('');
    }
  }

  onColumnSelect(columnName: string) {
    if (columnName) {
      this.customerAccountMode = 'column';
      this.httumForm.get('customerAccountColumn')?.setValue(columnName);
    } else {
      this.customerAccountMode = null;
      this.httumForm.get('customerAccountColumn')?.setValue('');
    }
  }

  clearGLSelection() {
    if (this.customerAccountMode === 'gl') {
      this.httumForm.get('customerAccountColumn')?.setValue(null);
      this.customerAccountMode = null;
    }
  }

  clearColumnSelection() {
    if (this.customerAccountMode === 'column') {
      this.httumForm.get('customerAccountColumn')?.setValue(null);
      this.customerAccountMode = null;
    }
  }

  loadCurrencies(): void {
    this.loadingCurrencies = true;

    this.configService.getAllCurrencies(this.page, this.size, 'currencyName', 'asc')
    .pipe(
      finalize(() => {
        this.loadingCurrencies = false;
      })
    )
    .subscribe({
      next: (res: any) => {
        const allCurr =  res.result?.data || [];
        console.log('currencies', allCurr);
        this.currencies = allCurr.filter(sub => sub.status === true);
      },
      error: (err) => {
        console.error("Error loading currencies:", err);
      },
    });
  }

  checkCurrenciesOnClick() {
    if (this.currencies.length === 0 && !this.loadingCurrencies) {
      this.snackbar.alertError('No currencies found');
    }
  }

  private loadColumns(): void {
    this.loadingColumns = true;

    this.httumService.fetchColumnsConfig().pipe(
      finalize(() => this.loadingColumns = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        this.columns = res.columns.map((col: string) => ({
          columnName: col,
          headerName: this.formatHeader(col)
        }));
      },
      error: () => this.showAlert('Failed to load columns', 'error')
    });
  }

  checkColumnsOnClick() {
    if (this.columns.length === 0 && !this.loadingColumns) {
      this.snackbar.alertError('No columns found');
    }
  }

  private formatHeader(column: string): string {
    return column
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, c => c.toUpperCase());
  }

  getFilteredColumns(searchTerm: string = ''): Column[] {
    if (!searchTerm) return this.columns;
    const term = searchTerm.toLowerCase();
    return this.columns.filter(col =>
      col.headerName.toLowerCase().includes(term) ||
      col.columnName.toLowerCase().includes(term)
    );
  }

  // Determines which dropdown to show on edit
  get showGLAccount(): boolean {
    if (this.mode === 'edit' && this.httumForm.get('customerAccountColumn')?.value) {
      return this.glMaintenances.some(gl => gl.glNumber === this.httumForm.get('customerAccountColumn')?.value);
    }
    return this.customerAccountMode !== 'column';
  }

  get showCustomerColumn(): boolean {
    if (this.mode === 'edit' && this.httumForm.get('customerAccountColumn')?.value) {
      return this.getFilteredColumns('').some(col => col.columnName === this.httumForm.get('customerAccountColumn')?.value);
    }
    return this.customerAccountMode !== 'gl';
  }

  private saveDraft(): void {
    const draft = {
      httum: this.httumForm.value,
      glEntriesPreview: this.glEntriesPreview,
      currentStep: this.currentStep,
      timestamp: new Date().toISOString()
    };
    localStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
    this.draftSaved = true;
  }

  private loadDraft(): void {
    if (this.mode === 'create') {
      const draft = localStorage.getItem(this.DRAFT_KEY);
      if (draft) {
        const parsed = JSON.parse(draft);
        this.httumForm.patchValue(parsed.httum);
        this.glEntriesPreview = parsed.glEntriesPreview || [];
        this.currentStep = parsed.currentStep || 1;
        this.draftSaved = true;
        this.showAlert('Draft restored', 'success');
      }
    }
  }

  private clearDraft(): void {
    localStorage.removeItem(this.DRAFT_KEY);
    this.draftSaved = false;
  }

  private loadHttumConfig(id: number): void {
    this.loading = true;
    this.httumService.fetchHTTUMConfigById(id).pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (config) => {
        console.log('Loaded Upload File config:', config);
        this.populateForm(config);
      },
      error: (err) => {
        console.error('Error loading Upload File config:', err);
        this.showAlert('Failed to load Upload File config', 'error');
      }
    });
  }

  private populateForm(config: HttumConfig): void {
    this.glEntriesPreview = [];
    
    this.httumForm.patchValue({
      transactionCategory: config.transactionCategory,
      sourceCode: config.sourceCode,
      uploadStat: config.uploadStat,
      ccyCd: config.ccyCd,
      txnCode: config.txnCode,
      moduleTypeId: config.moduleTypeId,
      sourceType: config.sourceType,
      customerAccountColumn: config.customerAccountColumn
    });

    if (config.glEntryConfigs && config.glEntryConfigs.length > 0) {
      config.glEntryConfigs.forEach((glEntry: GlEntryConfig) => {
        const glEntryDisplay: GlEntryDisplay = {
          ...glEntry,
          valueDisplay: this.getValueDisplay(glEntry),
          narrationDisplay: this.getNarrationDisplay(glEntry)
        };
        this.glEntriesPreview.push(glEntryDisplay);
      });
    }

    this.glEntryForm.patchValue({
      entryOrder: this.glEntriesPreview.length + 1,
    });
    console.log('upload file form', this.httumForm, "gl entry", this.glEntryForm)

    const value = config.customerAccountColumn;

    if (value) {
      const isGL = this.glMaintenances.some(gl => gl.glNumber === value);
      this.customerAccountMode = isGL ? 'gl' : 'column';
    }
    
    this.cdr.detectChanges();
  }

  changeStep(dir: number): void {
    const next = this.currentStep + dir;

    if (next > 2) return;
    if (next < 1) return;

    if (next === 2) {
      if (!this.httumForm.valid) {
        this.httumForm.markAllAsTouched();
        this.showAlert('Please complete all required fields in Step 1', 'error');
        return;
      }
    }

    this.currentStep = next;
    window.scrollTo(0, 0);
  }

  onSubmit(): void {
    if (!this.httumForm.valid) {
      this.httumForm.markAllAsTouched();
      this.showAlert('Please complete Step 1 fields', 'error');
      this.currentStep = 1;
      return;
    }

    if (this.glEntriesPreview.length === 0) {
      this.showAlert('Please add at least one GL Entry', 'error');
      return;
    }

    this.loading = true;

    // Remove display properties before sending to API
    const glEntryConfigs: GlEntryConfig[] = this.glEntriesPreview.map(entry => {
      const { valueDisplay, narrationDisplay, ...cleanEntry } = entry;
      return cleanEntry;
    });

    const payload: HttumConfig = {
      ...this.httumForm.value,
      glEntryConfigs: glEntryConfigs
    };
    console.log('payload', payload)

    const call = this.mode === 'edit' 
      ? this.httumService.updateHTTUMConfig(this.httumId!, payload)
      : this.httumService.createHTTUMConfig(payload);

    call.pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        const successMessage = this.mode === 'edit' 
          ? 'Upload File config updated successfully!' 
          : 'Upload File config added successfully!';
        this.snackbar.alertSuccess(successMessage);
        this.clearDraft();
        // Navigate back to parent
        this.router.navigate(['/admin/dashboard/upload-file-config'])
          .then(success => console.log('Back navigation successful:', success))
          .catch(error => console.error('Back navigation failed:', error));
      },
      error: (err: any) => {
        console.error('Upload File save error:', err);
        const msg = err?.error.error || 'Failed to save upload file config';
        this.snackbar.alertError(msg);
      }
    });
  }

  onCancel(): void {
    const dirty = this.httumForm.dirty || this.glEntryForm.dirty || this.glEntriesPreview.length > 0;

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
          this.clearDraft();
          this.router.navigate(['/admin/dashboard/upload-file-config']);
        }
      });
    } else {
      this.router.navigate(['/admin/dashboard/upload-file-config']);
    }
  }

  // Helper methods
  getValueDisplay(glEntry: any): string {
    switch (glEntry.amountSource) {
      case AmountSource.PERCENTAGE:
        return `${glEntry.percentageValue || 0}`;
      case AmountSource.FIXED:
        return `${glEntry.fixedAmount || 0}`;
      case AmountSource.COLUMN:
        const column = this.columns.find(c => c.columnName === glEntry.amountColumn);
        return `${column?.headerName || glEntry.amountColumn}`;
      case AmountSource.MAIN_AMOUNT:
        return 'Main Amount';
      default:
        return 'N/A';
    }
  }

  getNarrationDisplay(glEntry: any): string {
    const narration = glEntry.narrationConfig;
    if (!narration) return 'No narration';
    
    const parts = [];
    if (narration.useCustomText && narration.customText) {
      parts.push(narration.customText);
    }
    if (narration.useColumn && narration.columnName) {
      const column = this.columns.find(c => c.columnName === narration.columnName);
      parts.push(column?.headerName || narration.columnName);
    }
    
    return parts.length > 0 ? parts.join(narration.separator || ' - ') : 'No narration configured';
  }

  formatEnumValue(value: string): string {
    return value.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
  }

  showAlert(message: string, type: 'success' | 'error'): void {
    this.alertMessage = message;
    this.alertType = type;
    setTimeout(() => this.alertMessage = '', 5000);
  }
}