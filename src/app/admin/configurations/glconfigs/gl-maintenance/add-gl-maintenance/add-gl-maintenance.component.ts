import { Component, OnInit, OnDestroy, ElementRef, HostListener, ViewChild } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { of, Subject } from "rxjs";
import { takeUntil, debounceTime, distinctUntilChanged, map, startWith, finalize, switchMap } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { ConfigshandlerService } from "../../services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ReconBranch } from "../../../recon-branch-maintenance/recon-branch-service/recon-branch";
import { MatSelectChange } from "@angular/material/select";

interface LookupItem {
  id: number;
  name: string;
  moduleName?: string; // Add this to handle service mismatch
  code?: string;
  isCoreCombinedFiles?: boolean;
  isThirdPartyCombinedFiles?: boolean;
  reconType?: string;
  glNumberMatchWithStatementAccount?: boolean
}

interface GLAccountData {
  glName: string;
  glNumber: string;
  statementAccountNumber: string;
  currencyIds: number[];
  // currencyId: number;
  // currencyCode: string;
  moduleTypeId: number;
  tolerance: number;
  accessFee: number;
  status?: boolean;
  allowFileMiss: boolean;
  flagVarianceAsCharge: boolean;
  branchIds?: number[]
}

@Component({
  standalone: false,
  selector: 'app-add-gl-maintenance',
  templateUrl: './add-gl-maintenance.component.html',
  styleUrls: ['./add-gl-maintenance.component.scss']
})
export class AddGlMaintenanceComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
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
  selectedModuleType: {} | null = null
  branches: any[] = []
  // Loading states for lookups
  loadingCurrencies = false;
  loadingModuleTypes = false;
  loadingBranches: boolean = false
  // ADD THESE
  selectedCurrencies: LookupItem[] = [];
  filteredCurrencyOptions: LookupItem[] = [];
  showCurrencyDropdown = false;
  currencySearchQuery = '';

  // Filtered Lookup Data (for autocomplete)
  filteredCurrencies!: Observable<LookupItem[]>;
  filteredModuleTypes!: Observable<LookupItem[]>;


  // File Upload
  selectedFile: File | null = null;
  showBulkUpload = false;

  // Draft Key
  private readonly DRAFT_KEY = 'gl_account_draft';
  private destroy$ = new Subject<void>();
  private moduleTypes$ = new Subject<LookupItem[]>(); // Subject to trigger autocomplete refresh
  mode: 'create' | 'edit' | 'view' = 'create';
  private glAccountId: number | null = null;

  @ViewChild('currencyWrapper') currencyWrapper!: ElementRef;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private configservice: ConfigshandlerService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private el: ElementRef,
    private reconBranchService: ReconBranch
  ) {
    this.step1Form = this.createStep1Form();
    this.step2Form = this.createStep2Form();
  }

  ngOnInit(): void {
    console.log('✅ ngOnInit called');
    console.log('Component mode:', this.mode);
    console.log('Router URL:', this.router.url);

    this.setupAutocomplete();
    console.log('✅ setupAutocomplete done');
    this.loadLookupData();
    console.log('✅ loadLookupData() called');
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
      statementAccountNumber: [''],
      // currencyId: [null, Validators.required],
      currencyIds: [[], [Validators.required, Validators.minLength(1)]],
      currencySearch: [''],
      moduleTypeId: [null, Validators.required],
      moduleTypeSearch: [''],
      tolerance: [0, [Validators.required, Validators.min(0)]],
      accessFee: [0, [Validators.required, Validators.min(0)]],
      allowFileMiss: [false],
      flagVarianceAsCharge: [false],
      branchIds: [[]]
    });

    form.get('statementAccountNumber')?.disable();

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
        this.snackbar.alertError('Failed to load GL Account');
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
      allowFileMiss: gl.allowFileMiss,
      flagVarianceAsCharge: gl.flagVarianceAsCharge,
      branchIds: gl?.branchIds
    });

    // If module types are already loaded, patch the search field immediately
    if (this.moduleTypes.length > 0) {
      this.toggleStatementField(gl.moduleTypeId);
      this.patchModuleTypeSearch(gl.moduleTypeId);
    } else {
      // If not loaded, loadModuleTypes() (called in ngOnInit) will handle patching
      // because it now checks for existing moduleTypeId value
      console.log('Module types not yet loaded, waiting for loadModuleTypes...');
    }

    // Patch currency search separately
    setTimeout(() => {
      const currency = this.currencies.find(c => c.id === gl.currencyId);
      if (currency) {
        this.step1Form.patchValue({ currencySearch: this.displayCurrency(currency) });
      }
    }, 300);

    const ids: number[] = Array.isArray(gl.currencyIds) ? gl.currencyIds : (gl.currencyId ? [gl.currencyId] : []);
    this.selectedCurrencies = this.currencies.filter(c => ids.includes(c.id));
    this.step1Form.patchValue({ currencyIds: ids });
  }

  private patchModuleTypeSearch(moduleTypeId: number): void {
    const moduleType = this.moduleTypes.find(m => m.id === moduleTypeId);
    this.selectedModuleType = moduleType
    if (moduleType) {
      this.step1Form.patchValue({ moduleTypeSearch: this.displayModuleType(moduleType) });

      if(moduleType.reconType === 'BRANCH') this.loadBranches()
    }
  }

