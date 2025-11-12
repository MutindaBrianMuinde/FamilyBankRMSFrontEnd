import { Component, OnInit, OnDestroy } from "@angular/core";
// import { FormBuilder, UntypedFormGroup } from "@angular/forms";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";

import { Router } from "@angular/router";
import { takeUntil } from "rxjs";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { BaseComponent } from "src/app/shared/components/base/base.component";
import { FormsModule } from '@angular/forms'; // Import FormsModule

// import { Privilege } from "../../data/types/privilege";
import { NestedTreeControl } from "@angular/cdk/tree";
import { MatTreeNestedDataSource } from "@angular/material/tree";
import { SelectionModel } from "@angular/cdk/collections";
// import { UserError } from "../../../../shared/data/error";
import { UserError } from "../../../../../shared/data/error";
import { MatFormField, MatLabel } from "@angular/material/form-field";
import { ComponentsModule } from "src/app/shared/components/components.module";


import { MatDialogRef } from '@angular/material/dialog';
import { MatStepper } from '@angular/material/stepper';
import { Observable } from 'rxjs';
import { debounceTime, distinctUntilChanged, map, startWith } from 'rxjs/operators';
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

@Component({
  selector: 'app-add-gl-maintenance',
  standalone : false,
  templateUrl: './add-gl-maintenance.component.html',
  styleUrl: './add-gl-maintenance.component.scss'
})
export class AddGlMaintenanceComponent implements OnInit, OnDestroy {
  // Form Groups
  step1Form: FormGroup;
  step2Form: FormGroup;
  
  // Loading States
  loading: boolean = false;
  uploadingFile: boolean = false;
  downloadingTemplate: boolean = false;
  templateDownloaded: boolean = false;
  
  // Lookup Data
  subsidiaries: LookupItem[] = [];
  currencies: LookupItem[] = [];
  moduleTypes: LookupItem[] = [];
  
  // Filtered Lookup Data (for autocomplete)
  filteredSubsidiaries: Observable<LookupItem[]>;
  filteredCurrencies: Observable<LookupItem[]>;
  filteredModuleTypes: Observable<LookupItem[]>;
  
  // Process Types
  processTypes = ['SETTLEMENT', 'RECONCILIATION'];
  
  // File Upload
  selectedFile: File | null = null;
  showBulkUpload: boolean = false;
  
