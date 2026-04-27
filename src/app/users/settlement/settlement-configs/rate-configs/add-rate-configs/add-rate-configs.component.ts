import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject, Observable } from "rxjs";
import { takeUntil, debounceTime, distinctUntilChanged, map, startWith, finalize } from 'rxjs/operators';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";
import { SettlementService } from "../../../services/settlement-service";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { ReconService } from "src/app/admin/configurations/recon-status/recon.service";

export enum ReconType {
  MOBILE = 'MOBILE',
  NOSTROS = 'NOSTROS',
  CARDS = 'CARDS',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'CONTROLLED',
  CLEARING = 'CLEARING'
}

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface ReconModule {
  id: number;
  name: string;
}

export interface RateConfig {
  id?: number;
  percentage: number;
  rateType: string;
  moduleTypeId: number;
  moduleTypeName?: string;
  subsidiaryId: number;
  subsidiaryName?: string;
  status: boolean;
  createdBy?: string;
  createdAt?: any;
  updatedAt?: any;
  verifiedBy?: string;
  reason?: string;
}

@Component({
  selector: 'app-add-rate-configs',
  standalone: false,
  templateUrl: './add-rate-configs.component.html',
  styleUrls: ['./add-rate-configs.component.sass'],
})
export class AddRateConfigsComponent implements OnInit, OnDestroy {

  protected readonly permissionsReference = PermissionsReference;
  rateConfigForm: FormGroup;
  reconTypes: ReconType[] = Object.values(ReconType);
  modules: ReconModule[] = [];
  loadingModules = false;


  rateType = ['COMMISSION', 'EXCESS_DUTY', 'EXCHANGE', 'WITHHOLDING', 'HEAD_OFFICE', 'MARKET_SHARE', 'SETTLEMENT'];
  subsidiaries: LookupItem[] = [];
  filteredSubsidiaries!: Observable<LookupItem[]>;
  loading = false;
  private destroy$ = new Subject<void>();
  mode: 'create' | 'edit' | 'view' = 'create';
  private rateConfigId: number | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private snackBar: MatSnackBar,
    private dialog: MatDialog,
    private settlementService: SettlementService,
    private configservice: ConfigshandlerService,
    private reconService: ReconService,
  ) {
    this.rateConfigForm = this.createRateConfigForm();
  }

  ngOnInit(): void {
    this.setupAutocomplete();
    this.loadSubsidiaries();
    this.loadModules();

    const path = this.route.snapshot.url[0]?.path;
    const idParam = this.route.snapshot.paramMap.get('id');

    if (path === 'edit' && idParam) {
      this.mode = 'edit';
      this.rateConfigId = +idParam;
      this.loadRateConfig();
    } else {
      this.mode = 'create';
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createRateConfigForm(): FormGroup {
    return this.fb.group({
      percentage: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
      rateType: ['', Validators.required],
      moduleTypeId: [null, Validators.required],
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: [""],
      status: [true]
    });
  }



  private loadModules(): void {
    this.loadingModules = true;
    this.reconService.getAllModuleTypes(0, 1000, 'id', 'asc').pipe(
      finalize(() => this.loadingModules = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (modules) => this.modules = modules
    });
  }

  private loadRateConfig(): void {
    this.loading = true;
    this.settlementService.getRateConfigById(this.rateConfigId!).pipe(
      takeUntil(this.destroy$),
      finalize(() => this.loading = false)
    ).subscribe({
      next: (data: RateConfig) => {
        this.rateConfigForm.patchValue(data);
        if (data.subsidiaryName) {
          this.rateConfigForm.get('subsidiarySearch')?.setValue(data.subsidiaryName);
        }
      },
      error: (err) => {
        console.error('Error loading rate config:', err);
        this.snackBar.open('Error loading rate configuration', 'Close', { duration: 3000 });
      }
    });
  }

  setupAutocomplete(): void {
    this.filteredSubsidiaries = this.rateConfigForm.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterSubsidiaries(value || ''))
    );
  }

  private loadSubsidiaries(): void {
    this.loading = true;
    this.configservice.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc').pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response;
        this.subsidiaries = Array.isArray(data) ?
          data.filter((item: any) => item.status === true).map((item: any) => ({
            id: item.subsidiaryId || item.id,
            name: item.subsidiaryName || item.name,
            code: item.subsidiaryCode || item.code
          })) : [];
      },
      error: () => {
        this.snackBar.open('Failed to load subsidiaries', 'Close', { duration: 2000 });
      }
    });
  }

  private _filterSubsidiaries(value: string): LookupItem[] {
    const filterValue = value.toLowerCase();
    return this.subsidiaries.filter(s =>
      s.name.toLowerCase().includes(filterValue) ||
      (s.code && s.code.toLowerCase().includes(filterValue))
    );
  }

  onSubsidiarySelected(event: any): void {
    const subsidiary = event.option.value as LookupItem;
    this.rateConfigForm.patchValue({
      subsidiaryId: subsidiary.id,
      subsidiarySearch: `${subsidiary.name}${subsidiary.code ? ' (' + subsidiary.code + ')' : ''}`
    });
  }

  onSubmit(): void {
    if (this.rateConfigForm.invalid) {
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    const payload = this.rateConfigForm.value;

    const apiCall = this.mode === 'edit'
      ? this.settlementService.updateRateConfig(this.rateConfigId!, payload)
      : this.settlementService.createRateConfig(payload);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.snackBar.open('Rate Config saved successfully!', 'Close', { duration: 2000 });
        this.router.navigate(['/admin/configurations/settlement/rate-configs']);
      },
      error: (err) => {
        this.loading = false;
        console.error('Error saving Rate Config:', err);

        let errorMessage = 'Error saving Rate Configuration';
        if (err.error && typeof err.error === 'string') {
          errorMessage = err.error;
        } else if (err.error && err.error.message) {
          errorMessage = err.error.message;
        } else if (err.message) {
          errorMessage = err.message;
        }

        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  onCancel(): void {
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
        this.router.navigate(["/admin/configurations/settlement/rate-configs"]);
      }
    });
  }
}