private toggleStatementField(moduleTypeId: number) {
  const moduleType = this.moduleTypes.find(m => m.id === moduleTypeId);

  if (this.shouldEnableStatementField(moduleType)) {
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

    // Combine value changes with moduleTypes$ to ensure refresh when data arrives
    this.filteredModuleTypes = Observable.create((observer: any) => {
      const trigger$ = new Subject<void>();

      const sub1 = this.step1Form.get('moduleTypeSearch')!.valueChanges.subscribe(() => trigger$.next());
      const sub2 = this.moduleTypes$.subscribe(() => trigger$.next());

      const combined = trigger$.pipe(
        startWith(null),
        map(() => {
          const value = this.step1Form.get('moduleTypeSearch')!.value;
          return this._filterModuleTypes(value || '');
        })
      ).subscribe(observer);

      return () => {
        sub1.unsubscribe();
        sub2.unsubscribe();
        combined.unsubscribe();
      };
    });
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
    console.log('🔵 loadLookupData() START');
    this.loadCurrencies();
    this.loadModuleTypes();
    console.log('🔵 loadLookupData() END (both loadCurrencies and loadModuleTypes called)');
  }

  private loadCurrencies(): void {
    console.log('🔵 loadCurrencies called');
    console.log('🔵 configservice.getAllCurrencies exists?', typeof this.configservice.getAllCurrencies);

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
          // code: item.currencyCode,
        })) : [];

        this.filteredCurrencyOptions = [...this.currencies];

        console.log('Mapped currencies:', this.currencies);
      },
      error: (error) => {
        console.error('Error loading currencies:', error);
        this.snackbar.alertError('Failed to load currencies');
      }
    });
  }

  private loadModuleTypes(): void {
    console.log('🔵 loadModuleTypes called');
    console.log('🔵 configservice.getAllModuleTypes exists?', typeof this.configservice.getAllModuleTypes);

    this.loadingModuleTypes = true;
    // Using configservice consistently as requested
    this.configservice.getAllModuleTypes(0, 1000, 'moduleName', 'asc')
      .pipe(
        finalize(() => this.loadingModuleTypes = false),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (moduleTypes: LookupItem[]) => {
          this.moduleTypes = moduleTypes;
          this.moduleTypes$.next(moduleTypes);
          console.log('Loaded module types:', this.moduleTypes);

          const selectedId = this.step1Form.get('moduleTypeId')?.value;
          if (selectedId) {
            this.toggleStatementField(selectedId);
            this.patchModuleTypeSearch(selectedId);
          }
        },
        error: (error) => {
          console.error('Error loading module types:', error);
          this.snackbar.alertError('Failed to load module types');
        }
      });
  }

  loadBranches(searchTerm?: string) {
    let params: any = {
      page: 0,
      size: 1000,
      sort: 'name,asc'
    }

    if (searchTerm !== undefined) params = { ...params, search: searchTerm }
    of(params).pipe(
      switchMap(p => this.reconBranchService.searchReconBranches(p)),
      finalize(() => this.loadingBranches = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response: any) => {
        this.branches = response?.content ?? []
        this.initializeBranchSelection()
      }
    })
  }
  selectedBranchIds: Set<string> = new Set()
  isAllSelected: boolean = false
  initializeBranchSelection() {
    if (!this.branches || !Array.isArray(this.branches) || !this.step1Form?.value?.branchIds) return;
    console.log("Initializing GL Selection")
    this.step1Form.value.branchIds.forEach((branchId: any) => {
      const matchingBranch = this.branches.find(branch => branch.id === branchId)

      if (matchingBranch) {
        this.selectedBranchIds.add(branchId)
      }
    })
    this.step1Form.get('branchIds')?.setValue(Array.from(this.selectedBranchIds));
  }

  onBranchSelectionChange(event: MatSelectChange) {
    const values: string[] = event.value;
    this.selectedBranchIds = new Set(values);
    this.step1Form.get('branchIds')?.setValue(values);
    this.isAllSelected = values.length === this.branches.length;
  }

  toggleSelectAll() {
    console.log("isAllSelected", this.isAllSelected);
    if (this.isAllSelected) {
      console.log("Deselecting....")
      // Deselect everything
      this.selectedBranchIds.clear();
      this.step1Form.get('branchIds')?.setValue([]);
      this.isAllSelected = false;
    } else {
      console.log("Selecting...")
      // Select all (ONLY real IDs)

      const allIds = this.branches.map(branch => branch.id);
      this.selectedBranchIds = new Set(allIds);
      this.step1Form.get('branchIds')?.setValue(allIds);
      this.isAllSelected = true;
    }
  }

  // Call this after backend returns new results while isAllSelected is true
  patchNewBranchesIfAllSelected() {
    if (!this.isAllSelected) return;

    const allIds = this.branches.map(branch => branch.id);
    this.step1Form.get('branchIds')?.setValue(allIds);
    this.selectedBranchIds = new Set(allIds);
  }

  onPanelOpen(isOpen: boolean) {
    if (isOpen && this.isAllSelected) {
      this.patchNewBranchesIfAllSelected();
    }
  }

  hasSelectedBranches(): boolean {
    return this.selectedBranchIds.size > 0 || this.isAllSelected;
  }

  clearBranchFilter() {
    this.step1Form.get('branchIds')?.setValue([]);
    this.selectedBranchIds.clear();
    this.isAllSelected = false;
  }



  private _filterCurrencies(value: string): LookupItem[] {
    if (typeof value !== 'string' || !value) return this.currencies;

    const filterValue = value.toLowerCase();
    const filtered = this.currencies.filter(c =>
      c.name.toLowerCase().includes(filterValue) ||
      (c.code && c.code.toLowerCase().includes(filterValue))
    );

    // If the input exactly matches a selection, and we only have one result, 
    // it's likely the user just clicked/focused a selected field.
    // In this case, show all options.
    if (filtered.length === 1 && this.displayCurrency(filtered[0]).toLowerCase() === filterValue) {
      return this.currencies;
    }

    return filtered;
  }

  private _filterModuleTypes(value: string): LookupItem[] {
    if (typeof value !== 'string' || !value) return this.moduleTypes;

    const filterValue = value.toLowerCase();
    const filtered = this.moduleTypes.filter(m =>
      (m.name && m.name.toLowerCase().includes(filterValue)) ||
      (m.moduleName && m.moduleName.toLowerCase().includes(filterValue))
    );

    // Show all if the exact match is the current value (user focused the field)
    if (filtered.length === 1 && this.displayModuleType(filtered[0]).toLowerCase() === filterValue) {
      return this.moduleTypes;
    }

    return filtered;
  }

  // Display functions for autocomplete


  displayCurrency = (item: LookupItem): string => {
    return item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';
  }

  displayModuleType = (item: LookupItem): string => {
    return item?.name || item?.moduleName || '';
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
  const moduleType = event.option.value as LookupItem & {
    isThirdPartyCombinedFiles?: boolean;
    isCoreCombinedFiles?: boolean;
  };
  this.selectedModuleType = moduleType;

  if (moduleType.reconType === 'BRANCH') this.loadBranches();

  // Patch the selected module type
  this.step1Form.patchValue({
    moduleTypeId: moduleType.id,
    moduleTypeSearch: this.displayModuleType(moduleType)
  });

  // Enable or disable Statement Account Number based on module type
  if (this.shouldEnableStatementField(moduleType)) {
    this.step1Form.get('statementAccountNumber')?.enable();
  } else {
    this.step1Form.get('statementAccountNumber')?.disable();
  }
}


