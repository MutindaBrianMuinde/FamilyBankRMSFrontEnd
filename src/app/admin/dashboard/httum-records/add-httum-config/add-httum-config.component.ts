import { Component, OnInit, OnDestroy, ChangeDetectorRef } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil, finalize, debounceTime } from 'rxjs/operators';
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { AccountType, AmountSource, Column, EntryType, GlEntryConfig, HttumConfig, ModuleType, ServiceService,
  SourceType, TextPosition, TransactionCategory } from "src/app/users/services/service.service";

interface GlEntryDisplay extends GlEntryConfig {
  valueDisplay?: string;
  narrationDisplay?: string;
}

interface ApiResponse<T = any> {
  data: T;
}

interface HttumResponseData {
  message: string;
  // include any other fields your API returns
}

@Component({
  selector: 'app-add-httum-config',
  templateUrl: './add-httum-config.component.html',
  styleUrl: './add-httum-config.component.sass',
  standalone: false,
})
export class AddHttumConfigComponent implements OnInit, OnDestroy {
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
  columns: Column[] = [];
  loadingModuleTypes = false;
  loadingColumns = false;
  loading = false;
  
  // Use the display interface for preview
  glEntriesPreview: GlEntryDisplay[] = [];
  draftSaved = false;
  currentStep = 1;
  mode: 'create' | 'edit' | 'view' = 'create';
  private httumId: number | null = null;
  private destroy$ = new Subject<void>();
  private DRAFT_KEY = 'httum_config_draft';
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
    private route: ActivatedRoute,
    private httumService: ServiceService,
    private cdr: ChangeDetectorRef,
    private dialog: MatDialog
  ) {
    this.httumForm = this.createHttumForm();
    this.glEntryForm = this.createGlEntryForm();
  }

  ngOnInit(): void {
    console.log('AddHttumConfigComponent ngOnInit');
    
    this.loadModuleTypes();
    this.loadColumns();
    
    // Get mode and id from route parameters
    const modeParam = this.route.snapshot.paramMap.get('mode');
    const idParam = this.route.snapshot.paramMap.get('id');
    
    // Try to get data from navigation state
    const navigationState = this.router.getCurrentNavigation()?.extras.state || history.state;
    const httumData = navigationState?.['httumConfig'];
    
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
    } else if (modeParam === 'view' && idParam) {
      this.mode = 'view';
      this.httumId = +idParam;
      console.log('Loading view mode with ID:', this.httumId);
      
      if (httumData) {
        // Use data from navigation state
        this.populateForm(httumData);
        this.disableForms();
      } else {
        // Fallback to API call if state is lost
        this.loadHttumConfig(this.httumId);
        this.disableForms();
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
    if (this.mode !== 'view') {
      this.glEntryActions = [
        { label: "Edit", icon: "edit", onClick: (row: GlEntryDisplay) => this.editGlEntry(row) },
        { label: "Delete", icon: "delete", color: "warn", onClick: (row: GlEntryDisplay) => this.removeGlEntryFromPreview(row) }
      ];
    }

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
      moduleTypeId: ['', Validators.required],
      sourceType: ['', Validators.required],
      customerAccountColumn: ['', Validators.required]
    });
  }

  private createGlEntryForm(glEntry?: GlEntryDisplay): FormGroup {
    const form = this.fb.group({
      entryOrder: [glEntry?.entryOrder || this.glEntriesPreview.length + 1, [Validators.required, Validators.min(1)]],
      entryType: [glEntry?.entryType || '', Validators.required],
      accountType: [glEntry?.accountType || '', Validators.required],
      amountSource: [glEntry?.amountSource || '', Validators.required],
      percentageValue: [glEntry?.percentageValue || ''],
      fixedAmount: [glEntry?.fixedAmount || ''],
      amountColumn: [glEntry?.amountColumn || ''],
      narrationConfig: this.fb.group({
        customText: [glEntry?.narrationConfig?.customText || '', Validators.required],
        columnName: [glEntry?.narrationConfig?.columnName || ''],
        textPosition: [glEntry?.narrationConfig?.textPosition || ''],
        separator: [glEntry?.narrationConfig?.separator || ''],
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

  private disableForms(): void {
    this.httumForm.disable();
    this.glEntryForm.disable();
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
        separator: ' - ',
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

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;

    this.httumService.fetchModules().pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        // Handle both array and wrapped response
        this.moduleTypes = Array.isArray(res) ? res : res?.data || [];
        console.log('Loaded modules:', this.moduleTypes);
      },
      error: () => this.showAlert('Failed to load module types', 'error')
    });
  }

  private loadColumns(): void {
    this.loadingColumns = true;

    this.httumService.fetchColumns().pipe(
      finalize(() => this.loadingColumns = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        // res.columns is string[]
        this.columns = res.columns.map((col: string) => ({
          columnName: col,
          headerName: this.formatHeader(col)
        }));
      },
      error: () => this.showAlert('Failed to load columns', 'error')
    });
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
    this.httumService.fetchHTTUM(id).pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (config) => {
        console.log('Loaded HTTUM config:', config);
        this.populateForm(config);
      },
      error: (err) => {
        console.error('Error loading HTTUM config:', err);
        this.showAlert('Failed to load HTTUM config', 'error');
      }
    });
  }

  private populateForm(config: HttumConfig): void {
    this.glEntriesPreview = [];
    
    this.httumForm.patchValue({
      transactionCategory: config.transactionCategory,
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
    console.log('httum form', this.httumForm, "gl entry", this.glEntryForm)
    
    this.cdr.detectChanges();
  }

  changeStep(dir: number): void {
    const next = this.currentStep + dir;

    if (next > 2) return;
    if (next < 1) return;

    if (next === 2 && this.mode !== 'view') {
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
      ? this.httumService.updateHTTUM(this.httumId!, payload)
      : this.httumService.createHTTUM(payload);

    call.pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: ApiResponse<HttumResponseData>) => {
        const message = res.data.message || `HTTUM Config ${this.mode === 'edit' ? 'updated' : 'created'} successfully!`;
        this.showAlert(message, 'success');
        this.clearDraft();
        // Navigate back to parent
        this.router.navigate(['/admin/dashboard/httum-records'])
          .then(success => console.log('Back navigation successful:', success))
          .catch(error => console.error('Back navigation failed:', error));
      },
      error: (err: any) => {
        const msg = (err.error?.data as HttumResponseData)?.message || 'Failed to save HTTUM config';
        this.showAlert(msg, 'error');
      }
    });
  }

  onCancel(): void {
    const dirty =
      this.httumForm.dirty ||
      this.glEntryForm.dirty ||
      this.glEntriesPreview.length > 0;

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
          this.router.navigate(['/admin/dashboard/httum-records']);
        }
      });
    } else {
      this.router.navigate(['/admin/dashboard/httum-records']);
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

  // Check if field should be shown based on amount source
  showPercentageField(): boolean {
    return this.glEntryForm.get('amountSource')?.value === AmountSource.PERCENTAGE;
  }

  showFixedField(): boolean {
    return this.glEntryForm.get('amountSource')?.value === AmountSource.FIXED;
  }

  showColumnField(): boolean {
    return this.glEntryForm.get('amountSource')?.value === AmountSource.COLUMN;
  }
}