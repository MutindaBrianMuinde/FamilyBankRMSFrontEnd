import { Component, OnInit, OnDestroy } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { Subject, Observable, forkJoin } from 'rxjs';
import { map, startWith, takeUntil, debounceTime, distinctUntilChanged, finalize } from 'rxjs/operators';
import { SettlementService } from '../../../services/settlement-service';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

@Component({
  selector: 'app-add-tariff',
  standalone: false,
  templateUrl: './add-tariff.component.html',
  styleUrl: './add-tariff.component.sass',
})
export class AddTariffComponent implements OnInit, OnDestroy {

  tariffForm!: FormGroup;
  loading = false;
  mode: 'create' | 'edit' = 'create';
  tariffId!: number;

  subsidiaries: LookupItem[] = [];
  filteredSubsidiaries!: Observable<LookupItem[]>;
  loadingSubsidiaries = false;

  moduleTypes: LookupItem[] = [];
  filteredModuleTypes!: Observable<LookupItem[]>;
  loadingModuleTypes = false;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private settlementService: SettlementService,
    private snackBar: MatSnackBar,
    private configservice: ConfigshandlerService,
    private router: Router,
    private dialog: MatDialog,
    private route: ActivatedRoute
  ) { }

  ngOnInit(): void {
    this.buildForm();
    this.setupAutocomplete();
    this.setupRangeTypeListener();
    this.checkMode();      
    this.loadLookupData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ─────────────────────────────────────────────────────────────
  // MODE (CREATE / EDIT)
  // ─────────────────────────────────────────────────────────────
  private checkMode(): void {
    const id = this.route.snapshot.paramMap.get('id');

    if (id) {
      this.mode = 'edit';
      this.tariffId = +id;
      // this.loadTariffById();
    }
  }

  private loadTariffById(): void {
    this.loading = true;

    this.settlementService.getRateMaintenanceById(this.tariffId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const data = res?.data || res;
          this.patchForm(data);
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.snackBar.open('Failed to load tariff', 'Close', { duration: 3000 });
        }
      });
  }

  private patchForm(data: any): void {

    const subsidiary = this.subsidiaries.find(s => s.id === data.subsidiaryId);
    const moduleType = this.moduleTypes.find(m => m.id === data.moduleTypeId);

    this.tariffForm.patchValue({
      subsidiaryId: data.subsidiaryId,
      subsidiarySearch: subsidiary || null,
      moduleTypeId: data.moduleTypeId,
      moduleTypeSearch: moduleType || null,
      rateCode: data.rateCode,
      rangeType: data.rangeType,
    });

    // Populate ranges
    this.ranges.clear();
    (data.ranges || []).forEach((r: any) => {
      this.ranges.push(this.createRange(r));
    });

    this.applyRangeValidators(data.rangeType);
  }

  // ─────────────────────────────────────────────────────────────
  // FORM
  // ─────────────────────────────────────────────────────────────
  private buildForm(): void {
    this.tariffForm = this.fb.group({
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: [null, Validators.required],

      moduleTypeId: [null, Validators.required],
      moduleTypeSearch: [null, Validators.required],

      rateCode: ['', Validators.required],
      rangeType: ['', Validators.required],

      ranges: this.fb.array([this.createRange()])
    });
  }

  get ranges(): FormArray {
    return this.tariffForm.get('ranges') as FormArray;
  }

