import { Component, OnInit, OnDestroy, Inject, HostListener } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, debounceTime, distinctUntilChanged, map, startWith, finalize } from 'rxjs/operators';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ModuleTypeHandlerService } from "../../services/module-type-handler.service";
import { ReconService } from "../../../recon-status/recon.service";




interface LookupItem {
  id: number;
  name: string;
  code?: string;
  glNumberMatchWithStatementAccount?: boolean;
}

interface GLAccountData {
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  currencyId: number;
  // currencyCode: string;
  moduleTypeId: number;
  tolerance: number;
  accessFee: number;
  status?: boolean;
}

@Component({
  standalone: false,
  selector: 'app-add-gl-maintenance',
  templateUrl: './add-gl-maintenance.component.html',
  styleUrls: ['./add-gl-maintenance.component.scss']
})
export class AddGlMaintenanceComponent implements OnInit, OnDestroy {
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

  // Loading states for lookups
  loadingCurrencies = false;
  loadingModuleTypes = false;

  // Filtered Lookup Data (for autocomplete)
  filteredCurrencies!: Observable<LookupItem[]>;
  filteredModuleTypes!: Observable<LookupItem[]>;


  // File Upload
  selectedFile: File | null = null;
  showBulkUpload = false;

  // Draft Key
  private readonly DRAFT_KEY = 'gl_account_draft';
  private destroy$ = new Subject<void>();
  mode: 'create' | 'edit' | 'view' = 'create';
  private glAccountId: number | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    private reconservice: ReconService,
    private snackBar: MatSnackBar,
    private moduleTypeHandler: ModuleTypeHandlerService,

    private dialog: MatDialog
  ) {
    this.step1Form = this.createStep1Form();
    this.step2Form = this.createStep2Form();
  }

  ngOnInit(): void {
    this.setupAutocomplete();
    this.loadLookupData();
    this.loadDraftFromSession();
    this.setupFormSubscriptions();

    // Close dropdown when clicking outside
    // document.addEventListener('click', this.handleClickOutside.bind(this));

    const url = this.router.url;

    if (url.includes('/view/')) {
      this.mode = 'view';
    } else if (url.includes('/edit/')) {
      this.mode = 'edit';
    } else {
      this.mode = 'create';
    }

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.glAccountId = +id;
      this.loadGlAccount(this.glAccountId);
    }

    if (this.mode === 'view') {
      this.disableAllForms();
    }

    this.setupModuleTypeWatcher();
  }
  private setupModuleTypeWatcher(): void {
  this.step1Form.get('moduleTypeId')?.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe((moduleTypeId: number) => {
      if (!moduleTypeId || !this.moduleTypes.length) return;

      this.toggleStatementField(moduleTypeId);
    });
}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    // Remove event listener
    // document.removeEventListener('click', this.handleClickOutside.bind(this))

  }



  // Handle click outside to close dropdown
  // private handleClickOutside(event: Event): void {
  //   const target = event.target as HTMLElement;
  //   const dropdownElement = document.querySelector('[aria-labelledby="reconTypeDropdown"]');
  //   const buttonElement = document.querySelector('button[aria-label="Select Recon Type"]');

  //   if (dropdownElement && 
  //       !dropdownElement.contains(target) && 
  //       !target.closest('button[aria-label="Select Recon Type"]')) {
  //     this.showReconTypeDropdown = false;
  //   }
  // }




  private disableAllForms(): void {
    this.step1Form.disable();
    this.step2Form.disable();
  }

  // TrackBy functions for better performance
  trackByIndex(index: number, item: any): number {
    return index;
  }

  trackByAlertId(index: number, alert: any): number {
    return alert.id;
  }


  // Step navigation
  changeStep(direction: number): void {
    const newStep = this.currentStep + direction;
    if (newStep >= 1 && newStep <= 2) {
      this.currentStep = newStep;
    }
  }

  private createStep1Form(): FormGroup {
    const form = this.fb.group({
      glName: ['', [Validators.required, Validators.maxLength(100)]],
      glNumber: ['', [Validators.required, Validators.maxLength(50)]],
      statementAccountNumber: [{ value: '', disabled: true }],
      currencyId: [null, Validators.required],
      currencySearch: ['', Validators.required],
      moduleTypeId: [null, Validators.required],
      moduleTypeSearch: ['', Validators.required],
      tolerance: [0, [Validators.required, Validators.min(0)]],
      accessFee: [0, [Validators.required, Validators.min(0)]]
    });

    // Add status field only in edit mode using setControl
    if (this.mode === 'edit') {
      (form as any).setControl('status', this.fb.control(true));
    }

    return form;
  }

  private createStep2Form(): FormGroup {
    return this.fb.group({
      moduleTypeId: [null, Validators.required],
      moduleTypeSearch: ['', Validators.required],
      tolerance: [0, [Validators.required, Validators.min(0)]],
      accessFee: [0, [Validators.required, Validators.min(0)]]
    });
  }

  private loadGlAccount(id: number): void {
    this.loading = true;
    this.configservice.getGLAccountById(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (glAccount) => {
        this.populateForm(glAccount);
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.snackBar.open('Failed to load GL Account', 'Close', { duration: 3000 });
      }
    });
  }

