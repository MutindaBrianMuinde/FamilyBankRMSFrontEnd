import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subject } from 'rxjs';
import { takeUntil, finalize, debounceTime, distinctUntilChanged, map, startWith } from 'rxjs/operators';
import { SettlementService } from '../../../services/settlement-service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatSelectChange } from '@angular/material/select';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';


interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface ModuleType {
  id: number;
  name: string;
}

export interface AgentAccountOption {
  value: string;    
  label: string;     
  controlName: string; 
}

@Component({
  selector: 'app-add-branches',
  standalone: false,
  templateUrl: './add-branches.component.html',
  styleUrls: ['./add-branches.component.scss'],
})
export class AddBranchesComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference

  branchForm!: FormGroup;
  loading             = false;
  loadingModuleTypes  = false;
  uploadingFile       = false;
  downloadingTemplate = false;
  templateDownloaded  = false;
  showBulkUpload      = false;
  currentUploadStep   = 1;
  selectedFile: File | null = null;

  mode: 'create' | 'edit' | 'view' = 'create';
  private branchId: number | null = null;
  private destroy$ = new Subject<void>();

  // Lookup data
  moduleTypes:  ModuleType[] = [];
  currencies:   LookupItem[] = [];
  subsidiaries: LookupItem[] = [];

  // Autocomplete observables
  filteredCurrencies!:   Observable<LookupItem[]>;
  filteredSubsidiaries!: Observable<LookupItem[]>;

  branchTypes = [
    { value: 'BRANCH', label: 'Branch' },
    { value: 'AGENT',  label: 'Agent'  },
  ];

  agentAccountOptions: AgentAccountOption[] = [
    { value: 'COMMISSION_ACCOUNT', label: 'Commission Account', controlName: 'commissionAccount' },
    { value: 'SETTLEMENT_ACCOUNT', label: 'Settlement Account', controlName: 'settlementAccount' },
    { value: 'FX_GAIN_ACCOUNT',    label: 'FX Gain Account',    controlName: 'fxgainAccount'     },
    { value: 'SHARED_ACCOUNT',     label: 'Shared Account',     controlName: 'sharedAccount'     },
  ];

  // Bound to [formControlName] on the account number input
  selectedAccountControlName: string = '';

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private snackbar: SnackbarService,
    private settlementService: SettlementService,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
  ) {}

  ngOnInit(): void {
    this.branchForm = this.createBranchForm();
    this.setupAutocomplete();
    this.loadLookupData();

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
      this.branchId = +id;
      this.loadBranch(this.branchId);
    }

    if (this.mode === 'view') {
      // this.disableAllForms();
    }
  

    this.branchForm.get('isSpecialRate')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(val => {
        const ctrl = this.branchForm.get('specialRateCode')!;
        if (val === 'Y') {
          ctrl.setValidators([Validators.required]);
        } else {
          ctrl.clearValidators();
          ctrl.reset('');
        }
        ctrl.updateValueAndValidity();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }


  private createBranchForm(): FormGroup {
    return this.fb.group({
      name:             ['', [Validators.required, Validators.maxLength(100)]],
      branchCode:       ['', [Validators.required, Validators.maxLength(50)]],
      legacyCode:       [''],
      terminalId:       [''],
      type:             ['', Validators.required],
      currency:         ['', Validators.required],
      currencySearch:   ['', Validators.required],
      subsidiaryId:     [null, Validators.required],
      subsidiarySearch: ['',   Validators.required],
      moduleTypeIds:     [[], Validators.required],
      moduleTypeId:     [1],
      commissionAccount: [''],
      settlementAccount: [''],
      fxgainAccount:     [''],
      sharedAccount:     [''],
      isSpecialRate:      ['N'], 
      isSpecialRateCheck: [false], 
      specialRateCode:    [''],
      isHeadOffice:       [false],
    });
  }


  private setupAutocomplete(): void {
    this.filteredCurrencies = this.branchForm.get('currencySearch')!.valueChanges.pipe(
      startWith(''), debounceTime(300), distinctUntilChanged(),
      map(v => this._filter(v || '', this.currencies))
    );
    this.filteredSubsidiaries = this.branchForm.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''), debounceTime(300), distinctUntilChanged(),
      map(v => this._filter(v || '', this.subsidiaries))
    );
  }

  private _filter(value: string, list: LookupItem[]): LookupItem[] {
    if (typeof value !== 'string') return list;
    const term = value.toLowerCase();
    return list.filter(i =>
      i.name.toLowerCase().includes(term) ||
      (i.code && i.code.toLowerCase().includes(term))
    );
  }


  private loadLookupData(): void {
    // this.loadModuleTypes();
    this.searchModuleTypes();
    this.loadCurrencies();
    this.loadSubsidiaries();
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.reconService.getAllModuleTypes(0, 1000, 'id', 'desc').pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: data => {
        this.moduleTypes = data
        this.initializeModuleSelection();
      },
      error: ()   => this.showError('Failed to load module types'),
    });
  }

  //Search Modules
  searchModuleTypes(searchTerm?: string) {
    this.loadingModuleTypes = true
    const params = {
      page: 0,
      size: 1000,
      direction: 'desc',
      sortBy: 'id',
      keyword: searchTerm ? searchTerm : ''
    }

    this.configService
      .searchAllModuleTypes(params)
      .pipe(finalize(() => this.loadingModuleTypes = false), takeUntil(this.destroy$))
      .subscribe({

        next: (res: any) => {
          console.log('Modules',res);
          this.filteredModuleTypes = (res?.data || []).filter((item: any) => item.status === true).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));

          console.log('Fetched module types:', this.filteredModuleTypes);
          if (this.branchForm.get('name')?.value !== '') this.initializeModuleSelection()
        },
        error: (err) => {
          this.showError('Failed to load module types');}
      });
    this.patchNewModulesIfAllSelected();
  }

  private loadCurrencies(): void {
    this.configService.getAllCurrencies(0, 100, 'currencyName', 'desc').pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: response => {
        const data = response.result?.data || response;
        this.currencies = Array.isArray(data)
          ? data.map((i: any) => ({ id: i.id, name: i.currencyName, code: i.currencyCode }))
          : [];
      },
      error: () => this.showError('Failed to load currencies'),
    });
  }

  private loadSubsidiaries(): void {
    this.configService.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'desc').pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: response => {
        const data = response.result?.data || response;
        this.subsidiaries = Array.isArray(data)
          ? data.filter((i: any) => i.status === true).map((i: any) => ({
              id:   i.subsidiaryId   || i.id,
              name: i.subsidiaryName || i.name,
              code: i.subsidiaryCode || i.code,
            }))
          : [];
      },
      error: () => this.showError('Failed to load subsidiaries'),
    });
  }


  onCurrencySelected(event: any): void {
    const c = event.option.value as LookupItem;
    this.branchForm.patchValue({
      currency:       c.code || c.name,
      currencySearch: `${c.name}${c.code ? ' (' + c.code + ')' : ''}`,
    });
  }

  onSubsidiarySelected(event: any): void {
    const s = event.option.value as LookupItem;
    this.branchForm.patchValue({
      subsidiaryId:     s.id,
      subsidiarySearch: `${s.name}${s.code ? ' (' + s.code + ')' : ''}`,
    });
  }





  onSpecialRateChange(event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.branchForm.patchValue({
      isSpecialRate:      checked ? 'Y' : 'N',
      isSpecialRateCheck: checked,
    });
  }