private percentageSumValidator(): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const agent = group.get('agentShare')?.value || 0;
    const bank = group.get('bankShare')?.value || 0;

    const total = Number(agent) + Number(bank);

    if (total > 100) {
      return { percentageExceeded: true };
    }

    return null;
  };
}

  createRange(data?: any): FormGroup {
    const group = this.fb.group({
      lowerLimit: [data?.lowerLimit ?? null, Validators.required],
      upperLimit: [data?.upperLimit ?? null, Validators.required],
      agentShare: [data?.agentShare ?? null],
      bankShare: [data?.bankShare ?? null],
      fixedShare: [data?.fixedShare ?? null],
    },  { validators: this.percentageSumValidator() });
    this.watchPercentageChanges(group); 
    return group;
  }

  addRange(): void {
    this.ranges.push(this.createRange());
  }

  duplicateRange(index: number): void {
    const current = this.ranges.at(index).value;
    this.ranges.push(this.createRange(current));
  }

  removeRange(index: number): void {
    if (this.ranges.length > 1) {
      this.ranges.removeAt(index);
    }
  }

  private watchPercentageChanges(group: FormGroup): void {
  group.valueChanges
    .pipe(takeUntil(this.destroy$))
    .subscribe(() => {
      if (group.hasError('percentageExceeded')) {
        this.snackBar.open(
          'Agent share and Bank share cannot exceed 100%',
          'Close',
          { duration: 3000 }
        );
      }
    });
}

  displaySubsidiary = (item: LookupItem): string =>
    item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';

  displayModuleType = (item: LookupItem): string =>
    item?.name || '';

  private setupAutocomplete(): void {
    this.filteredSubsidiaries = this.tariffForm.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterSubsidiaries(typeof value === 'string' ? value : ''))
    );

    this.filteredModuleTypes = this.tariffForm.get('moduleTypeSearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterModuleTypes(typeof value === 'string' ? value : ''))
    );
  }

  private _filterSubsidiaries(value: string): LookupItem[] {
    const filterValue = value.toLowerCase();
    return this.subsidiaries.filter(s =>
      s.name.toLowerCase().includes(filterValue) ||
      (s.code && s.code.toLowerCase().includes(filterValue))
    );
  }

  private _filterModuleTypes(value: string): LookupItem[] {
    return this.moduleTypes.filter(m =>
      m.name.toLowerCase().includes(value.toLowerCase())
    );
  }

  onSubsidiarySelected(event: any): void {
    const s = event.option.value;
    this.tariffForm.patchValue({
      subsidiaryId: s.id,
      subsidiarySearch: s
    });
  }

  onModuleTypeSelected(event: any): void {
    const m = event.option.value;
    this.tariffForm.patchValue({
      moduleTypeId: m.id,
      moduleTypeSearch: m
    });
  }

  private setupRangeTypeListener(): void {
    this.tariffForm.get('rangeType')!.valueChanges
      .pipe(takeUntil(this.destroy$))
      // .subscribe(type => this.applyRangeValidators(type));
      .subscribe(type => {
        if (!this.loading) {
          const agent = this.tariffForm.get('agentShare')!;
          const bank = this.tariffForm.get('bankShare')!;
          const fixed = this.tariffForm.get('fixedShare')!;
          [agent, bank, fixed].forEach(c => c.reset(null, { emitEvent: false }));
        }
        this.applyRangeValidators(type);
      });
  }

  private applyRangeValidators(rangeType: string): void {
    this.ranges.controls.forEach((group: FormGroup) => {
      const agent = group.get('agentShare')!;
      const bank = group.get('bankShare')!;
      const fixed = group.get('fixedShare')!;

      agent.clearValidators();
      bank.clearValidators();
      fixed.clearValidators();

      if (rangeType === 'PERCENTAGE') {
        agent.setValidators(Validators.required);
        bank.setValidators(Validators.required);
      } else if (rangeType === 'FIXED_VALUE') {
        fixed.setValidators(Validators.required);
      }

      agent.updateValueAndValidity();
      bank.updateValueAndValidity();
      fixed.updateValueAndValidity();
    });
  }

  // ─────────────────────────────────────────────────────────────
  // LOOKUPS
  // ─────────────────────────────────────────────────────────────
  // private loadLookupData(): void {
  //   this.loadSubsidiaries();
  //   this.loadModuleTypes();
  // }

  private loadLookupData(): void {
    this.loadingSubsidiaries = true;
    this.loadingModuleTypes = true;

    const subsidiaries$ = this.configservice
      .getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc');

    const moduleTypes$ = this.configservice
      .getAllModuleTypes(0, 1000, 'id', 'asc');

    forkJoin({ subsidiaries: subsidiaries$, moduleTypes: moduleTypes$ })
      .pipe(
        finalize(() => {
          this.loadingSubsidiaries = false;
          this.loadingModuleTypes = false;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: ({ subsidiaries, moduleTypes }: any) => {
          // Populate subsidiaries
          const subData = subsidiaries.result?.data || subsidiaries;
          this.subsidiaries = subData
            .filter((x: any) => x.status === true)
            .map((x: any) => ({
              id: x.subsidiaryId || x.id,
              name: x.subsidiaryName || x.name,
              code: x.subsidiaryCode || x.code
            }));

          // Populate module types
          this.moduleTypes = (moduleTypes as any[]).map(x => ({
            id: x.id,
            name: x.moduleName || x.name
          }));

          // NOW it's safe to load the tariff — arrays are guaranteed populated
          if (this.mode === 'edit') {
            this.loadTariffById();
          }
        },
        error: () => {
          this.snackBar.open('Failed to load lookup data', 'Close', { duration: 3000 });
        }
      });
  }

  private loadSubsidiaries(): void {
    this.loadingSubsidiaries = true;
    this.configservice.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'asc')
      .pipe(finalize(() => this.loadingSubsidiaries = false))
      .subscribe((res: any) => {
        const data = res.result?.data || res;
        this.subsidiaries = data
          .filter((x: any) => x.status === true)
          .map((x: any) => ({
            id: x.subsidiaryId || x.id,
            name: x.subsidiaryName || x.name,
            code: x.subsidiaryCode || x.code
          }));
      });
  }

  private loadModuleTypes(): void {
    this.loadingModuleTypes = true;
    this.configservice.getAllModuleTypes(0, 1000, 'id', 'asc')
      .pipe(finalize(() => this.loadingModuleTypes = false))
      .subscribe((res: any[]) => {
        this.moduleTypes = res.map(x => ({
          id: x.id,
          name: x.moduleName || x.name
        }));
      });
  }

  // ─────────────────────────────────────────────────────────────
  // SUBMIT (CREATE vs EDIT)
  // ─────────────────────────────────────────────────────────────
  onSubmit(): void {
      if (this.tariffForm.invalid) {
    if (this.ranges.controls.some(g => g.hasError('percentageExceeded'))) {
      this.snackBar.open(
        'One or more ranges exceed 100% total share',
        'Close',
        { duration: 3000 }
      );
    }
    return;
  }

    const v = this.tariffForm.value;

    const ranges = this.ranges.value.map((r: any) => {
      const obj: any = {
        lowerLimit: r.lowerLimit,
        upperLimit: r.upperLimit,
      };

      if (v.rangeType === 'PERCENTAGE') {
        obj.agentShare = r.agentShare;
        obj.bankShare = r.bankShare;
      } else {
        obj.fixedShare = r.fixedShare;
      }

      return obj;
    });

    const payload = {
      subsidiaryId: v.subsidiaryId,
      moduleTypeId: v.moduleTypeId,
      rateCode: v.rateCode,
      rangeType: v.rangeType,
      ranges
    };

    this.loading = true;

    const request$ = this.mode === 'edit'
      ? this.settlementService.updateRateMaintenance(this.tariffId, payload)
      : this.settlementService.createRateMaintenance(payload);

    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        this.snackBar.open(
          this.mode === 'edit' ? 'Updated successfully' : 'Created successfully',
          'Close',
          { duration: 2000 }
        );
        this.router.navigate(['/admin/configurations/settlement/tariff-configs']);
      },
      error: (err) => {
        this.loading = false;
        const msg = err?.error?.message || 'Failed to save';
        this.snackBar.open(msg, 'Close', { duration: 3000 });
      }
    });
  }

  onCancel(): void {
    if (this.tariffForm.dirty) {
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
          this.router.navigate(["/admin/configurations/settlement/tariff-configs"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/settlement/tariff-configs"]);
    }
  }
}