private populateForm(gl: any): void {
  this.step1Form.patchValue({
    glName: gl.glName,
    glNumber: gl.glNumber,
    statementAccountNumber: gl.statementAccountNumber,
    currencyId: gl.currencyId,
    moduleTypeId: gl.moduleTypeId,
    tolerance: gl.tolerance,
    accessFee: gl.accessFee,
  });

  if (this.moduleTypes.length > 0) {
    this.toggleStatementField(gl.moduleTypeId);
    this.patchModuleTypeSearch(gl.moduleTypeId);
  } else {
    this.configservice.getAllModuleTypes(0, 1000, 'id', 'asc')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (moduleTypes: LookupItem[]) => {
          this.moduleTypes = moduleTypes;
          this.toggleStatementField(gl.moduleTypeId);
          this.patchModuleTypeSearch(gl.moduleTypeId);
        },
        error: (err) => console.error('Error loading module types:', err)
      });
  }

  // Patch currency search separately
  setTimeout(() => {
    const currency = this.currencies.find(c => c.id === gl.currencyId);
    if (currency) {
      this.step1Form.patchValue({ currencySearch: this.displayCurrency(currency) });
    }
  }, 300);
}

private patchModuleTypeSearch(moduleTypeId: number): void {
  const moduleType = this.moduleTypes.find(m => m.id === moduleTypeId);
  if (moduleType) {
    this.step1Form.patchValue({ moduleTypeSearch: this.displayModuleType(moduleType) });
  }
}

private toggleStatementField(moduleTypeId: number) {
  const moduleType = this.moduleTypes.find(m => m.id === moduleTypeId);
  if (moduleType?.glNumberMatchWithStatementAccount) {
    this.step1Form.get('statementAccountNumber')?.enable();
  } else {
    this.step1Form.get('statementAccountNumber')?.disable();
  }
  console.log('Selected module:', moduleType);
}

  private setupAutocomplete(): void {

    this.filteredCurrencies = this.step1Form.get('currencySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterCurrencies(value || ''))
    );

    this.filteredModuleTypes = this.step1Form.get('moduleTypeSearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterModuleTypes(value || ''))
    );
  }

  private setupFormSubscriptions(): void {
    this.step1Form.valueChanges.pipe(
      debounceTime(1000),
      takeUntil(this.destroy$)
    ).subscribe(() => this.saveDraftToSession());

    this.step2Form.valueChanges.pipe(
      debounceTime(1000),
      takeUntil(this.destroy$)
    ).subscribe(() => this.saveDraftToSession());
  }

  private loadLookupData(): void {
    this.loadCurrencies();
    this.loadModuleTypes();
  }

  private loadCurrencies(): void {
    this.loadingCurrencies = true;
    this.configservice.getAllCurrencies(0, 100, 'currencyName', 'asc').pipe(
      finalize(() => this.loadingCurrencies = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        console.log('Full currency response:', response);

        // const data = response.data?.content || response.content || response;
        const data = response.result?.data || response;

        this.currencies = Array.isArray(data) ? data.map((item: any) => ({
          id: item.id,
          name: item.currencyName,
        })) : [];

        console.log('Mapped currencies:', this.currencies);
      },
      error: (error) => {
        console.error('Error loading currencies:', error);
        this.snackBar.open('Failed to load currencies', 'Close', { duration: 2000 });
      }
    });
  }

