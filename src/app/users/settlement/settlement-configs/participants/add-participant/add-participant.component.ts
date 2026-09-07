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
@Component({
  selector: 'app-add-participant',
  standalone: false,
  templateUrl: './add-participant.component.html',
  styleUrl: './add-participant.component.sass',
})
export class AddParticipantComponent implements OnInit, OnDestroy {
  participantForm!: FormGroup;

  loading = false;
  loadingModuleTypes = false;
  loadingCurrencies = false;
  loadingSubsidiaries = false;

  mode: 'create' | 'edit' | 'view' = 'create';
  private participantId: number | null = null;
  private destroy$ = new Subject<void>();

  moduleTypes: ModuleType[] = [];
  currencies: LookupItem[] = [];
  subsidiaries: LookupItem[] = [];

  filteredCurrencies!: Observable<LookupItem[]>;
  filteredSubsidiaries!: Observable<LookupItem[]>;

  private readonly TYPE = 'PARTICIPANT';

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
    this.participantForm = this.createForm();
    this.setupAutocomplete();
    this.loadLookups();

    const url = this.router.url;
    this.mode = url.includes('/view/') ? 'view'
              : url.includes('/edit/') ? 'edit'
              : 'create';

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.participantId = +id;
      this.loadParticipant(this.participantId);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ---------------- FORM ----------------
  private createForm(): FormGroup {
    return this.fb.group({
      name: ['', [Validators.required, Validators.maxLength(100)]],
      participantCode: ['', [Validators.required, Validators.maxLength(50)]],

      currency: ['', Validators.required],
      currencySearch: ['', Validators.required],

      subsidiaryId: [null, Validators.required],
      subsidiarySearch: ['', Validators.required],

      moduleTypeId: [null, Validators.required],

      settlementAccount: ['', Validators.required],
      commissionAccount: [''],
      fxgainAccount: [''],
      sharedAccount: [''],
      applyVat: ['N'],
      applyVatCheck: [false],
    });
  }

  // ---------------- LOOKUPS ----------------
  private loadLookups(): void {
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
    finalize(() => this.loadingCurrencies = false),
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
    this.loadingSubsidiaries = true;
    this.configService.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc').pipe(
      finalize(() => this.loadingSubsidiaries = false),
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

  // ---------------- AUTOCOMPLETE ----------------
  private setupAutocomplete(): void {
    this.filteredCurrencies = this.participantForm.get('currencySearch')!.valueChanges.pipe(
      startWith(''), debounceTime(300), distinctUntilChanged(),
      map(v => this._filter(v || '', this.currencies))
    );
    this.filteredSubsidiaries = this.participantForm.get('subsidiarySearch')!.valueChanges.pipe(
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

  onApplyVatChange(event: any): void {
    const checked = (event.target as HTMLInputElement).checked;
    this.participantForm.patchValue({
      applyVat: checked ? 'Y' : 'N',
      applyVatCheck: checked,
    });
  }

  onCurrencySelected(event: any): void {
    const c = event.option.value as LookupItem;
    this.participantForm.patchValue({
      currency:       c.code || c.name,
      currencySearch: `${c.name}${c.code ? ' (' + c.code + ')' : ''}`,
    });
  }

  onSubsidiarySelected(event: any): void {
    const s = event.option.value as LookupItem;
    this.participantForm.patchValue({
      subsidiaryId:     s.id,
      subsidiarySearch: `${s.name}${s.code ? ' (' + s.code + ')' : ''}`,
    });
  }

  // ---------------- LOAD PARTICIPANT ----------------

  private loadParticipant(id: number): void {
  this.loading = true;
  this.settlementService.getBranchById(id).pipe(
    finalize(() => this.loading = false),
    takeUntil(this.destroy$)
  ).subscribe({
    next: (response: any) => this.populate(response.result ?? response), // ← fix here
    error: () => this.showError('Failed to load branch details'),
  });
}

  private populate(data: any): void {
    const applyVat = data.applyVat === 'Y';

    this.participantForm.patchValue({
      name: data.name,
      participantCode: data.branchCode, // backend still branchCode

      currency: data.currency,
      subsidiaryId: data.subsidiaryId,
      moduleTypeId: data.moduleTypeId,

      settlementAccount: data.settlementAccount || '',
      commissionAccount: data.commissionAccount || '',
      fxgainAccount: data.fxgainAccount || '',
      sharedAccount: data.sharedAccount || '',
      applyVat: data.applyVat || 'N',
      applyVatCheck: applyVat,
    });

    setTimeout(() => {
      const currency = this.currencies.find(c =>
        c.code === data.currency || c.name === data.currency
      );

      if (currency) {
        this.participantForm.patchValue({
          currencySearch: `${currency.name}${currency.code ? ' (' + currency.code + ')' : ''}`
        });
      }

      const subsidiary = this.subsidiaries.find(s => s.id === data.subsidiaryId);

      this.participantForm.patchValue({
        subsidiarySearch: subsidiary
          ? `${subsidiary.name}${subsidiary.code ? ' (' + subsidiary.code + ')' : ''}`
          : ''
      });
    }, 200);
  }

  // ---------------- SUBMIT ----------------
  onSubmit(): void {
    if (this.participantForm.invalid) {
      this.participantForm.markAllAsTouched();
      this.showError('Please complete required fields');
      return;
    }

    this.loading = true;
    const fv = this.participantForm.getRawValue();

    const payload: any = {
      name: fv.name,
      branchCode: fv.participantCode,

      type: this.TYPE,

      currency: fv.currency,
      subsidiaryId: fv.subsidiaryId,
      moduleTypeId: fv.moduleTypeId,

      settlementAccount: fv.settlementAccount,
      commissionAccount: fv.commissionAccount,
      fxgainAccount: fv.fxgainAccount,
      sharedAccount: fv.sharedAccount,
      isSpecialRate: fv.applyVatCheck ? 'Y' : 'N',
    };

    const req$ = this.mode === 'edit'
      ? this.settlementService.updateBranch(this.participantId!, payload)
      : this.settlementService.createBranch(payload);

    req$.pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => {
        this.snackbar.alertSuccess(
          `Participant ${this.mode === 'edit' ? 'updated' : 'created'} successfully`
        );
        this.navigateBack();
      },
      error: err => this.showError(err?.error?.message || 'Save failed'),
    });
  }

  // ---------------- NAVIGATION ----------------
  onCancel(): void {
    if (this.participantForm.dirty) {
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

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.navigateBack();
        }
      });
    } else {
      this.navigateBack();
    }
  }

  private navigateBack(): void {
    this.router.navigate(['/admin/configurations/settlement/participants']);
  }

  // ---------------- UTILS ----------------
  private showError(msg: string): void {
    this.snackbar.alertError(msg);
  }
}
