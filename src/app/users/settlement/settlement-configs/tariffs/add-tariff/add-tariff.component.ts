import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, Subject } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  finalize,
  map,
  startWith,
  takeUntil,
} from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { SettlementService } from '../../../services/settlement-service';

export type TariffType = 'PERCENTAGE' | 'FIXED_AMOUNT';

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface AuditData {
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

@Component({
  selector: 'app-add-tariff',
  standalone: false,
  templateUrl: './add-tariff.component.html',
  styleUrl: './add-tariff.component.sass',
})
export class AddTariffComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;

  tariffForm!: FormGroup;

  // Mode
  mode: 'create' | 'edit' = 'create';
  private tariffId: number | null = null;

  // Loading states
  loading = false;
  loadingRateMaintenances = false;

  // Lookup data
  rateMaintenances: LookupItem[] = [];
  filteredRateMaintenances!: Observable<LookupItem[]>;

  // Audit info (edit mode)
  auditData: AuditData | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private settlementService: SettlementService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.buildForm();
    this.setupAutocomplete();
    this.loadRateMaintenances();
    this.watchTariffType();

    const url = this.router.url;
    const idParam = this.route.snapshot.paramMap.get('id');

    if (url.includes('/edit/') && idParam) {
      this.mode = 'edit';
      this.tariffId = +idParam;
      this.fetchTariff();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ─── Form ────────────────────────────────────────────────────────────────────

  private buildForm(): void {
    this.tariffForm = this.fb.group({
      tariffName: ['', [Validators.required, Validators.maxLength(100)]],
      tariffType: ['', Validators.required],
      minimumAmount: [null, [Validators.required, Validators.min(0)]],
      maximumAmount: [null, [Validators.required, Validators.min(0)]],
      // Percentage-only fields
      agentShare: [null],
      bankShare: [null],
      // Rate maintenance
      rateMaintenanceId: [null, Validators.required],
      rateMaintenanceSearch: ['', Validators.required],
    });
  }

  /** Dynamically add/remove validators based on tariff type */
  private watchTariffType(): void {
    this.tariffForm.get('tariffType')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((type: TariffType) => {
        const agentShare = this.tariffForm.get('agentShare')!;
        const bankShare = this.tariffForm.get('bankShare')!;

        if (type === 'PERCENTAGE') {
          agentShare.setValidators([Validators.required, Validators.min(0), Validators.max(100)]);
          bankShare.setValidators([Validators.required, Validators.min(0), Validators.max(100)]);
        } else {
          agentShare.clearValidators();
          bankShare.clearValidators();
          agentShare.reset(null, { emitEvent: false });
          bankShare.reset(null, { emitEvent: false });
        }

        agentShare.updateValueAndValidity();
        bankShare.updateValueAndValidity();
      });
  }

  get shareSumInvalid(): boolean {
    if (this.tariffForm.get('tariffType')?.value !== 'PERCENTAGE') return false;
    const agent = +(this.tariffForm.get('agentShare')?.value || 0);
    const bank = +(this.tariffForm.get('bankShare')?.value || 0);
    return agent + bank !== 100;
  }

  // ─── Rate Maintenance Autocomplete ──────────────────────────────────────────

  private setupAutocomplete(): void {
    this.filteredRateMaintenances = this.tariffForm
      .get('rateMaintenanceSearch')!
      .valueChanges.pipe(
        startWith(''),
        debounceTime(300),
        distinctUntilChanged(),
        map((value) => this.filterRateMaintenances(value || ''))
      );
  }

  private filterRateMaintenances(value: string): LookupItem[] {
    if (typeof value !== 'string') return this.rateMaintenances;
    const filter = value.toLowerCase();
    return this.rateMaintenances.filter(
      (rm) =>
        rm.name.toLowerCase().includes(filter) ||
        (rm.code && rm.code.toLowerCase().includes(filter))
    );
  }

  displayRateMaintenance = (item: LookupItem): string =>
    item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';

  onRateMaintenanceSelected(event: any): void {
    const rm = event.option.value as LookupItem;
    this.tariffForm.patchValue({
      rateMaintenanceId: rm.id,
      rateMaintenanceSearch: this.displayRateMaintenance(rm),
    });
  }

  // ─── Data Loading ────────────────────────────────────────────────────────────

  private loadRateMaintenances(): void {
    this.loadingRateMaintenances = true;
    this.settlementService
      .getAllRateMaintenances(0, 1000, 'id', 'asc')
      .pipe(
        finalize(() => (this.loadingRateMaintenances = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response: any) => {
          const data = response.result?.data || response.result?.content || response.data || response || [];
          const active = Array.isArray(data)
            ? data.filter((item: any) => item.status === true || item.status === undefined)
            : [];
          this.rateMaintenances = active.map((item: any) => ({
            id: item.rateMaintenanceId || item.id,
            name: item.rateMaintenanceName || item.name,
            code: item.rateMaintenanceCode || item.code,
          }));
        },
        error: () => {
          this.snackBar.open('Failed to load rate maintenances', 'Close', { duration: 2000 });
        },
      });
  }

  private fetchTariff(): void {
    this.loading = true;
    this.settlementService
      .getTariffById(this.tariffId!)
      .pipe(
        finalize(() => (this.loading = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (res: any) => {
          const tariff = res.result || res;
          this.populateForm(tariff);
        },
        error: () => {
          this.snackBar.open('Failed to load tariff', 'Close', { duration: 3000 });
        },
      });
  }

  private populateForm(tariff: any): void {
    this.tariffForm.patchValue({
      tariffName: tariff.tariffName,
      tariffType: tariff.tariffType,
      minimumAmount: tariff.minimumAmount,
      maximumAmount: tariff.maximumAmount,
      agentShare: tariff.agentShare ?? null,
      bankShare: tariff.bankShare ?? null,
      rateMaintenanceId: tariff.rateMaintenanceId,
    });

    // Audit columns
    this.auditData = {
      createdBy: tariff.createdBy,
      createdAt: tariff.createdAt,
      updatedBy: tariff.updatedBy,
      updatedAt: tariff.updatedAt,
    };

    // Set rate maintenance search field
    if (this.rateMaintenances.length > 0) {
      this.setRateMaintenanceDisplay(tariff.rateMaintenanceId);
    } else {
      const interval = setInterval(() => {
        if (this.rateMaintenances.length > 0) {
          clearInterval(interval);
          this.setRateMaintenanceDisplay(tariff.rateMaintenanceId);
        }
      }, 100);
      setTimeout(() => clearInterval(interval), 5000);
    }
  }

  private setRateMaintenanceDisplay(id: number): void {
    const rm = this.rateMaintenances.find((r) => r.id === id);
    if (rm) {
      this.tariffForm.patchValue({
        rateMaintenanceSearch: this.displayRateMaintenance(rm),
      });
    }
  }

  // ─── Submit ──────────────────────────────────────────────────────────────────

  onSubmit(): void {
    this.tariffForm.markAllAsTouched();

    if (this.tariffForm.invalid) {
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    if (this.shareSumInvalid) {
      this.snackBar.open('Agent Share + Bank Share must equal 100%', 'Close', { duration: 3000 });
      return;
    }

    this.loading = true;

    const v = this.tariffForm.value;
    const payload: any = {
      tariffName: v.tariffName,
      tariffType: v.tariffType,
      minimumAmount: v.minimumAmount,
      maximumAmount: v.maximumAmount,
      rateMaintenanceId: v.rateMaintenanceId,
      status: true,
    };

    if (v.tariffType === 'PERCENTAGE') {
      payload.agentShare = v.agentShare;
      payload.bankShare = v.bankShare;
    }

    const apiCall =
      this.mode === 'edit'
        ? this.settlementService.updateTariff(this.tariffId!, payload)
        : this.settlementService.createTariff(payload);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        const msg =
          this.mode === 'edit'
            ? 'Tariff updated successfully!'
            : 'Tariff created successfully!';
        this.snackBar.open(msg, 'Close', { duration: 2000 });
        this.router.navigate([
          'admin/configurations/settlement/settlement-dashboard/tariff-configs',
        ]);
      },
      error: (error: any) => {
        this.loading = false;
        const msg =
          error.error?.message || error.message || 'Failed to save tariff';
        this.snackBar.open(msg, 'Close', { duration: 5000 });
      },
    });
  }

  // ─── Cancel ──────────────────────────────────────────────────────────────────

  onCancel(): void {
    if (this.tariffForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: '520px',
        maxWidth: '90vw',
        panelClass: 'app-confirm-dialog',
        data: {
          title: 'Unsaved Changes',
          message:
            'You have unsaved changes. If you leave now, your changes will be lost.',
          confirmText: 'Leave',
          cancelText: 'Stay',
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
    this.router.navigate([
      '/admin/configurations/settlement/tariff-configs',
    ]);
  }
}