private loadModuleTypes(): void {
  this.loadingModuleTypes = true;
  this.reconservice.getAllModuleTypes(0, 1000, 'id', 'asc')
    .pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    )
    .subscribe({
      next: (moduleTypes: LookupItem[]) => {
        this.moduleTypes = moduleTypes;
        console.log('Loaded module types:', this.moduleTypes);

         const selectedId = this.step1Form.get('moduleTypeId')?.value;
  if (selectedId) {
    this.toggleStatementField(selectedId);
  }
      },
      error: (error) => {
        console.error('Error loading module types:', error);
        this.snackBar.open('Failed to load module types', 'Close', { duration: 2000 });
      }
    });
}


  private _filterCurrencies(value: string): LookupItem[] {
    if (typeof value !== 'string') return this.currencies;
    const filterValue = value.toLowerCase();
    return this.currencies.filter(c =>
      c.name.toLowerCase().includes(filterValue) ||
      (c.code && c.code.toLowerCase().includes(filterValue))
    );
  }

  private _filterModuleTypes(value: string): LookupItem[] {
    if (typeof value !== 'string') return this.moduleTypes;
    const filterValue = value.toLowerCase();
    return this.moduleTypes.filter(m => m.name.toLowerCase().includes(filterValue));
  }

  // Display functions for autocomplete


  displayCurrency = (item: LookupItem): string => {
    return item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';
  }

  displayModuleType = (item: LookupItem): string => {
    return item?.name || '';
  }


  // Selection handlers
  onCurrencySelected(event: any): void {
    const currency = event.option.value as LookupItem;
    this.step1Form.patchValue({
      currencyId: currency.id,
      currencySearch: this.displayCurrency(currency),
      currencyCode: currency.code || ''
    });
  }

  // onModuleTypeSelected(event: any): void {
  //   const moduleType = event.option.value as LookupItem;
  //   this.step1Form.patchValue({
  //     moduleTypeId: moduleType.id,
  //     moduleTypeSearch: this.displayModuleType(moduleType)
  //   });
  // }

  onModuleTypeSelected(event: any): void {
    const moduleType = event.option.value as LookupItem & { glNumberMatchWithStatementAccount?: boolean };

    // Patch the selected module type
    this.step1Form.patchValue({
      moduleTypeId: moduleType.id,
      moduleTypeSearch: this.displayModuleType(moduleType)
    });

    // Enable or disable Statement Account Number based on module type
    if (moduleType.glNumberMatchWithStatementAccount) {
      this.step1Form.get('statementAccountNumber')?.enable();
    } else {
      this.step1Form.get('statementAccountNumber')?.disable();
    }
  }


  // Session storage
  private saveDraftToSession(): void {
    const draft = {
      step1: this.step1Form.value,
      step2: this.step2Form.value,
      timestamp: new Date().toISOString()
    };
    sessionStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
  }

  private loadDraftFromSession(): void {
    if (this.mode === 'edit') return; // Don't load draft in edit mode

    const draftJson = sessionStorage.getItem(this.DRAFT_KEY);
    if (draftJson) {
      try {
        const draft = JSON.parse(draftJson);
        this.step1Form.patchValue(draft.step1);
        this.step2Form.patchValue(draft.step2);
        this.snackBar.open('Draft restored from previous session', 'Close', { duration: 2000 });
      } catch (error) {
        console.error('Failed to load draft:', error);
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
    return this.step1Form.valid
  }

  // Step submission
  submitStep(stepIndex: number): void {
    if (!this.isStepValid(stepIndex)) {
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    try {
      this.saveDraftToSession();
      this.snackBar.open('Step saved!', 'Close', { duration: 2000 });
      this.changeStep(1); // Move to next step
    } catch (error: any) {
      this.handleError('Error saving step', error);
    } finally {
      this.loading = false;
    }
  }

  // Template download
  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.configservice.downloadGLAccountTemplate().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GL_Account_Template_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.templateDownloaded = true;
        this.downloadingTemplate = false;
        this.snackBar.open('Template downloaded successfully', 'Close', { duration: 2000 });
      },
      error: (error) => {
        console.error('Failed to download template:', error);
        this.downloadingTemplate = false;
        this.snackBar.open('Failed to download template', 'Close', { duration: 2000 });
      }
    });
  }

  // File selection
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ];
      if (allowedTypes.includes(file.type)) {
        this.selectedFile = file;
        this.snackBar.open(`File selected: ${file.name}`, 'Close', { duration: 2000 });
      } else {
        this.snackBar.open('Please select a valid Excel file (.xls or .xlsx)', 'Close', { duration: 2000 });
        event.target.value = '';
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.snackBar.open('Please select a file first', 'Close', { duration: 2000 });
      return;
    }

    this.uploadingFile = true;
    const formData = new FormData();
    formData.append('file', this.selectedFile);

    this.configservice.uploadGLAccountsBulk(formData).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        this.uploadingFile = false;
        console.log('Bulk upload response:', res);
        this.snackBar.open(res.message, 'Close', { duration: 5000 });

        this.clearDraft();
        this.router.navigate(['/admin/configurations/gl-maintenance']);
      },
      error: (error: any) => {
        console.error('Bulk upload failed:', error);
        this.uploadingFile = false;

        const errorMessage = error?.error?.message || error?.message || 'Bulk upload failed';
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
  }

  // Form submission for both creation and updation
  onSubmit(): void {
    if (!this.isAllDataComplete()) {
      this.snackBar.open('Please complete all steps', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    const glAccountData: GLAccountData = {
      glName: this.step1Form.value.glName!,
      glNumber: this.step1Form.value.glNumber!,
      statementAccountNumber: this.step1Form.value.statementAccountNumber!,
      currencyId: this.step1Form.value.currencyId!,
      // currencyCode: this.step1Form.value.currencyCode!,
      moduleTypeId: this.step1Form.value.moduleTypeId!,
      tolerance: this.step1Form.value.tolerance!,
      accessFee: this.step1Form.value.accessFee!
    };

    if (this.mode === 'edit' && this.step1Form.get('status')) {
      glAccountData.status = this.step1Form.value.status;
    }

    const apiCall = this.mode === 'edit'
      ? this.configservice.updateGLAccount(this.glAccountId, glAccountData)
      : this.configservice.createGLAccount(glAccountData);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        this.clearDraft();
        const successMessage = this.mode === 'edit'
          ? 'GL Account updated successfully!'
          : 'GL Account added successfully!';
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        this.router.navigate(['/admin/configurations/gl-maintenance']);
        // this.dialogRef.close(true);
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Failed to save GL Account:', error);
        const errorMessage = error.error?.message || error.message || 'Failed to save GL Account';
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  private handleError(message: string, error: any): void {
    this.snackBar.open(message, 'Close', { duration: 5000 });
    console.error(message, error);
  }

  onClose(): void {
    this.router.navigate(['/admin/configurations/gl-maintenance']);
    // this.dialogRef.close();
  }

  clearForm(): void {
    if (confirm('Are you sure you want to clear all fields and the saved draft?')) {
      // this.step1Form.reset();
      this.step1Form.reset({
        tolerance: 0,
        accessFee: 0,
      });
      this.clearDraft();
      this.snackBar.open('Form cleared', 'Close', { duration: 2000 });
    }
  }

  onCancel(): void {
    if (this.step1Form.dirty || this.step2Form.dirty) {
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
          this.router.navigate(["/admin/configurations/gl-maintenance"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/gl-maintenance"]);
    }
  }
}