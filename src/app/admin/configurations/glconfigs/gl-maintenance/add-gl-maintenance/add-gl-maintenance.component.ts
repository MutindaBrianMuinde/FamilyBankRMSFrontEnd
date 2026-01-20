import { Component, OnInit, OnDestroy, Inject, HostListener } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, debounceTime, distinctUntilChanged, map, startWith, finalize } from 'rxjs/operators';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatSnackBar } from '@angular/material/snack-bar';



export enum ReconType {
  MOBILE = 'MOBILE',
  NOSTROS = 'NOSTROS',
  CARDS = 'CARDS',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'CONTROLLED'
}




interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface GLAccountData {
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  subsidiaryId: number;
  currencyId: number;
  // currencyCode: string;
  moduleTypeId: number;
  processType: string;
  varianceCheck: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  tolerance: number;
  accessFee: number;
  reconType: ReconType;
  status?: boolean;
}

@Component({
  standalone: false,
  selector: 'app-add-gl-maintenance',
  templateUrl: './add-gl-maintenance.component.html',
  styleUrls: ['./add-gl-maintenance.component.scss']
})
export class AddGlMaintenanceComponent implements OnInit {
  // Form Groups
  step1Form: FormGroup;
  step2Form: FormGroup;

 // Recon Types
  reconTypes: ReconType[] = Object.values(ReconType);
  ReconType = ReconType; // Make enum available in template
  showReconTypeDropdown = false;



  // Loading States
  loading = false;
  currentStep = 1;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;

  // Lookup Data
  subsidiaries: LookupItem[] = [];
  currencies: LookupItem[] = [];
  moduleTypes: LookupItem[] = [];
  
  // Loading states for lookups
  loadingSubsidiaries = false;
  loadingCurrencies = false;
  loadingModuleTypes = false;

  // Filtered Lookup Data (for autocomplete)
  filteredSubsidiaries!: Observable<LookupItem[]>;
  filteredCurrencies!: Observable<LookupItem[]>;
  filteredModuleTypes!: Observable<LookupItem[]>;

  // Process Types
  processTypes = ['SETTLEMENT', 'RECONCILIATION'];

  // File Upload
  selectedFile: File | null = null;
  showBulkUpload = false;

  // Draft Key
  private readonly DRAFT_KEY = 'gl_account_draft';
  private destroy$ = new Subject<void>();
  mode: 'create' | 'edit' = 'create';
  private glAccountId: number | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    private snackBar: MatSnackBar,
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