private shouldEnableStatementField(
  moduleType?: { isThirdPartyCombinedFiles?: boolean; isCoreCombinedFiles?: boolean, glNumberMatchWithStatementAccount?: boolean }
): boolean {
  return !!(moduleType?.isThirdPartyCombinedFiles || moduleType?.isCoreCombinedFiles || moduleType?.glNumberMatchWithStatementAccount);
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
        this.snackbar.showNotification('Draft restored from previous session', 'snackbar-success');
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
    const form = this.step1Form;
    return !!(
      form.get('glName')?.valid &&
      form.get('glNumber')?.valid &&
      form.get('moduleTypeId')?.valid &&
      form.get('currencyIds')?.valid &&
      form.get('tolerance')?.valid &&
      form.get('accessFee')?.valid
    );
  }

  // Step submission
  submitStep(stepIndex: number): void {
    if (!this.isStepValid(stepIndex)) {
      this.snackbar.alertError('Please complete all required fields');
      return;
    }

    this.loading = true;
    try {
      this.saveDraftToSession();
      this.snackbar.showNotification('Step saved!', 'snackbar-success');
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
        this.snackbar.showNotification('Template downloaded successfully', 'snackbar-success');
      },
      error: (error) => {
        console.error('Failed to download template:', error);
        this.downloadingTemplate = false;
        this.snackbar.alertError('Failed to download template');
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
        this.snackbar.showNotification(`File selected: ${file.name}`, 'snackbar-success');
      } else {
        this.snackbar.alertError('Please select a valid Excel file (.xls or .xlsx)');
        event.target.value = '';
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.snackbar.alertError('Please select a file first');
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
        this.snackbar.showNotification(res.message, 'snackbar-success');

        this.clearDraft();
        this.router.navigate(['/admin/configurations/gl-maintenance']);
      },
      error: (error: any) => {
        console.error('Bulk upload failed:', error);
        this.uploadingFile = false;

        const errorMessage = error?.error?.message || error?.message || 'Bulk upload failed';
        this.snackbar.alertError(errorMessage);
      }
    });
  }

  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(e: Event): void {
    if (this.currencyWrapper && !this.currencyWrapper.nativeElement.contains(e.target)) {
      this.showCurrencyDropdown = false;
    }
  }

  toggleCurrencyDropdown(): void {
    if (this.mode === 'view') return;
    this.showCurrencyDropdown = !this.showCurrencyDropdown;
  }

  isCurrencySelected(c: LookupItem): boolean {
    return this.selectedCurrencies.some(s => s.id === c.id);
  }

  toggleCurrency(c: LookupItem): void {
    if (this.isCurrencySelected(c)) {
      this.selectedCurrencies = this.selectedCurrencies.filter(s => s.id !== c.id);
    } else {
      this.selectedCurrencies = [...this.selectedCurrencies, c];
    }
    this.step1Form.patchValue({ currencyIds: this.selectedCurrencies.map(s => s.id) });
    this.step1Form.get('currencyIds')?.markAsTouched();
  }

  removeCurrency(c: LookupItem, event: Event): void {
    event.stopPropagation();
    this.selectedCurrencies = this.selectedCurrencies.filter(s => s.id !== c.id);
    this.step1Form.patchValue({ currencyIds: this.selectedCurrencies.map(s => s.id) });
  }

  selectAllCurrencies(): void {
    this.selectedCurrencies = [...this.filteredCurrencyOptions];
    this.step1Form.patchValue({ currencyIds: this.selectedCurrencies.map(s => s.id) });
  }

  clearAllCurrencies(): void {
    this.selectedCurrencies = [];
    this.step1Form.patchValue({ currencyIds: [] });
  }

  filterCurrencyOptions(): void {
    const q = this.currencySearchQuery.toLowerCase();
    this.filteredCurrencyOptions = this.currencies.filter(c =>
      c.name.toLowerCase().includes(q) || (c.code?.toLowerCase().includes(q) ?? false)
    );
  }

  // Form submission for both creation and updation
  onSubmit(): void {
    if (!this.isAllDataComplete()) {
      this.snackbar.alertError('Please complete all steps');
      return;
    }

    this.loading = true;
    const glAccountData: GLAccountData = {
      glName: this.step1Form.value.glName!,
      glNumber: this.step1Form.value.glNumber!,
      statementAccountNumber: this.step1Form.value.statementAccountNumber!,
      currencyIds: this.step1Form.value.currencyIds!,
      // currencyId: this.step1Form.value.currencyId!,
      moduleTypeId: this.step1Form.value.moduleTypeId!,
      tolerance: this.step1Form.value.tolerance!,
      accessFee: this.step1Form.value.accessFee!,
      allowFileMiss: this.step1Form.value.allowFileMiss ?? false,
      flagVarianceAsCharge: this.step1Form.value.flagVarianceAsCharge ?? false,
      branchIds: this.step1Form.value.branchIds,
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
        this.snackbar.showNotification(successMessage, 'snackbar-success');
        this.router.navigate(['/admin/configurations/gl-maintenance']);
        // this.dialogRef.close(true);
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Failed to save GL Account:', error);
        const errorMessage = error.error?.message || error.message || 'Failed to save GL Account';
        this.snackbar.alertError(errorMessage);
      }
    });
  }

  private handleError(message: string, error: any): void {
    this.snackbar.alertError(message);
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
      this.snackbar.showNotification('Form cleared', 'snackbar-success');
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