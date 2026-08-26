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
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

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
  styleUrls: ['./add-branches.component.sass'],
})
export class AddBranchesComponent implements OnInit, OnDestroy {

  branchForm!: FormGroup;
  loading             = false;
  loadingModuleTypes  = false;
  loadingCurrencies   = false;
  loadingSubsidiaries = false;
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
    private snackbar: NotificationToastService,
    private settlementService: SettlementService,
    private configService: ConfigshandlerService,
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
      moduleTypeId:     [null, Validators.required],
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
    this.loadModuleTypes();
    this.loadCurrencies();
    this.loadSubsidiaries();
  }

  loadModuleTypes(searchTerm?: string): void {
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
            name: m.moduleName,
          }));

          this.loading = false;
        },
        error: () => this.showError("Failed to load module types"),
      });
  }

  private loadCurrencies(): void {
    this.loadingCurrencies = true;
    this.configService.getAllCurrencies(0, 100, 'currencyName', 'asc').pipe(
      takeUntil(this.destroy$), finalize(() => this.loadingCurrencies = false)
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
    this.loadingSubsidiaries = true;
    this.configService.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc').pipe(
      takeUntil(this.destroy$), finalize(() => this.loadingSubsidiaries = false)  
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
    moduleTypeId:       data.moduleTypeId,
    commissionAccount:  data.commissionAccount || '',
    settlementAccount:  data.settlementAccount || '',
    fxgainAccount:      data.fxgainAccount     || '',
    sharedAccount:      data.sharedAccount     || '',
    isSpecialRate:      data.isSpecialRate      || 'N',
    isSpecialRateCheck: isSpecial,
    specialRateCode:    data.specialRateCode   || '',
    isHeadOffice:       data.isHeadOffice      ?? false,
  });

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
private loadBranch(id: number): void {
  this.loading = true;
  this.settlementService.getBranchById(id).pipe(
    finalize(() => this.loading = false),
    takeUntil(this.destroy$)
  ).subscribe({
    next: (response: any) => this.populateForm(response.result ?? response), // ← fix here
    error: () => this.showError('Failed to load branch details'),
  });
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