private populateForm(data: any): void {
  const isSpecial = data.isSpecialRate === 'Y';

  this.branchForm.patchValue({
    name:               data.name,
    branchCode:         data.branchCode,
    legacyCode:         data.legacyCode        || '',
    terminalId:         data.terminalId,
    type:               data.type,
    currency:           data.currency,
    subsidiaryId:       data.subsidiaryId,
    moduleTypeId:      data.moduleTypeId,
    moduleTypeIds:      data.moduleTypeIds,
    commissionAccount:  data.commissionAccount || '',
    settlementAccount:  data.settlementAccount || '',
    fxgainAccount:      data.fxgainAccount     || '',
    sharedAccount:      data.sharedAccount     || '',
    isSpecialRate:      data.isSpecialRate      || 'N',
    isSpecialRateCheck: isSpecial,
    specialRateCode:    data.specialRateCode   || '',
    isHeadOffice:       data.isHeadOffice      ?? false,
  });
  console.log("BranchForm patched",this.branchForm.value)
  this.initializeModuleSelection()
  // Determine which account type is populated and set the dropdown + active control
  const accountTypeMap: { field: string; value: string; controlName: string }[] = [
    { field: 'commissionAccount', value: 'COMMISSION_ACCOUNT', controlName: 'commissionAccount' },
    { field: 'settlementAccount', value: 'SETTLEMENT_ACCOUNT', controlName: 'settlementAccount' },
    { field: 'fxgainAccount',     value: 'FX_GAIN_ACCOUNT',    controlName: 'fxgainAccount'     },
    { field: 'sharedAccount',     value: 'SHARED_ACCOUNT',     controlName: 'sharedAccount'     },
  ];

  const activeAccount = accountTypeMap.find(a => !!data[a.field]);
  if (activeAccount) {
    this.branchForm.patchValue({ agentAccountType: activeAccount.value });
    this.selectedAccountControlName = activeAccount.controlName;
  }

  // Patch autocomplete display fields
  setTimeout(() => {
    // Currency — match by code
    const currency = this.currencies.find(c => c.code === data.currency || c.name === data.currency);
    if (currency) {
      this.branchForm.patchValue({
        currencySearch: `${currency.name}${currency.code ? ' (' + currency.code + ')' : ''}`,
      });
    }

    // Subsidiary — use subsidiaryName from response directly if lookup not yet ready
    const subsidiary = this.subsidiaries.find(s => s.id === data.subsidiaryId);
    this.branchForm.patchValue({
      subsidiarySearch: subsidiary
        ? `${subsidiary.name}${subsidiary.code ? ' (' + subsidiary.code + ')' : ''}`
        : data.subsidiaryName || '', // ← fallback to response field
    });
  }, 300);
}

