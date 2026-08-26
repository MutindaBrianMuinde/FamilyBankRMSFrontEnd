import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormArray, FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject, Observable } from "rxjs";
import { takeUntil, debounceTime, distinctUntilChanged, map, startWith, finalize } from 'rxjs/operators';
import { ConfigshandlerService } from "../../services/configshandler.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatDialog } from "@angular/material/dialog";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
export enum ReconType {
  MOBILE = 'MOBILE',
  NOSTROS = 'NOSTROS',
  CARDS = 'CARDS',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'CONTROLLED',
  PESALINK = 'PESALINK',
  FLOAT = 'FLOAT',
  BRANCH = 'BRANCH',
  FINANCE = 'FINANCE',
  UTILITIES = 'UTILITIES',
  CLEARING = 'CLEARING',
  VISASETTLEMENTS="VISA SETTLEMENTS",
  HR = 'HR',
  CREDIT = 'CREDIT',
  MPESA_FLOAT = 'MPESA_FLOAT',
}

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface ModuleTypeData {
  moduleName: string;
  status: boolean;
  isThirdPartyCombinedFiles: boolean;
  isCoreCombinedFiles: boolean;
  hasManyToManyMatching: boolean;
  byPassNormalMatching: boolean;
  hasManyToManyManualMatching: boolean;
  openManualMatching: boolean;
  skipBalanceCarryForward: boolean;
  glNumberMatchWithStatementAccount: boolean;
  varianceCheck: boolean;
  hasSourceBalance: boolean;
  hasDestBalance: boolean;
  autoPosting: boolean;
  postingFile: boolean;
  hasBridgeFile: boolean;
  hasSessions: boolean;
  sessions: string[];
  processType: string;
  reconType: ReconType;
  subsidiaryId: number;
  autoBalanceMatching?: boolean;
  autoCleanDuplicates?: boolean;
  creditAmortizationEnabled?: boolean;
  amortizeCredits?: boolean;
}

