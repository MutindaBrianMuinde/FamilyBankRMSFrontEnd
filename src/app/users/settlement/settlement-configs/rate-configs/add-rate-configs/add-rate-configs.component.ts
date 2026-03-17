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
  CONTROLLED = 'CONTROLLED'
}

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
  selector: 'app-add-rate-configs',
  standalone: false,  
  templateUrl: './add-rate-configs.component.html',
  styleUrls: ['./add-rate-configs.component.sass'],
})
export class AddRateConfigsComponent implements OnInit, OnDestroy {

    protected readonly permissionsReference = PermissionsReference;
  moduleForm: FormGroup;
  reconTypes: ReconType[] = Object.values(ReconType);
  moduleTypes: ModuleType[] = [];
  loadingModuleTypes = false;


  rateType = ['COMMISSION', 'EXCESS_DUTY', 'EXCHANGE', 'WITHHOLDING', 'HEAD_OFFICE', 'MARKET_SHARE'];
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
    this.moduleForm = this.createModuleForm();
  }

 ngOnInit(): void {
  this.setupAutocomplete();
  this.loadSubsidiaries();
  this.loadModuleTypes();

  const modeParam = this.route.snapshot.paramMap.get('mode');
  const idParam = this.route.snapshot.paramMap.get('id');

  const navigationState = this.router.getCurrentNavigation()?.extras.state ||
                          history.state;
  const rateConfigData = navigationState?.['rateConfig'];

  if (modeParam === 'edit' && idParam) {
    this.mode = 'edit';
    this.rateConfigId = +idParam;

    if (rateConfigData) {
      this.moduleForm.patchValue(rateConfigData);
    } else {
      this.loadRateConfig();
    }

  } else if (modeParam === 'view' && idParam) {
    this.mode = 'view';
    this.rateConfigId = +idParam;

    if (rateConfigData) {
      this.moduleForm.patchValue(rateConfigData);
    } else {
      this.loadRateConfig();
    }
    this.moduleForm.disable();

  } else {
    this.mode = 'create';
  }
}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createModuleForm(): FormGroup {
    return this.fb.group({
      percentage: [0, [Validators.required]],
      rateType: ['', Validators.required],
      moduleTypeId: [null, Validators.required],
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: [""],
      status: [true]
    });
  }



  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.reconService.getAllModuleTypes(0, 1000, 'id', 'asc').pipe(
      finalize(() => this.loadingModuleTypes = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (moduleTypes) => this.moduleTypes = moduleTypes,
      // error: () => this.showAlert('Failed to load module types', 'error')
    });
  }

  private loadRateConfig(): void {
    this.loading = true;
    this.settlementService.getRateConfigById(this.rateConfigId!).pipe(
      takeUntil(this.destroy$),
      finalize(() => this.loading = false)
    ).subscribe({
      next: (data) => this.moduleForm.patchValue(data),
      error: () => {
        this.snackBar.open('Error loading rate config', 'Close', { duration: 3000 });
      }
    });
  }

  setupAutocomplete(): void {
    this.filteredSubsidiaries = this.moduleForm.get('subsidiarySearch')!.valueChanges.pipe(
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
    this.moduleForm.patchValue({
      subsidiaryId: subsidiary.id,
      subsidiarySearch: `${subsidiary.name}${subsidiary.code ? ' (' + subsidiary.code + ')' : ''}`
    });
  }

  onSubmit(): void {
    if (this.moduleForm.invalid) {
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    const payload = this.moduleForm.value;

    const apiCall = this.mode === 'edit'
      ? this.settlementService.updateRateConfig(this.rateConfigId!, payload)
      : this.settlementService.createRateConfig(payload);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.snackBar.open('Rate Config saved successfully!', 'Close', { duration: 2000 });
        this.router.navigate(['/admin/configurations/settlement/rate-configs']);
      },
      error: () => {
        this.snackBar.open('Error saving Rate Config', 'Close', { duration: 3000 });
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
        this.router.navigate(["/admin/configurations/settlement/rates-config"]);
      }
    });
  }
}