branch = {
    "name": "Kiambu",
    "branchCode": "001",
    "terminalId": "",
    "type": "BRANCH",
    "currency": "KES",
    "subsidiaryId": 1,
    "moduleTypeId": 1,
    "moduleTypeIds": [
        1
    ],
    "isSpecialRate": "N",
    "isHeadOffice": false,
    "settlementAccount": "L50220001"
}
private loadBranch(id: number): void {
  console.log("Loading branch with ID:", id);
  this.loading = true;
  // this.settlementService.getBranchById(id).pipe(
  //   finalize(() => this.loading = false)
  //   takeUntil(this.destroy$)
  // ).subscribe({
  //   next: (response: any) => this.populateForm(response.result ?? response), // ← fix here
  //   error: () => this.showError('Failed to load branch details'),
  // });
  this.populateForm(this.branch);
}

//Module Selection
selectedModuleIds: Set<number> = new Set();
isAllSelected = false;
filteredModuleTypes: any[] = []

onModuleSelectionChange(event: MatSelectChange) {
  const values: number[] = event.value;
  this.selectedModuleIds = new Set(values);
  this.branchForm.get('moduleTypeIds')?.setValue(values);
  this.isAllSelected = values.length === this.filteredModuleTypes.length;
}


  initializeModuleSelection() {
    if (this.filteredModuleTypes.length === 0) return
    console.log("Initializing Module Selection")
    console.log("BranchForm",this.branchForm.get('moduleTypeIds')?.value)
    this.branchForm.get('moduleTypeIds')?.value.forEach((selectedModuleId: number) => {
      console.log("Filteredmoduletypes",this.filteredModuleTypes)
      const matchingModule = this.filteredModuleTypes.find(module => module.id === selectedModuleId)
      if (matchingModule) {
        console.log("Matching Module for ID", selectedModuleId, ":", matchingModule)
        this.selectedModuleIds.add(selectedModuleId)
      }
    })
    this.branchForm.get('moduleTypeIds')?.setValue(Array.from(this.selectedModuleIds)); 
  }

  
toggleSelectAll() {
  
  console.log("isAllSelected", this.isAllSelected);
  if (this.isAllSelected) {
    console.log("Deselecting....")
    // Deselect everything
    this.selectedModuleIds.clear();
    this.branchForm.get('moduleTypeIds')?.setValue([]);
    this.isAllSelected = false;
  } else {
    console.log("Selecting...")
    // Select all (ONLY real IDs)
    const allIds = this.filteredModuleTypes.map(m => m.id);
    console.log("allids", allIds);
    this.selectedModuleIds = new Set(allIds);
    console.log("selectedModuleIds", this.selectedModuleIds);
    this.branchForm.get('moduleTypeIds')?.setValue(allIds);
    console.log("branchForm moduleTypeIds", this.branchForm.get('moduleTypeIds')?.value);
    this.isAllSelected = true;
  }
}

  // Call this after backend returns new results while isAllSelected is true