    // If edit mode, populate form with data
     const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.mode = 'edit';
      this.glAccountId = +idParam;
      this.loadGlAccount(this.glAccountId);
    }
  }

  // ngOnDestroy(): void {
  //   this.destroy$.next();
  //   this.destroy$.complete();

  //  // Remove event listener
  //   // document.removeEventListener('click', this.handleClickOutside.bind(this))
    
  // }

   // Toggle dropdown visibility
  toggleReconTypeDropdown(): void {
    this.showReconTypeDropdown = !this.showReconTypeDropdown;
  }

  // Select recon type
  selectReconType(reconType: ReconType): void {
    this.step1Form.patchValue({
      reconType: reconType
    });
    this.showReconTypeDropdown = false;
    this.step1Form.get('reconType')?.markAsTouched();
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



    // HostListener for click outside dropdown
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    const target = event.target as HTMLElement;
    const dropdownContainer = target.closest('.recon-type-dropdown-container');
    
    if (!dropdownContainer) {
      this.showReconTypeDropdown = false;
    }
  }


  // TrackBy functions for better performance
  trackByIndex(index: number, item: any): number {
    return index;
  }

  trackByAlertId(index: number, alert: any): number {
    return alert.id;
  }


    trackByReconType(index: number, reconType: ReconType): string {
    return reconType;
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
      statementAccountNumber: ['', [Validators.required, Validators.maxLength(50)]],
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: ['', Validators.required],
      currencyId: [null, Validators.required],
      currencySearch: ['', Validators.required],
      reconType: ['', Validators.required]    });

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
      processType: ['', Validators.required],
      varianceCheck: [true],
      autoPosting: [true],
      postingFile: [true],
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

  private populateForm(glAccount: any): void {
    // Step 1 - Basic Information
    this.step1Form.patchValue({
      glName: glAccount.glName,
      glNumber: glAccount.glNumber,
      statementAccountNumber: glAccount.statementAccountNumber,
      subsidiaryId: glAccount.subsidiaryId,
      currencyId: glAccount.currencyId,
      // currencyCode: glAccount.currencyCode,
      reconType: glAccount.reconType // Populate reconType
    });

    // Step 2 - Configuration
    this.step2Form.patchValue({
      moduleTypeId: glAccount.moduleTypeId,
      processType: glAccount.processType,
      varianceCheck: glAccount.varianceCheck,
      autoPosting: glAccount.autoPosting,
      postingFile: glAccount.postingFile,
      tolerance: glAccount.tolerance,
      accessFee: glAccount.accessFee
    });

    // Set search fields after data loads
    setTimeout(() => {
      const subsidiary = this.subsidiaries.find(s => s.id === glAccount.subsidiaryId);
      const currency = this.currencies.find(c => c.id === glAccount.currencyId);
      const moduleType = this.moduleTypes.find(m => m.id === glAccount.moduleTypeId);

      if (subsidiary) {
        this.step1Form.patchValue({
          subsidiarySearch: this.displaySubsidiary(subsidiary)
        });
      }

      if (currency) {
        this.step1Form.patchValue({
          currencySearch: this.displayCurrency(currency)
        });
      }

      if (moduleType) {
        this.step2Form.patchValue({
          moduleTypeSearch: this.displayModuleType(moduleType)
        });
      }
    }, 500);
  }

  private setupAutocomplete(): void {
    this.filteredSubsidiaries = this.step1Form.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterSubsidiaries(value || ''))
    );

    this.filteredCurrencies = this.step1Form.get('currencySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterCurrencies(value || ''))
    );

    this.filteredModuleTypes = this.step2Form.get('moduleTypeSearch')!.valueChanges.pipe(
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
    this.loadSubsidiaries();
    this.loadCurrencies();
    this.loadModuleTypes();
  }

  private loadSubsidiaries(): void {
    this.loadingSubsidiaries = true;
    this.configservice.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc').pipe(
      finalize(() => this.loadingSubsidiaries = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response;
        this.subsidiaries = Array.isArray(data) ? data.map((item: any) => ({
          id: item.subsidiaryId || item.id,
          name: item.subsidiaryName || item.name,
          code: item.subsidiaryCode || item.code
        })) : [];
      },
      error: (error) => {
        console.error('Error loading subsidiaries:', error);
        this.snackBar.open('Failed to load subsidiaries', 'Close', { duration: 2000 });
      }
    });
  }

  private loadCurrencies(): void {
    this.loadingCurrencies = true;
    this.configservice.getAllCurrencies(0, 1000, 'currencyName', 'asc').pipe(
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
    this.configservice.getAllModuleTypes(0, 1000, 'id', 'asc').pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response;
        this.moduleTypes = Array.isArray(data) ? data.map((item: any) => ({
          id: item.id,
          name: item.moduleName || item.name
        })) : [];
      },
      error: (error) => {
        console.error('Error loading module types:', error);
        this.snackBar.open('Failed to load module types', 'Close', { duration: 2000 });
      }
    });
  }

  private _filterSubsidiaries(value: string): LookupItem[] {
    if (typeof value !== 'string') return this.subsidiaries;
    const filterValue = value.toLowerCase();
    return this.subsidiaries.filter(s =>
      s.name.toLowerCase().includes(filterValue) ||
      (s.code && s.code.toLowerCase().includes(filterValue))
    );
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
  displaySubsidiary = (item: LookupItem): string => {
    return item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';
  }

  displayCurrency = (item: LookupItem): string => {
    return item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';
  }

  displayModuleType = (item: LookupItem): string => {
    return item ? item.name : '';
  }

  // Selection handlers
  onSubsidiarySelected(event: any): void {
    const subsidiary = event.option.value as LookupItem;
    this.step1Form.patchValue({
      subsidiaryId: subsidiary.id,
      subsidiarySearch: this.displaySubsidiary(subsidiary)
    });
  }

  onCurrencySelected(event: any): void {
    const currency = event.option.value as LookupItem;
    this.step1Form.patchValue({
      currencyId: currency.id,
      currencySearch: this.displayCurrency(currency),
      currencyCode: currency.code || ''
    });
  }

  onModuleTypeSelected(event: any): void {
    const moduleType = event.option.value as LookupItem;
    this.step2Form.patchValue({
      moduleTypeId: moduleType.id,
      moduleTypeSearch: this.displayModuleType(moduleType)
    });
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
    return this.step1Form.valid && this.step2Form.valid;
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
      subsidiaryId: this.step1Form.value.subsidiaryId!,
      currencyId: this.step1Form.value.currencyId!,
      // currencyCode: this.step1Form.value.currencyCode!,
      moduleTypeId: this.step2Form.value.moduleTypeId!,
      processType: this.step2Form.value.processType!,
      varianceCheck: this.step2Form.value.varianceCheck!,
      autoPosting: this.step2Form.value.autoPosting!,
      postingFile: this.step2Form.value.postingFile!,
      tolerance: this.step2Form.value.tolerance!,
      accessFee: this.step2Form.value.accessFee!,
      reconType: this.step1Form.value.reconType!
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

  onCancel(): void {
    if (this.step1Form.dirty || this.step2Form.dirty) {
      if (confirm('You have unsaved changes. Your draft will be saved. Continue?')) {
        this.saveDraftToSession();
        // this.dialogRef.close();
      }
    } else {
      this.router.navigate(['/admin/configurations/gl-maintenance']);
      // this.dialogRef.close();
    }
  }

  clearForm(): void {
    if (confirm('Are you sure you want to clear all fields and the saved draft?')) {
      this.step1Form.reset();
      this.step2Form.reset({
        varianceCheck: true,
        autoPosting: true,
        postingFile: true,
        tolerance: 0,
        accessFee: 0,
        processType: 'SETTLEMENT'
      });
      this.clearDraft();
      this.snackBar.open('Form cleared', 'Close', { duration: 2000 });
    }
  }
}