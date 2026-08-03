import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BranchMaintenanceService } from '../branch-maintenance.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { MatchingConfigurationsService } from '../../matching-configurations.service';
import { BehaviorSubject, Subject, Observable, combineLatest } from 'rxjs';
import { takeUntil, startWith, map, finalize } from 'rxjs/operators';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { MatDialog } from '@angular/material/dialog';

@Component({
    selector: 'app-add-branch-maintenance',
    templateUrl: './add-branch-maintenance.component.html',
    styleUrls: ['./add-branch-maintenance.component.sass'],
    standalone: false
})
export class AddBranchMaintenanceComponent implements OnInit, OnDestroy {
    mode: 'add' | 'edit' | 'view' = 'add';
    branchId: number | null = null;
    form: FormGroup;
    loading = false;

    moduleTypes: any[] = [];
    private moduleTypesSubject = new BehaviorSubject<any[]>([]);
    filteredModuleTypes!: Observable<any[]>;

    private destroy$ = new Subject<void>();

    constructor(
        private fb: FormBuilder,
        private branchService: BranchMaintenanceService,
        private matchingService: MatchingConfigurationsService,
        private router: Router,
        private dialog: MatDialog,
        private route: ActivatedRoute,
        private notificationService: NotificationService
    ) {
        this.form = this.fb.group({
            branchName: ['', [Validators.required, Validators.maxLength(100)]],
            floatCode: ['', Validators.required],
            floatMpesaName: ['', Validators.required],
            superAgencyCode: [''],
            superAgencyMpesaName: [''],
            moduleTypeSearch: [null, Validators.required],
            moduleTypeId: [null],
            floatExtEntries: this.fb.array([]),
            superAgencyExtEntries: this.fb.array([])
        });
    }

    ngOnInit(): void {
        this.loadModuleTypes();

        this.route.params.pipe(takeUntil(this.destroy$)).subscribe(params => {
            if (params['id']) {
                this.branchId = +params['id'];
                if (this.router.url.includes('view')) {
                    this.mode = 'view';
                    this.form.disable();
                } else {
                    this.mode = 'edit';
                }
                this.loadBranch(this.branchId);
            }
        });

        this.filteredModuleTypes = combineLatest([
            this.form.get('moduleTypeSearch')!.valueChanges.pipe(startWith('')),
            this.moduleTypesSubject
        ]).pipe(
            map(([value, types]) => {
                const name = typeof value === 'string' ? value : (value?.name || value?.moduleName);
                return name ? this._filterModuleTypes(name, types) : types.slice();
            })
        );
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private _filterModuleTypes(name: string, types: any[]): any[] {
        const filterValue = name.toLowerCase();
        return types.filter(mt => mt.name?.toLowerCase().includes(filterValue) || mt.moduleName?.toLowerCase().includes(filterValue));
    }

    loadModuleTypes(): void {
        this.loading = true
        this.matchingService.getAllModuleTypes()
            .pipe(takeUntil(this.destroy$), 
            finalize(() => this.loading = false)
        )
            .subscribe({
                next: (types) => {
                    this.moduleTypes = types || [];
                    this.moduleTypesSubject.next(this.moduleTypes);
                    
                    // If we have a moduleTypeId but no name yet (race condition), find it now
                    const currentId = this.form.get('moduleTypeId')?.value;
                    if (currentId) {
                        const mt = this.moduleTypes.find((m: any) => m.id === currentId);
                        if (mt) {
                            this.form.get('moduleTypeSearch')?.setValue(mt.name || mt.moduleName);
                        }
                    }
                },
                error: () => this.notificationService.alertError('Failed to load module types')
            });
    }

    onModuleTypeSelected(event: any): void {
        const moduleType = event.option.value;
        this.form.patchValue({
            moduleTypeSearch: moduleType.name || moduleType.moduleName,
            moduleTypeId: moduleType.id
        });
    }

    loadBranch(id: number): void {
        this.loading = true;
        this.branchService.getById(id)
            .pipe(takeUntil(this.destroy$),
            finalize(() => this.loading = false))
            .subscribe({
                next: (data) => {
                    const mt = this.moduleTypes.find(m => m.id === data.moduleTypeId);
                    const mtName = mt ? (mt.name || mt.moduleName) : '';

                    this.form.patchValue({
                        branchName: data.branchName,
                        floatCode: data.floatCode,
                        floatMpesaName: data.floatMpesaName,
                        superAgencyCode: data.superAgencyCode || '',
                        superAgencyMpesaName: data.superAgencyMpesaName || '',
                        moduleTypeId: data.moduleTypeId,
                        moduleTypeSearch: mtName || this.form.get('moduleTypeSearch')?.value // preserve if already set
                    });

                    this.floatExtEntries.clear();
                    this.superAgencyExtEntries.clear();

                    data.floatExtEntries?.forEach(e => this.addFloatExtEntry(e));
                    data.superAgencyExtEntries?.forEach(e => this.addSuperAgencyExtEntry(e));

                    if (this.mode === 'view') this.form.disable();
                    this.loading = false;
                },
                error: () => {
                    this.notificationService.alertError('Failed to load branch configuration');
                    this.loading = false;
                    this.onCancel();
                }
            });
    }

    get floatExtEntries(): FormArray { return this.form.get('floatExtEntries') as FormArray; }
    get superAgencyExtEntries(): FormArray { return this.form.get('superAgencyExtEntries') as FormArray; }

    createExtEntry(entry?: { extCode: string, extMpesaName: string }): FormGroup {
        return this.fb.group({
            extCode: [entry?.extCode || '', Validators.required],
            extMpesaName: [entry?.extMpesaName || '', Validators.required]
        });
    }

    addFloatExtEntry(entry?: { extCode: string, extMpesaName: string }): void { this.floatExtEntries.push(this.createExtEntry(entry)); }
    removeFloatExtEntry(index: number): void { this.floatExtEntries.removeAt(index); }

    addSuperAgencyExtEntry(entry?: { extCode: string, extMpesaName: string }): void { this.superAgencyExtEntries.push(this.createExtEntry(entry)); }
    removeSuperAgencyExtEntry(index: number): void { this.superAgencyExtEntries.removeAt(index); }

    onCancel(): void {
        if (this.form.dirty) {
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
                    this.router.navigate(["/admin/configurations/branch-maintenance"]);
                }
            });
        } else {
            this.router.navigate(["/admin/configurations/branch-maintenance"]);
        }
    }

    onSubmit(): void {
        if (this.form.invalid) { this.form.markAllAsTouched(); return; }

        const value = this.form.getRawValue();
        const payload = {
            branchName: value.branchName,
            floatCode: value.floatCode,
            floatMpesaName: value.floatMpesaName,
            superAgencyCode: value.superAgencyCode || '',
            superAgencyMpesaName: value.superAgencyMpesaName || '',
            floatExtEntries: value.floatExtEntries,
            superAgencyExtEntries: value.superAgencyExtEntries,
            moduleTypeId: value.moduleTypeId
        };

        this.loading = true;

        const request$ = this.mode === 'edit' && this.branchId
            ? this.branchService.update(this.branchId, payload)
            : this.branchService.create(payload);

        request$.subscribe({
            next: () => {
                this.notificationService.alertSuccess(`Branch ${this.mode === 'edit' ? 'updated' : 'created'} successfully`);
                this.loading = false;
                this.onCancel();
            },
            error: () => {
                this.notificationService.alertError(`Failed to ${this.mode === 'edit' ? 'update' : 'create'} branch`);
                this.loading = false;
            }
        });
    }
}