patchNewModulesIfAllSelected() {
  if (!this.isAllSelected) return;

  const allIds = this.filteredModuleTypes.map(m => m.id);
  this.branchForm.get('moduleTypeIds')?.setValue(allIds);
  this.selectedModuleIds = new Set(allIds);
}

  onPanelOpen(isOpen: boolean) {
    if (isOpen && this.isAllSelected) {
      this.patchNewModulesIfAllSelected();
    }
  }

  hasSelectedModules(): boolean {
    return this.selectedModuleIds.size > 0 || this.isAllSelected;
  }

  clearModuleFilter() {
    this.branchForm.get('moduleTypeIds')?.setValue([]);
    this.selectedModuleIds.clear();
    this.isAllSelected = false;
  }


onSubmit(): void {
  if (this.branchForm.invalid) {
    this.branchForm.markAllAsTouched();
    this.showError('Please complete all required fields');
    return;
  }

  this.loading = true;
  const fv = this.branchForm.getRawValue();

  const payload: any = {
    name:          fv.name,
    branchCode:    fv.branchCode,
    legacyCode:    fv.legacyCode  || undefined,
    terminalId:    fv.terminalId,
    type:          fv.type,
    currency:      fv.currency,
    subsidiaryId:  fv.subsidiaryId,
    moduleTypeId:  fv.moduleTypeId,
    moduleTypeIds: fv.moduleTypeIds,
    isSpecialRate: fv.isSpecialRate,
    isHeadOffice:  fv.isHeadOffice ?? false,
  };

  if (fv.isSpecialRate === 'Y') {
    payload.specialRateCode = fv.specialRateCode;
  }

  if (fv.settlementAccount)  payload.settlementAccount  = fv.settlementAccount;
  if (fv.commissionAccount)  payload.commissionAccount  = fv.commissionAccount;
  if (fv.fxgainAccount)      payload.fxgainAccount      = fv.fxgainAccount;
  if (fv.sharedAccount)      payload.sharedAccount      = fv.sharedAccount;

  const apiCall = this.mode === 'edit'
    ? this.settlementService.updateBranch(this.branchId!, payload)
    : this.settlementService.createBranch(payload);

  apiCall.pipe(
    finalize(() => this.loading = false),
    takeUntil(this.destroy$)
  ).subscribe({
    next: () => {
      this.snackbar.alertSuccess(
        `Branch ${this.mode === 'edit' ? 'updated' : 'created'} successfully!`
      );
      this.navigateBack();
    },
    error: (err: any) => this.showError(err?.error?.message || 'Failed to save branch'),
  });
}

  toggleBulkUpload(): void { this.showBulkUpload = !this.showBulkUpload; }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    const allowed = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (file && allowed.includes(file.type)) {
      this.selectedFile = file;
      this.currentUploadStep = 2;
      this.snackbar.alertSuccess(`File selected: ${file.name}`);
    } else {
      this.snackbar.alertError('Please select a valid Excel file (.xls or .xlsx)');
      event.target.value = '';
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) return;
    this.uploadingFile = true;
    const formData = new FormData();
    formData.append('file', this.selectedFile);
    this.settlementService.uploadBranchesBulk(formData).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.uploadingFile     = false;
        this.currentUploadStep = 3;
        this.snackbar.alertSuccess(res?.message || 'Upload successful');
        this.navigateBack();
      },
      error: (err: any) => {
        this.uploadingFile = false;
        this.showError(err?.error?.message || 'Bulk upload failed');
      },
    });
  }

  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.settlementService.downloadBranchTemplate().pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob: Blob) => {
        const url  = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href     = url;
        link.download = `Branch_Template_${Date.now()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.templateDownloaded  = true;
        this.downloadingTemplate = false;
        this.currentUploadStep   = Math.max(this.currentUploadStep, 2);
        this.snackbar.alertSuccess('Template downloaded');
      },
      error: () => {
        this.downloadingTemplate = false;
        this.showError('Failed to download template');
      },
    });
  }


  onCancel(): void {
    if (this.branchForm.dirty) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: '520px',
        maxWidth: '90vw',
        panelClass: 'app-confirm-dialog',
        data: {
          title:        'Unsaved Changes',
          message:      'You have unsaved changes. If you leave now, your changes will be lost.',
          confirmText:  'Leave',
          cancelText:   'Stay',
        },
      });
      ref.afterClosed().subscribe((confirmed: boolean) => {
        if (confirmed) this.navigateBack();
      });
    } else {
      this.navigateBack();
    }
  }

  private navigateBack(): void {
    this.router.navigate(['/admin/configurations/settlement/branches']);
  }


  trackByIndex(index: number): number { return index; }

  private showError(message: string): void {
    this.snackbar.alertError(message);
  }
}