   // Draft Key
  private readonly DRAFT_KEY = 'gl_account_draft';

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddGlMaintenanceComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService
  ) {
    this.initializeForms();
  }

  ngOnInit(): void {
    this.loadLookupData();
    this.loadDraftFromSession();
    this.setupAutocomplete();
  }

  ngOnDestroy(): void {
    // Only clear draft if form wasn't submitted successfully
    if (!this.loading) {
      // Keep draft in case user accidentally closed
    }
  }

  private initializeForms(): void {
    // Step 1: Basic Information
    this.step1Form = this.fb.group({
      glName: ['', [Validators.required, Validators.maxLength(100)]],
      glNumber: ['', [Validators.required, Validators.maxLength(50)]],
      statementAccountNumber: ['', [Validators.required, Validators.maxLength(50)]],
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: ['', Validators.required], // For autocomplete display
      currencyId: [null, Validators.required],
      currencySearch: ['', Validators.required], // For autocomplete display
      currencyCode: ['', [Validators.required, Validators.maxLength(10)]]
    });

    // Step 2: Configuration Settings
    this.step2Form = this.fb.group({
      moduleTypeId: [null, Validators.required],
      moduleTypeSearch: ['', Validators.required], // For autocomplete display
      processType: ['SETTLEMENT', Validators.required],
      varianceCheck: [true],
      autoPosting: [true],
      postingFile: [true],
      tolerance: [0, [Validators.required, Validators.min(0)]],
      accessFee: [0, [Validators.required, Validators.min(0)]]
    });

    // Auto-save to session storage on value changes
    this.step1Form.valueChanges.pipe(
      debounceTime(1000)
    ).subscribe(() => this.saveDraftToSession());

    this.step2Form.valueChanges.pipe(
      debounceTime(1000)
    ).subscribe(() => this.saveDraftToSession());
  }

  private loadLookupData(): void {
    // Load Subsidiaries using your existing paginated method
    this.configservice.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc').subscribe({
      next: (response) => {
        // Handle paginated response
        const data = response.content || response; // Adjust based on your API response structure
        
        this.subsidiaries = data.map((item: any) => ({
          id: item.id,
          name: item.subsidiaryName || item.name,
          code: item.subsidiaryCode || item.code
        }));
      },
      error: (err) => {
        this.notificationService.alertError('Failed to load subsidiaries');
        console.error('Error loading subsidiaries:', err);
      }
    });

    // Load Currencies - adjust similarly based on your service method
    this.configservice.getAllCurrencies(0, 1000, 'currencyName', 'asc').subscribe({
      next: (response) => {
        const data = response.content || response;
        
        this.currencies = data.map((item: any) => ({
          id: item.id,
          name: item.currencyName || item.name,
          code: item.currencyCode || item.code
        }));
      },
      error: (err) => {
        this.notificationService.alertError('Failed to load currencies');
        console.error('Error loading currencies:', err);
      }
    });

    // Load Module Types - adjust similarly based on your service method
    this.configservice.getAllModuleTypes(0, 1000, 'moduleTypeName', 'asc').subscribe({
      next: (response) => {
        const data = response.content || response;
        
        this.moduleTypes = data.map((item: any) => ({
          id: item.id,
          name: item.moduleTypeName || item.name
        }));
      },
      error: (err) => {
        this.notificationService.alertError('Failed to load module types');
        console.error('Error loading module types:', err);
      }
    });
  }

  private setupAutocomplete(): void {
    // Subsidiary Autocomplete
    this.filteredSubsidiaries = this.step1Form.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterSubsidiaries(value || ''))
    );

    // Currency Autocomplete
    this.filteredCurrencies = this.step1Form.get('currencySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterCurrencies(value || ''))
    );

    // Module Type Autocomplete
    this.filteredModuleTypes = this.step2Form.get('moduleTypeSearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterModuleTypes(value || ''))
    );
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
    return this.moduleTypes.filter(m => 
      m.name.toLowerCase().includes(filterValue)
    );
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

  // Selection Handlers
  onSubsidiarySelected(event: any): void {
    const subsidiary = event.option.value as LookupItem;
    this.step1Form.patchValue({
      subsidiaryId: subsidiary.id,
      subsidiarySearch: this.displaySubsidiary(subsidiary)
    });
    this.saveDraftToSession();
  }

  onCurrencySelected(event: any): void {
    const currency = event.option.value as LookupItem;
    this.step1Form.patchValue({
      currencyId: currency.id,
      currencySearch: this.displayCurrency(currency),
      currencyCode: currency.code || ''
    });
    this.saveDraftToSession();
  }

  onModuleTypeSelected(event: any): void {
    const moduleType = event.option.value as LookupItem;
    this.step2Form.patchValue({
      moduleTypeId: moduleType.id,
      moduleTypeSearch: this.displayModuleType(moduleType)
    });
    this.saveDraftToSession();
  }

  // Session Storage Methods
  private saveDraftToSession(): void {
    const draft = {
      step1: this.step1Form.value,
      step2: this.step2Form.value,
      timestamp: new Date().toISOString()
    };
    sessionStorage.setItem(this.DRAFT_KEY, JSON.stringify(draft));
  }

  private loadDraftFromSession(): void {
    const draftJson = sessionStorage.getItem(this.DRAFT_KEY);
    if (draftJson) {
      try {
        const draft = JSON.parse(draftJson);
        this.step1Form.patchValue(draft.step1);
        this.step2Form.patchValue(draft.step2);
        this.notificationService.alertInfo('Draft restored from previous session');
      } catch (error) {
        console.error('Failed to load draft:', error);
      }
    }
  }

  private clearDraft(): void {
    sessionStorage.removeItem(this.DRAFT_KEY);
  }

  // Stepper Navigation
  goToStep(stepper: MatStepper, stepIndex: number): void {
    if (stepIndex === 1) {
      this.saveDraftToSession();
    }
    stepper.selectedIndex = stepIndex;
  }

  // Template Download
  downloadTemplate(): void {
    this.downloadingTemplate = true;
    
    this.configservice.downloadGLAccountTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `GL_Account_Template_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        
        this.templateDownloaded = true;
        this.downloadingTemplate = false;
        this.notificationService.alertSuccess('Template downloaded successfully');
      },
      error: (err) => {
        this.downloadingTemplate = false;
        const errorMsg = err.error?.message || err.message || 'Failed to download template';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  // File Upload
  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ];
      
      if (allowedTypes.includes(file.type)) {
        this.selectedFile = file;
        this.notificationService.alertInfo(`File selected: ${file.name}`);
      } else {
        this.notificationService.alertError('Please select a valid Excel file (.xls or .xlsx)');
        event.target.value = '';
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.notificationService.alertError('Please select a file first');
      return;
    }

    this.uploadingFile = true;
    const formData = new FormData();
    formData.append('file', this.selectedFile);

    this.configservice.uploadGLAccountsBulk(formData).subscribe({
      next: (res) => {
        this.uploadingFile = false;
        this.notificationService.alertSuccess('Bulk upload successful!');
        this.clearDraft();
        this.dialogRef.close(true);
        this.router.navigate(['/admin/configurations/gl-accounts']);
      },
      error: (err) => {
        this.uploadingFile = false;
        const errorMsg = err.error?.message || err.message || 'Bulk upload failed';
        this.notificationService.alertError(errorMsg);
      }
    });
  }

  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
  }

  // Form Submission
  onSubmit(): void {
    // Mark all as touched to show validation errors
    this.step1Form.markAllAsTouched();
    this.step2Form.markAllAsTouched();

    // Validate both forms
    if (this.step1Form.invalid || this.step2Form.invalid) {
      this.notificationService.alertError('Please fill all required fields correctly');
      return;
    }

    this.loading = true;

    // Prepare request body (only IDs and relevant fields, not search fields)
    const glAccountData = {
      glName: this.step1Form.value.glName,
      glNumber: this.step1Form.value.glNumber,
      statementAccountNumber: this.step1Form.value.statementAccountNumber,
      subsidiaryId: this.step1Form.value.subsidiaryId,
      currencyId: this.step1Form.value.currencyId,
      currencyCode: this.step1Form.value.currencyCode,
      moduleTypeId: this.step2Form.value.moduleTypeId,
      processType: this.step2Form.value.processType,
      varianceCheck: this.step2Form.value.varianceCheck,
      autoPosting: this.step2Form.value.autoPosting,
      postingFile: this.step2Form.value.postingFile,
      tolerance: this.step2Form.value.tolerance,
      accessFee: this.step2Form.value.accessFee
    };

    this.configservice.createGLAccount(glAccountData).subscribe({
      next: (res) => {
        this.loading = false;
        this.clearDraft();
        this.notificationService.alertSuccess('GL Account added successfully!');
        this.dialogRef.close(true);
        this.router.navigate(['/admin/configurations/gl-accounts']);
      },
      error: (err) => {
        this.loading = false;
        const errorMessage = err.error?.message || err.message || 'Failed to add GL Account';
        this.notificationService.alertError(errorMessage);
      }
    });
  }

  onClose(): void {
    this.dialogRef.close();
  }

  onCancel(): void {
    if (this.step1Form.dirty || this.step2Form.dirty) {
      if (confirm('You have unsaved changes. Your draft will be saved. Continue?')) {
        this.saveDraftToSession();
        this.dialogRef.close();
      }
    } else {
      this.dialogRef.close();
    }
  }

  clearForm(): void {
    if (confirm('Are you sure you want to clear all fields and the saved draft?')) {
      this.step1Form.reset({
        varianceCheck: true,
        autoPosting: true,
        postingFile: true,
        tolerance: 0,
        accessFee: 0,
        processType: 'SETTLEMENT'
      });
      this.step2Form.reset({
        varianceCheck: true,
        autoPosting: true,
        postingFile: true,
        tolerance: 0,
        accessFee: 0,
        processType: 'SETTLEMENT'
      });
      this.clearDraft();
      this.notificationService.alertInfo('Form cleared');
    }
  }
}