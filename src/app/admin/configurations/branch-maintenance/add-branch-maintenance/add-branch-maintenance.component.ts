import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BranchMaintenanceService, FloatModuleResponse } from '../branch-maintenance.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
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

    // Float module info (loaded by ReconType, not by name)
    floatModule: FloatModuleResponse | null = null;

    private destroy$ = new Subject<void>();

    constructor(
        private fb: FormBuilder,
        private branchService: BranchMaintenanceService,
        private router: Router,
        private dialog: MatDialog,
        private route: ActivatedRoute,
        private notificationService: NotificationService
    ) {
        this.form = this.fb.group({
            branchCode: [null, [Validators.required, Validators.min(0)]],
            branchName: ['', [Validators.required, Validators.maxLength(100)]],
            floatCode: ['', Validators.required],
            floatMpesaName: ['', Validators.required],
            superAgencyCode: [''],
            superAgencyMpesaName: [''],
            moduleTypeId: [null, Validators.required],
            floatExtEntries: this.fb.array([]),
            superAgencyExtEntries: this.fb.array([])
        });
    }

    ngOnInit(): void {
        this.loadFloatModule();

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
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    /**
     * Load the Float module by ReconType (not by name).
     * This ensures we always get the correct module regardless of name changes.
     */
    loadFloatModule(): void {
        this.loading = true;
        this.branchService.getFloatModule()
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => this.loading = false)
            )
            .subscribe({
                next: (module) => {
                    this.floatModule = module;
                    // Auto-set the moduleTypeId since there's only one Float module
                    this.form.patchValue({ moduleTypeId: module.id });
                },
                error: () => {
                    this.notificationService.alertError('Failed to load Float module. Please check module configuration.');
                }
            });
    }

    loadBranch(id: number): void {
        this.loading = true;
        this.branchService.getById(id)
            .pipe(
                takeUntil(this.destroy$),
                finalize(() => this.loading = false)
            )
            .subscribe({
                next: (data) => {
                    this.form.patchValue({
                        branchCode: data.branchCode,
                        branchName: data.branchName,
                        floatCode: data.floatCode,
                        floatMpesaName: data.floatMpesaName,
                        superAgencyCode: data.superAgencyCode || '',
                        superAgencyMpesaName: data.superAgencyMpesaName || '',
                        moduleTypeId: data.moduleTypeId
                    });

                    this.floatExtEntries.clear();
                    this.superAgencyExtEntries.clear();

                    data.floatExtEntries?.forEach(e => this.addFloatExtEntry(e));
                    data.superAgencyExtEntries?.forEach(e => this.addSuperAgencyExtEntry(e));

                    if (this.mode === 'view') this.form.disable();
                },
                error: () => {
                    this.notificationService.alertError('Failed to load branch configuration');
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
            branchCode: value.branchCode,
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

        request$.pipe(finalize(() => this.loading = false)).subscribe({
            next: () => {
                this.notificationService.alertSuccess(`Branch ${this.mode === 'edit' ? 'updated' : 'created'} successfully`);
                this.router.navigate(["/admin/configurations/branch-maintenance"]);
            },
            error: (err) => {
                const msg = err?.error?.message || `Failed to ${this.mode === 'edit' ? 'update' : 'create'} branch`;
                this.notificationService.alertError(msg);
            }
        });
    }
}