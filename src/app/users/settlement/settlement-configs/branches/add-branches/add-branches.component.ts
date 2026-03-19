import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { Observable, Subject } from 'rxjs';
import {
  takeUntil, finalize, debounceTime,
  distinctUntilChanged, map, startWith
} from 'rxjs/operators';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { SettlementService } from '../../../services/settlement-service';

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface ModuleType {
  id: number;
  name: string;
}

interface RateCode {
  id: number;
  name: string;
}

// Each agent account option maps to its own form control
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
  loading = false;
  loadingModuleTypes = false;
  loadingRateCodes = false;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;
  showBulkUpload = false;
  currentUploadStep = 1;
  selectedFile: File | null = null;

  mode: 'create' | 'edit' | 'view' = 'create';
  private branchId: number | null = null;
  private destroy$ = new Subject<void>();

  // Lookup data
  moduleTypes: ModuleType[] = [];
  rateCodes: RateCode[] = [];
  currencies: LookupItem[] = [];
  subsidiaries: LookupItem[] = [];

  // Autocomplete observables
  filteredCurrencies!: Observable<LookupItem[]>;
  filteredSubsidiaries!: Observable<LookupItem[]>;

  branchTypes = [
    { value: 'BRANCH', label: 'Branch' },
    { value: 'AGENT',  label: 'Agent'  },
  ];

  agentAccountOptions: AgentAccountOption[] = [
    { value: 'COMMISSION_ACCOUNT', label: 'Commission Account', controlName: 'commissionAccount' },
    { value: 'SETTLEMENT_ACCOUNT', label: 'Settlement Account', controlName: 'settlementAccount' },
    { value: 'FX_GAIN_ACCOUNT',    label: 'FX Gain Account',    controlName: 'fxGainAccount'    },
  ];

  // Tracks which account types are currently selected in the multi-select
  selectedAccountTypes: string[] = [];

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private snackBar: MatSnackBar,
    private settlementService: SettlementService,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
  ) {}

  ngOnInit(): void {
    this.branchForm = this.createBranchForm();
    this.setupAutocomplete();
    this.loadLookupData();

    const modeParam = this.route.snapshot.paramMap.get('mode');
    const idParam   = this.route.snapshot.paramMap.get('id');

    const navState   = this.router.getCurrentNavigation()?.extras.state || history.state;
    const branchData = navState?.['branch'];

    if (modeParam === 'edit' && idParam) {
      this.mode     = 'edit';
      this.branchId = +idParam;
      branchData ? this.populateForm(branchData) : this.loadBranch(this.branchId);

    } else if (modeParam === 'view' && idParam) {
      this.mode     = 'view';
      this.branchId = +idParam;
      branchData ? this.populateForm(branchData) : this.loadBranch(this.branchId);
      this.branchForm.disable();

    } else {
      this.mode = 'create';
    }

    this.branchForm.get('specialRate')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(enabled => {
        const ctrl = this.branchForm.get('specialRateValue')!;
        if (enabled) {
          ctrl.setValidators([Validators.required]);
        } else {
          ctrl.clearValidators();
          ctrl.reset();
        }
        ctrl.updateValueAndValidity();
      });

    this.branchForm.get('sharedAccount')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(enabled => {
        const ctrl = this.branchForm.get('sharedAccountNumber')!;
        if (enabled) {
          ctrl.setValidators([Validators.required]);
        } else {
          ctrl.clearValidators();
          ctrl.reset();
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
      // Core
      branchName: ['', [Validators.required, Validators.maxLength(100)]],
      branchCode: ['', [Validators.required, Validators.maxLength(50)]],
      agentCode:  [''],
      type:       ['', Validators.required],

      // Lookup (autocomplete)
      currencyId:       [null, Validators.required],
      currencySearch:   ['',   Validators.required],
      subsidiaryId:     [null, Validators.required],
      subsidiarySearch: ['',   Validators.required],

      // Lookup (mat-select)
      moduleTypeId: [null, Validators.required],
      rateCodeId:   [null, Validators.required],

      commissionAccount: [''],
      settlementAccount: [''],
      fxGainAccount:     [''],
      agentAccountType: [''],

      specialRate:          [false],
      specialRateValue:     [''],    
      sharedAccount:        [false],
      sharedAccountNumber:  [''],   
      status: [true],
    });
  }


  private setupAutocomplete(): void {
    this.filteredCurrencies = this.branchForm.get('currencySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filter(value || '', this.currencies))
    );

    this.filteredSubsidiaries = this.branchForm.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filter(value || '', this.subsidiaries))
    );
  }

  private _filter(value: string, list: LookupItem[]): LookupItem[] {
    if (typeof value !== 'string') return list;
    const term = value.toLowerCase();
    return list.filter(item =>
      item.name.toLowerCase().includes(term) ||
      (item.code && item.code.toLowerCase().includes(term))
    );
  }

  //Lookup Loaders 

  private loadLookupData(): void {
    this.loadModuleTypes();
    this.loadRateCodes();
    this.loadCurrencies();
    this.loadSubsidiaries();
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.reconService.getAllModuleTypes(0, 1000, 'id', 'asc').pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: data => this.moduleTypes = data,
      error: ()   => this.showError('Failed to load module types'),
    });
  }

  private loadRateCodes(): void {
    this.loadingRateCodes = true;
    this.settlementService.getAllRateCodes(0, 1000).pipe(
      finalize(() => this.loadingRateCodes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: res => this.rateCodes = res?.content || res || [],
      error: ()  => this.showError('Failed to load rate codes'),
    });
  }

  private loadCurrencies(): void {
    this.configService.getAllCurrencies(0, 100, 'currencyName', 'asc').pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: response => {
        const data = response.result?.data || response;
        this.currencies = Array.isArray(data)
          ? data.map((item: any) => ({
              id: item.id,
              name: item.currencyName,
              code: item.currencyCode,
            }))
          : [];
      },
      error: () => this.showError('Failed to load currencies'),
    });
  }

  private loadSubsidiaries(): void {
    this.configService.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc').pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: response => {
        const data = response.result?.data || response;
        this.subsidiaries = Array.isArray(data)
          ? data
              .filter((item: any) => item.status === true)
              .map((item: any) => ({
                id:   item.subsidiaryId   || item.id,
                name: item.subsidiaryName || item.name,
                code: item.subsidiaryCode || item.code,
              }))
          : [];
      },
      error: () => this.showError('Failed to load subsidiaries'),
    });
  }

  //Autocomplete Selection Handlers 

  onCurrencySelected(event: any): void {
    const currency = event.option.value as LookupItem;
    this.branchForm.patchValue({
      currencyId:     currency.id,
      currencySearch: `${currency.name}${currency.code ? ' (' + currency.code + ')' : ''}`,
    });
  }

  onSubsidiarySelected(event: any): void {
    const subsidiary = event.option.value as LookupItem;
    this.branchForm.patchValue({
      subsidiaryId:     subsidiary.id,
      subsidiarySearch: `${subsidiary.name}${subsidiary.code ? ' (' + subsidiary.code + ')' : ''}`,
    });
  }



  isAccountSelected(value: string): boolean {
    return this.selectedAccountTypes.includes(value);
  }

