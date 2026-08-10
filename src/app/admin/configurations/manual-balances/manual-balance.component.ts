import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize, map, merge, Observable, startWith, Subject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from '../glconfigs/services/configshandler.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import {
  BalanceSourceType,
  ManualBalancePayload,
  ManualBalancesService,
} from '../manual-balances.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { ReconBranch } from '../recon-branch-maintenance/recon-branch-service/recon-branch';

interface GlLookupItem {
  id: number;
  name: string;
  code?: string;
  moduleTypeId?: number;
}

interface SessionLookupItem {
  id: number;
  name: string;
}

interface FileTagOption {
  value: string;
  label: string;
  sourceType?: string | null;
}

@Component({
  selector: 'app-manual-balance',
  standalone: false,
  templateUrl: './manual-balance.component.html',
  styleUrl: './manual-balance.component.scss',
})
export class ManualBalanceComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  protected readonly sourceTypes = Object.values(BalanceSourceType);

  form!: FormGroup;
  mode: 'add' | 'edit' = 'add';
  balanceId: number | null = null;
  maxDate = new Date().toISOString().split('T')[0];
  loading = false;
  loadingModuleTypes = false;
  loadingGlAccounts = false;
  loadingSessions = false;
  loadingBalance = false;
  loadingBranches = false;
  loadingCurrencies = false;

  moduleTypes: Array<{ id: number; name: string; reconType?: string }> = [];
  branches: Array<{ id: number; name: string; branchCode?: string }> = [];
  currencies: Array<{ id: number; name: string }> = [];
  glAccounts: GlLookupItem[] = [];
  filteredGlAccounts: GlLookupItem[] = [];
  sessions: SessionLookupItem[] = [];
  fileTagOptions: FileTagOption[] = [];
  filteredFileTagOptions: FileTagOption[] = [];
  loadingFileTags = false;

  filteredGlOptions!: Observable<GlLookupItem[]>;
  private glOptionsRefresh$ = new Subject<void>();

  private destroy$ = new Subject<void>();

  constructor(
    private manualBalancesService: ManualBalancesService,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private router: Router,
    private reconBranchService: ReconBranch,
  ) {}

  ngOnInit(): void {
    this.buildForm();
    this.loadModuleTypes();
    this.loadGlAccounts();
    this.loadCurrencies();
    this.setupGlFilter();
    this.setupSelectionListeners();
    this.setupRoute();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.notificationService.alertError('Please complete the required balance details');
      return;
    }

    const openingBalance = this.parseAmount(this.form.get('openingBalance')?.value);
    const closingBalance = this.parseAmount(this.form.get('closingBalance')?.value);

    if (openingBalance === null && closingBalance === null) {
      this.notificationService.alertError('Provide at least one balance value');
      return;
    }

    const payload: ManualBalancePayload = {
      glMaintenanceId: this.form.get('glMaintenanceId')?.value,
      reconDate: this.form.get('reconDate')?.value,
      sourceType: this.form.get('sourceType')?.value,
      openingBalance,
      closingBalance,
      sessionId: this.form.get('sessionId')?.value || null,
      customSource: this.normalizeText(this.form.get('customSource')?.value),
      fileTag: this.normalizeText(this.form.get('fileTag')?.value),
      branchId: this.form.get('branchId')?.value || null,
      currencyId: this.form.get('currencyId')?.value || null,
    };

    this.loading = true;
    const request$ =
      this.mode === 'edit' && this.balanceId
        ? this.manualBalancesService.updateManualBalance(this.balanceId, payload)
        : this.manualBalancesService.createManualBalance(payload);

    request$
      .pipe(
        finalize(() => {
          this.loading = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response) => {
          this.notificationService.alertSuccess(
            response?.message || (this.mode === 'edit' ? 'Balance updated successfully' : 'Balance saved successfully'),
          );
          this.router.navigate(['/admin/configurations/manual-balances']);
        },
        error: (error) => {
          this.notificationService.alertError(error?.error?.message || 'Failed to save balance');
        },
      });
  }

  close(): void {
    if (this.form.dirty) {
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
          this.router.navigate(["/admin/configurations/manual-balances"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/manual-balances"]);
    }
  }

  showCustomNameField(): boolean {
    return this.form.get('sourceType')?.value === BalanceSourceType.OTHER;
  }

  showBranchSelector(): boolean {
    return this.getSelectedModuleType()?.reconType === 'BRANCH';
  }

  onModuleTypeChange(): void {
    const isBranchModule = this.getSelectedModuleType()?.reconType === 'BRANCH';
    const currentBranchId = this.form.get('branchId')?.value ?? null;
    const currentCurrencyId = this.form.get('currencyId')?.value ?? null;

    this.form.patchValue(
      {
        glMaintenanceSearch: '',
        glMaintenanceId: null,
        sessionId: null,
        fileTag: null,
        branchId: isBranchModule ? currentBranchId : null,
        currencyId: isBranchModule ? currentCurrencyId : null,
      },
      { emitEvent: false },
    );
    this.sessions = [];
    this.fileTagOptions = [];
    this.filteredFileTagOptions = [];
    this.applyGlAccountFilter();

    if (isBranchModule) {
      this.loadBranches();
    } else {
      this.branches = [];
    }
  }

  onGlSelected(event: any): void {
    const gl = event.option.value as GlLookupItem;
    this.form.patchValue(
      {
        glMaintenanceId: gl.id,
        glMaintenanceSearch: gl,
        sessionId: null,
        fileTag: null,
      },
      { emitEvent: false },
    );
    this.fetchSessionsForGl(gl.id);
    this.fetchFileTagsForGl(gl.id);
  }

  displayGl = (item: GlLookupItem | string | null): string => {
    if (typeof item === 'string') {
      return item;
    }
    if (!item) {
      return '';
    }
    return item.code ? `${item.name} (${item.code})` : item.name;
  };

  trackById(_: number, item: { id: number }): number {
    return item.id;
  }

  private buildForm(): void {
    this.form = new FormGroup({
      moduleTypeId: new FormControl<number | null>(null, Validators.required),
      glMaintenanceSearch: new FormControl('', Validators.required),
      glMaintenanceId: new FormControl<number | null>(null, Validators.required),
      reconDate: new FormControl('', Validators.required),
      sourceType: new FormControl(BalanceSourceType.SOURCE, Validators.required),
      fileTag: new FormControl<string | null>(null),
      sessionId: new FormControl<number | null>(null),
      branchId: new FormControl<number | null>(null),
      currencyId: new FormControl<number | null>(null),
      openingBalance: new FormControl<string | null>(''),
      closingBalance: new FormControl<string | null>(''),
      customSource: new FormControl<string | null>(''),
    });
  }

  private setupGlFilter(): void {
    this.filteredGlOptions = merge(
      this.form.get('glMaintenanceSearch')!.valueChanges,
      this.glOptionsRefresh$,
    ).pipe(
      startWith(''),
      map(() => this.filterGlAccounts(this.form.get('glMaintenanceSearch')?.value ?? '')),
    );
  }

  private setupSelectionListeners(): void {
    this.form
      .get('moduleTypeId')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.onModuleTypeChange();
      });

    this.form
      .get('sourceType')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((value) => {
        if (value !== BalanceSourceType.OTHER) {
          this.form.patchValue(
            {
              customSource: '',
            },
            { emitEvent: false },
          );
        }
        this.filterFileTagsBySource(value);
      });

    this.form
      .get('glMaintenanceSearch')
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((value) => {
        if (typeof value === 'string') {
          this.form.patchValue(
            {
              glMaintenanceId: null,
              sessionId: null,
              fileTag: null,
            },
            { emitEvent: false },
          );
          this.fileTagOptions = [];
          this.filteredFileTagOptions = [];
        }
      });
  }

  private loadModuleTypes(searchTerm?: string): void {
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
        next: (response: any) => {
          this.moduleTypes = (response?.data || [])
            .filter((module: any) => module.status !== false && module.processType === 'RECONCILIATION')
            .map((module: any) => ({
              id: module.id,
              name: module.moduleName || module.name,
              reconType: module.reconType || module.recon_type,
            }));

          const selectedModuleTypeId = this.form.get('moduleTypeId')?.value;
          if (selectedModuleTypeId) {
            this.initializeBranchSelectionForCurrentModuleType();
          }
        },
        error: () => {
          this.notificationService.alertError('Failed to load module types');
        },
      });
  }

  private setupRoute(): void {
    this.route.paramMap.pipe(takeUntil(this.destroy$)).subscribe((params) => {
      const id = params.get('id');
      this.mode = id ? 'edit' : 'add';
      this.balanceId = id ? Number(id) : null;

      if (!this.balanceId) {
        return;
      }

      this.loadBalanceById(this.balanceId);
    });
  }

  private loadBalanceById(id: number): void {
    this.loadingBalance = true;
    this.manualBalancesService
      .getManualBalanceById(id)
      .pipe(
        finalize(() => {
          this.loadingBalance = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (balance) => {
          this.form.patchValue({
            moduleTypeId: balance.moduleTypeId,
            reconDate: balance.reconDate,
            sourceType: balance.sourceType,
            fileTag: (balance as any).fileTag ?? null,
            sessionId: balance.sessionId ?? null,
            branchId: (balance as any).branchId ?? null,
            currencyId: (balance as any).currencyId ?? null,
            openingBalance: balance.openingBalance ?? '',
            closingBalance: balance.closingBalance ?? '',
            customSource: balance.customSource ?? '',
          });

          const gl = this.glAccounts.find((item) => item.id === balance.glMaintenanceId);
          if (gl) {
            this.form.patchValue({
              glMaintenanceSearch: gl,
              glMaintenanceId: gl.id,
            });
          }

          if (balance.glMaintenanceId) {
            this.fetchSessionsForGl(balance.glMaintenanceId);
            this.fetchFileTagsForGl(balance.glMaintenanceId, (balance as any).fileTag ?? null);
          }
        },
        error: (error) => {
          this.notificationService.alertError(error?.error?.message || 'Failed to load balance');
          this.router.navigate(['/admin/configurations/manual-balances']);
        },
      });
  }

  private loadGlAccounts(): void {
    this.loadingGlAccounts = true;
    this.configService
      .getAllGLAccounts()
      .pipe(
        finalize(() => {
          this.loadingGlAccounts = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response?.result?.data || response || [];
          this.glAccounts = (Array.isArray(data) ? data : []).filter((gl: any) => gl.status !== false).map((gl: any) => ({
            id: gl.id,
            name: gl.glName,
            code: gl.glNumber,
            moduleTypeId: gl.moduleTypeId,
          }));
          this.applyGlAccountFilter();
        },
        error: () => {
          this.notificationService.alertError('Failed to load GL accounts');
        },
      });
  }

  checkGlAccountsOnClick() {
    if (this.filteredGlAccounts.length === 0) {
      this.notificationService.alertError('No GL accounts found for this module type');
    }
  }

  private initializeBranchSelectionForCurrentModuleType(): void {
    if (!this.showBranchSelector()) {
      this.branches = [];
      return;
    }

    this.loadBranches();
  }

  private loadBranches(searchTerm?: string): void {
    this.loadingBranches = true;
    const params: any = {
      page: 0,
      size: 1000,
      sort: 'name,desc',
    };

    if (searchTerm !== undefined) {
      params.search = searchTerm;
    }

    this.reconBranchService
      .searchReconBranches(params)
      .pipe(
        finalize(() => {
          this.loadingBranches = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const content = response?.content ?? response?.result?.content ?? response?.result?.data ?? [];
          this.branches = Array.isArray(content)
            ? content.map((branch: any) => ({
                id: branch.id,
                name: branch.name || branch.branchName || branch.branchCode,
                branchCode: branch.branchCode || branch.floatCode,
              }))
            : [];
        },
        error: () => {
          this.branches = [];
          this.notificationService.alertError('Failed to load branches');
        },
      });
  }

  private loadCurrencies(): void {
    this.loadingCurrencies = true;
    this.configService
      .getAllCurrencies(0, 1000, 'currencyName', 'asc')
      .pipe(
        finalize(() => {
          this.loadingCurrencies = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response?.result?.data ?? response?.data ?? [];
          this.currencies = (Array.isArray(data) ? data : [])
            .filter((currency: any) => currency.status !== false)
            .map((currency: any) => ({
              id: currency.id,
              name: currency.currencyName,
            }));
        },
        error: () => {
          this.currencies = [];
          this.notificationService.alertError('Failed to load currencies');
        },
      });
  }

  private getSelectedModuleType(): { id: number; name: string; reconType?: string } | null {
    const moduleTypeId = this.form.get('moduleTypeId')?.value;
    return this.moduleTypes.find((moduleType) => moduleType.id === moduleTypeId) ?? null;
  }

  private fetchSessionsForGl(glMaintenanceId: number): void {
    this.loadingSessions = true;
    this.configService
      .getSessionsPergl(glMaintenanceId)
      .pipe(
        finalize(() => {
          this.loadingSessions = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response?.result || response;
          this.sessions = (Array.isArray(data) ? data : []).map((session: any) => ({
            id: session.id,
            name: session.sessionName || session.name || `Session ${session.id}`,
          }));
        },
      });
  }

  private fetchFileTagsForGl(glMaintenanceId: number, selectedFileTag?: string | null): void {
    this.loadingFileTags = true;
    this.configService
      .getFileConfigurationByGlId(glMaintenanceId)
      .pipe(
        finalize(() => {
          this.loadingFileTags = false;
        }),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const raw = response?.result?.data ?? response?.result ?? response ?? [];
          const configs = Array.isArray(raw) ? raw : raw ? [raw] : [];
          const options = configs
            .map((cfg: any) => {
              const fileName = cfg.fileName ?? cfg.file_name ?? null;
              if (!fileName) return null;
              return {
                value: String(fileName),
                label: String(fileName),
                sourceType: String(cfg.sourceType ?? cfg.source_type ?? '').toUpperCase() || null,
              } as FileTagOption;
            })
            .filter((item: FileTagOption | null): item is FileTagOption => !!item);

          const deduped = Array.from(new Map(options.map((opt) => [opt.value, opt])).values());
          this.fileTagOptions = deduped;
          this.filterFileTagsBySource(this.form.get('sourceType')?.value);

          const selected = selectedFileTag ? String(selectedFileTag) : null;
          if (selected && this.filteredFileTagOptions.some((opt) => opt.value === selected)) {
            this.form.patchValue({ fileTag: selected }, { emitEvent: false });
          }
        },
        error: () => {
          this.fileTagOptions = [];
          this.filteredFileTagOptions = [];
        },
      });
  }

  private filterFileTagsBySource(sourceType: string | null | undefined): void {
    const normalized = String(sourceType ?? '').toUpperCase();
    if (!normalized || normalized === BalanceSourceType.OTHER) {
      this.filteredFileTagOptions = [];
      this.form.patchValue({ fileTag: null }, { emitEvent: false });
      return;
    }

    this.filteredFileTagOptions = this.fileTagOptions.filter((opt) => {
      const optSource = String(opt.sourceType ?? '').toUpperCase();
      return !optSource || optSource === normalized;
    });

    const selected = this.form.get('fileTag')?.value;
    if (selected && !this.filteredFileTagOptions.some((opt) => opt.value === selected)) {
      this.form.patchValue({ fileTag: null }, { emitEvent: false });
    }
  }

  private applyGlAccountFilter(): void {
    const currentValue = this.form.get('glMaintenanceSearch')?.value;
    this.filterGlAccounts(currentValue ?? '');
    this.glOptionsRefresh$.next();
  }

  private filterGlAccounts(value: string | GlLookupItem): GlLookupItem[] {
    const moduleTypeId = this.form.get('moduleTypeId')?.value;
    const filteredByModule = this.glAccounts.filter(
      (gl) => !moduleTypeId || gl.moduleTypeId === moduleTypeId,
    );

    const filterValue =
      typeof value === 'string'
        ? value.toLowerCase()
        : `${value?.name || ''} ${value?.code || ''}`.toLowerCase();

    this.filteredGlAccounts = filteredByModule.filter((gl) =>
      `${gl.name} ${gl.code || ''}`.toLowerCase().includes(filterValue),
    );

    return this.filteredGlAccounts;
  }

  private parseAmount(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    const parsed = Number(String(value).replace(/,/g, '').trim());
    return Number.isNaN(parsed) ? null : parsed;
  }

  private normalizeText(value: unknown): string | null {
    const normalized = String(value ?? '').trim();
    return normalized ? normalized : null;
  }
}