@Component({
  selector: 'app-add-module-types',
  standalone: false,
  templateUrl: './add-module-types.component.html',
  styleUrls: ['./add-module-types.component.scss']
})
export class AddModuleTypesComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  moduleForm: FormGroup;

  // Recon Types
  reconTypes: ReconType[] = Object.values(ReconType);
  ReconType = ReconType;

  // Process Types
  processTypes = ['RECONCILIATION', 'SETTLEMENT'];

  // Loading States
  loading = false;
  loadingSubsidiaries = false;

  // Lookup Data
  subsidiaries: LookupItem[] = [];
  filteredSubsidiaries!: Observable<LookupItem[]>;

  // Mode
  mode: 'create' | 'edit' = 'create';
  isViewMode = false;
  private moduleTypeId: number | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private configservice: ConfigshandlerService,
    private snackbar: SnackbarService,
    private dialog: MatDialog
  ) {
    this.moduleForm = this.createModuleForm();
  }


  ngOnInit(): void {
    this.setupAutocomplete();
    this.loadSubsidiaries();

    // get query params
    const url = this.router.url;
    const idParam = this.route.snapshot.paramMap.get('id');

    if (url.includes('/edit/')) {
      this.mode = 'edit';
      this.moduleTypeId = +idParam!;
      this.fetchModuleType();
    }

    this.moduleForm.get('hasManyToManyMatching')?.valueChanges.subscribe((checked: boolean) => {
      if (!checked) {
        this.moduleForm.get('byPassNormalMatching')?.setValue(false);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createModuleForm(): FormGroup {
    const form = this.fb.group({
      moduleName: ['', [Validators.required, Validators.maxLength(100)]],
      processType: ['', Validators.required],
      reconType: ['', Validators.required],
      subsidiaryId: [null, Validators.required],
      subsidiarySearch: ['', Validators.required],
      isThirdPartyCombinedFiles: [false],
      isCoreCombinedFiles: [false],
      hasManyToManyMatching: [false],
      byPassNormalMatching: [false],
      hasManyToManyManualMatching: [false],
      openManualMatching: [false],
      skipBalanceCarryForward: [false],
      glNumberMatchWithStatementAccount: [false],
      hasVarianceCheck: [false],
      postVarianceCheck: [false],
      hasSourceBalance: [false],
      hasDestBalance: [false],
      autoPosting: [false],
      postingFile: [false],
      hasBridgeFile: [false],
      hasSessions: [false],
      autoCleanDuplicates: [false],
      autoBalanceMatching: [false],
      creditAmortizationEnabled: [false],
      amortizeCredits: [false],
      sessions: this.fb.array([])
    });

    return form;
  }

  get sessions(): FormArray {
    return this.moduleForm.get('sessions') as FormArray;
  }

  get showBypassNormalMatching(): boolean {
    return this.moduleForm.get('hasManyToManyMatching')?.value;
  }

  trackByIndex(index: number): number {
    return index;
  }

  addSession(): void {
    this.sessions.push(
      this.fb.group({
        sessionName: ['', Validators.required],
        sessionOrder: [this.sessions.length + 1]
      })
    );
  }

  removeSession(index: number): void {
    this.sessions.removeAt(index);
  }

  onSessionInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const numeric = input.value.replace(/\D/g, '').slice(0, 4);
    if (input.value !== numeric) {
      input.value = numeric;
    }

    this.sessions[index] = numeric;
  }


  private fetchModuleType(): void {
    this.loading = true;

    this.configservice
      .getAllModuleTypes(0, 1000, 'id', 'desc')
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.loading = false)
      )
      .subscribe({
        next: (modules: any[]) => {

          const moduleType = modules.find(
            (m: any) => m.id === this.moduleTypeId
          );

          if (!moduleType) {
            this.snackbar.alertError('Module type not found');
            return;
          }

          if (this.subsidiaries.length === 0) {
            const checkSubsidiaries = setInterval(() => {
              if (this.subsidiaries.length > 0) {
                clearInterval(checkSubsidiaries);
                this.populateForm(moduleType);
              }
            }, 100);

            setTimeout(() => clearInterval(checkSubsidiaries), 5000);
          } else {
            this.populateForm(moduleType);
          }

          if (this.isViewMode) {
            this.moduleForm.disable();
          }
        },
        error: (err) => {
          console.error('Failed to fetch module type', err);
          this.snackbar.alertError('Failed to load module type');
        },
      });
  }

  private setupAutocomplete(): void {
    this.filteredSubsidiaries = this.moduleForm.get('subsidiarySearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterSubsidiaries(value || ''))
    );
  }

  private loadSubsidiaries(): void {
    this.loadingSubsidiaries = true;
    this.configservice.getAllSubsidiaries(0, 1000, 'subsidiaryName', 'desc').pipe(
      finalize(() => this.loadingSubsidiaries = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response;

        // Filter only active subsidiaries
        const activeSubsidiaries = Array.isArray(data)
          ? data.filter((item: any) => item.status === true)
          : [];

        // Map to required format
        this.subsidiaries = activeSubsidiaries.map((item: any) => ({
          id: item.subsidiaryId || item.id,
          name: item.subsidiaryName || item.name,
          code: item.subsidiaryCode || item.code
        }));
      },
      error: (error) => {
        console.error('Error loading subsidiaries:', error);
        this.snackbar.alertError('Failed to load subsidiaries');
      }
    });
  }

  // private loadModuleType(id: number): void {
  //   this.loading = true;
  //   this.configservice.getModuleTypeById(id).pipe(takeUntil(this.destroy$)).subscribe({
  //     next: (moduleType) => {
  //       this.populateForm(moduleType);
  //       this.loading = false;
  //     },
  //     error: (err) => {
  //       this.loading = false;
  //       this.snackBar.open('Failed to load Module Type', 'Close', { duration: 3000 });
  //     }
  //   });
  // }

  private loadModuleType(id: number): void {
    this.loading = true;
    this.configservice.getModuleTypeById(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (moduleType) => {
        this.populateForm(moduleType);
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.snackbar.alertError('Failed to load Module Type');
      }
    });
  }

  private populateForm(moduleType: any): void {
    this.moduleForm.patchValue({
      moduleName: moduleType.moduleName,
      processType: moduleType.processType,
      reconType: moduleType.reconType,
      subsidiaryId: moduleType.subsidiaryId,
      isThirdPartyCombinedFiles: moduleType.isThirdPartyCombinedFiles || false,
      isCoreCombinedFiles: moduleType.isCoreCombinedFiles || false,
      hasManyToManyMatching: moduleType.hasManyToManyMatching || false,
      byPassNormalMatching: moduleType.byPassNormalMatching || false,
      hasManyToManyManualMatching: moduleType.hasManyToManyManualMatching || false,
      openManualMatching: moduleType.openManualMatching || false,
      skipBalanceCarryForward: moduleType.skipBalanceCarryForward || false,
      glNumberMatchWithStatementAccount: moduleType.glNumberMatchWithStatementAccount || false,
      hasVarianceCheck: moduleType.varianceCheck || false,
      postVarianceCheck: moduleType.postVarianceCheck || false,
      hasSourceBalance: moduleType.hasSourceBalance || false,
      hasDestBalance: moduleType.hasDestBalance || false,
      autoPosting: moduleType.autoPosting || false,
      postingFile: moduleType.postingFile || false,
      hasBridgeFile: moduleType.hasBridgeFile || false,
      hasSessions: moduleType.hasSessions || false,
      autoBalanceMatching: moduleType.autoBalanceMatching || false,
      autoCleanDuplicates: moduleType.autoCleanDuplicates || false,
      creditAmortizationEnabled: moduleType.creditAmortizationEnabled || false,
      amortizeCredits: moduleType.amortizeCredits || false
    });

    // CLEAR EXISTING
    this.sessions.clear();

    // ADD SESSIONS FROM BACKEND
    if (moduleType.hasSessions && Array.isArray(moduleType.sessions)) {
      moduleType.sessions.forEach((session: any, index: number) => {
        this.sessions.push(
          this.fb.group({
            sessionName: [session.sessionName || '', Validators.required],
            sessionOrder: [session.sessionOrder ?? index + 1]
          })
        );
      });
    }

    if (this.mode === 'edit') {
      this.moduleForm.addControl('status', this.fb.control(moduleType.status || true));
    }

    // Set search field after data loads
    setTimeout(() => {
      const subsidiary = this.subsidiaries.find(s => s.id === moduleType.subsidiaryId);
      if (subsidiary) {
        this.moduleForm.patchValue({
          subsidiarySearch: this.displaySubsidiary(subsidiary)
        });
      }
    }, 500);
  }

  private _filterSubsidiaries(value: string): LookupItem[] {
    if (typeof value !== 'string') return this.subsidiaries;
    const filterValue = value.toLowerCase();
    return this.subsidiaries.filter(s =>
      s.name.toLowerCase().includes(filterValue) ||
      (s.code && s.code.toLowerCase().includes(filterValue))
    );
  }

  displaySubsidiary = (item: LookupItem): string => {
    return item ? `${item.name}${item.code ? ' (' + item.code + ')' : ''}` : '';
  }

  onSubsidiarySelected(event: any): void {
    const subsidiary = event.option.value as LookupItem;
    this.moduleForm.patchValue({
      subsidiaryId: subsidiary.id,
      subsidiarySearch: this.displaySubsidiary(subsidiary)
    });
  }

  onSubmit(): void {
    if (!this.moduleForm.valid) {
      this.snackbar.alertError('Please complete all required fields');
      return;
    }

    const hasSessions = this.moduleForm.value.hasSessions ?? false;

    // Guard: if hasSessions is true, at least one non-empty session must exist
    if (hasSessions && this.sessions.value.filter((s: any) => s.sessionName?.trim()).length === 0) {
      this.snackbar.showNotification('Please add at least one session when "Has Sessions" is enabled', 'snackbar-success');
      return;
    }

    this.loading = true;

    // Construct payload exactly as backend expects
    const moduleTypeData = {
      moduleName: this.moduleForm.value.moduleName,
      status: this.mode === 'edit' ? (this.moduleForm.value.status ?? true) : true,
      isThirdPartyCombinedFiles: this.moduleForm.value.isThirdPartyCombinedFiles ?? false,
      isCoreCombinedFiles: this.moduleForm.value.isCoreCombinedFiles ?? false,
      hasManyToManyMatching: this.moduleForm.value.hasManyToManyMatching ?? false,
      byPassNormalMatching: this.moduleForm.value.byPassNormalMatching ?? false,
      hasManyToManyManualMatching: this.moduleForm.value.hasManyToManyManualMatching ?? false,
      openManualMatching: this.moduleForm.value.openManualMatching ?? false,
      skipBalanceCarryForward: this.moduleForm.value.skipBalanceCarryForward ?? false,
      glNumberMatchWithStatementAccount: this.moduleForm.value.glNumberMatchWithStatementAccount ?? false,
      hasVarianceCheck: this.moduleForm.value.hasVarianceCheck ?? false,
      postVarianceCheck: this.moduleForm.value.postVarianceCheck ?? false,
      hasSourceBalance: this.moduleForm.value.hasSourceBalance ?? false,
      hasDestBalance: this.moduleForm.value.hasDestBalance ?? false,
      autoPosting: this.moduleForm.value.autoPosting ?? false,
      postingFile: this.moduleForm.value.postingFile ?? false,
      hasBridgeFile: this.moduleForm.value.hasBridgeFile ?? false,
      hasSessions,
      sessions: hasSessions ? this.sessions.value : [],
      processType: this.moduleForm.value.processType,
      reconType: this.moduleForm.value.reconType,
      subsidiaryId: this.moduleForm.value.subsidiaryId || 0,
      autoBalanceMatching: this.moduleForm.value.autoBalanceMatching ?? false,
      autoCleanDuplicates: this.moduleForm.value.autoCleanDuplicates ?? false,
      creditAmortizationEnabled: this.moduleForm.value.creditAmortizationEnabled ?? false,
      amortizeCredits: this.moduleForm.value.amortizeCredits ?? false
    };

    const apiCall = this.mode === 'edit'
      ? this.configservice.updateModuleType(this.moduleTypeId!, moduleTypeData)
      : this.configservice.createModule(moduleTypeData);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        const successMessage = this.mode === 'edit'
          ? 'Module Type updated successfully!'
          : 'Module Type added successfully!';
        this.snackbar.showNotification(successMessage, 'snackbar-success');
        this.router.navigate(['/admin/configurations/module-types']);
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Failed to save Module Type:', error);
        console.error('Request payload was:', moduleTypeData);
        const errorMessage = error.error?.message || error.message || 'Failed to save Module Type';
        this.snackbar.alertError(errorMessage);
      }
    });
  }

  onCancel(): void {
    if (this.moduleForm.dirty || this.moduleForm.dirty) {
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
          this.router.navigate(["/admin/configurations/module-types"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/module-types"]);
    }
  }
}