selectedAccountControlName: string = '';

onAgentAccountTypeChange(event: any): void {
  const selected = this.agentAccountOptions.find(o => o.value === event.value);
  this.selectedAccountControlName = selected?.controlName || '';
}



  onSingleAccountTypeChange(accountValue: string, event: any): void {
  if (event.value) {
    if (!this.selectedAccountTypes.includes(accountValue)) {
      this.selectedAccountTypes = [...this.selectedAccountTypes, accountValue];
    }
  } else {
    this.selectedAccountTypes = this.selectedAccountTypes.filter(v => v !== accountValue);
    const opt = this.agentAccountOptions.find(o => o.value === accountValue);
    if (opt) this.branchForm.get(opt.controlName)?.reset('');
  }
}

  private populateForm(data: any): void {
    this.branchForm.patchValue({
      branchName:          data.branchName,
      branchCode:          data.branchCode,
      agentCode:           data.agentCode,
      type:                data.type,
      currencyId:          data.currencyId,
      subsidiaryId:        data.subsidiaryId,
      moduleTypeId:        data.moduleTypeId,
      rateCodeId:          data.rateCodeId,
      commissionAccount:   data.commissionAccount   || '',
      settlementAccount:   data.settlementAccount   || '',
      fxGainAccount:       data.fxGainAccount       || '',
      specialRate:         data.specialRate         ?? false,
      specialRateValue:    data.specialRateValue    || '',
      sharedAccount:       data.sharedAccount       ?? false,
      sharedAccountNumber: data.sharedAccountNumber || '',
      status:              data.status              ?? true,
    });

    const preSelected: string[] = [];
    if (data.commissionAccount) preSelected.push('COMMISSION_ACCOUNT');
    if (data.settlementAccount) preSelected.push('SETTLEMENT_ACCOUNT');
    if (data.fxGainAccount)     preSelected.push('FX_GAIN_ACCOUNT');
    this.selectedAccountTypes = preSelected;

    
    setTimeout(() => {
      const currency = this.currencies.find(c => c.id === data.currencyId);
      if (currency) {
        this.branchForm.patchValue({
          currencySearch: `${currency.name}${currency.code ? ' (' + currency.code + ')' : ''}`,
        });
      }

      const subsidiary = this.subsidiaries.find(s => s.id === data.subsidiaryId);
      if (subsidiary) {
        this.branchForm.patchValue({
          subsidiarySearch: `${subsidiary.name}${subsidiary.code ? ' (' + subsidiary.code + ')' : ''}`,
        });
      }
    }, 300);
  }

  private loadBranch(id: number): void {
    this.loading = true;
    this.settlementService.getBranchById(id).pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: data => this.populateForm(data),
      error: ()   => this.showError('Failed to load branch details'),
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
      branchName:   fv.branchName,
      branchCode:   fv.branchCode,
      agentCode:    fv.agentCode,
      type:         fv.type,
      currencyId:   fv.currencyId,
      subsidiaryId: fv.subsidiaryId,
      moduleTypeId: fv.moduleTypeId,
      rateCodeId:   fv.rateCodeId,

      ...(this.isAccountSelected('COMMISSION_ACCOUNT') && { commissionAccount: fv.commissionAccount }),
      ...(this.isAccountSelected('SETTLEMENT_ACCOUNT') && { settlementAccount: fv.settlementAccount }),
      ...(this.isAccountSelected('FX_GAIN_ACCOUNT')    && { fxGainAccount:     fv.fxGainAccount    }),

      // Toggles with their conditional values
      specialRate:   fv.specialRate,
      ...(fv.specialRate  && { specialRateValue:    fv.specialRateValue    }),
      sharedAccount: fv.sharedAccount,
      ...(fv.sharedAccount && { sharedAccountNumber: fv.sharedAccountNumber }),
      status: true,
    };

    const apiCall = this.mode === 'edit'
      ? this.settlementService.updateBranch(this.branchId!, payload)
      : this.settlementService.createBranch(payload);

    apiCall.pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.snackBar.open(
          `Branch ${this.mode === 'edit' ? 'updated' : 'created'} successfully!`,
          'Close', { duration: 3000 }
        );
        this.navigateBack();
      },
      error: (err: any) => this.showError(err?.error?.message || 'Failed to save branch'),
    });
  }


  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    const allowed = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (file && allowed.includes(file.type)) {
      this.selectedFile = file;
      this.currentUploadStep = 2;
      this.snackBar.open(`File selected: ${file.name}`, 'Close', { duration: 2000 });
    } else {
      this.snackBar.open('Please select a valid Excel file (.xls or .xlsx)', 'Close', { duration: 2000 });
      event.target.value = '';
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

    this.settlementService.uploadBranchesBulk(formData).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        this.uploadingFile = false;
        this.currentUploadStep = 3;
        this.snackBar.open(res?.message || 'Upload successful', 'Close', { duration: 5000 });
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
    this.settlementService.downloadBranchTemplate().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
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
        this.snackBar.open('Template downloaded', 'Close', { duration: 2000 });
      },
      error: () => {
        this.downloadingTemplate = false;
        this.showError('Failed to download template');
      },
    });
  }


  onCancel(): void {
    if (this.branchForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: '520px',
        maxWidth: '90vw',
        panelClass: 'app-confirm-dialog',
        data: {
          title: 'Unsaved Changes',
          message: 'You have unsaved changes. If you leave now, your changes will be lost.',
          confirmText: 'Leave',
          cancelText: 'Stay',
        },
      });
      dialogRef.afterClosed().subscribe((confirmed: boolean) => {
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
    this.snackBar.open(message, 'Close', { duration: 4000 });
  }
}