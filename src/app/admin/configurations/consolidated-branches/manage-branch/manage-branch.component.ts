import { Component, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { MatSelectChange } from '@angular/material/select';
import { exhaustMap, finalize, of, Subject, switchMap, takeUntil } from 'rxjs';

import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { BranchType, ConsolidatedBranchesService } from '../consolidated-branches.service';

@Component({
  selector: 'app-manage-branch',
  templateUrl: './manage-branch.component.html',
  styleUrls: ['./manage-branch.component.scss'],
  standalone: false,
})
export class ManageBranchComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  readonly BranchType = BranchType;

  mode: 'add' | 'edit' | 'view' = 'add';
  /** Set once from ?type= query param, never changes after init */
  activeBranchType: BranchType = BranchType.FLOAT;
  branchId: number | null = null;

  loading = false;
  isLoadingGLs = false;

  // Float-module info
  floatModule: any = null;

  // Float form
  floatForm: FormGroup;

  // Recon form
  reconForm: FormGroup;

  // Recon GL data
  glList: any[] = [];
  filteredGLs: any[] = [];
  selectedGLIds: Set<any> = new Set();
  isAllGLsSelected = false;

  // Recon bulk-upload state
  showBulkUpload = false;
  currentUploadStep = 1;
  selectedFile: File | null = null;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private branchesService: ConsolidatedBranchesService,
    private router: Router,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private snackbar: NotificationToastService,
  ) {
    // Build both forms up-front so templates don't get binding errors
    this.floatForm = this.buildFloatForm();
    this.reconForm = this.buildReconForm();
  }

  // ─── Lifecycle ───────────────────────────────────────────────────────────

  ngOnInit(): void {
    // Read ?type= once — it never changes after navigation
    const qp = this.route.snapshot.queryParamMap.get('type') as BranchType;
    this.activeBranchType = Object.values(BranchType).includes(qp) ? qp : BranchType.FLOAT;

    // Read :id from route
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.branchId = +idParam;
      this.mode = this.router.url.includes('view') ? 'view' : 'edit';
    } else {
      this.mode = 'add';
    }

    if (this.activeBranchType === BranchType.FLOAT) {
      this.loadFloatModule();
    } else {
      this.loadGLs();
      if (this.branchId) this.loadReconBranch(this.branchId);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ─── Float form ──────────────────────────────────────────────────────────

  private buildFloatForm(): FormGroup {
    return this.fb.group({
      branchCode: [null, [Validators.required, Validators.min(0)]],
      branchName: ['', [Validators.required, Validators.maxLength(100)]],
      floatCode: ['', Validators.required],
      floatMpesaName: ['', Validators.required],
      superAgencyCode: [''],
      superAgencyMpesaName: [''],
      moduleTypeId: [null, Validators.required],
      floatExtEntries: this.fb.array([]),
      superAgencyExtEntries: this.fb.array([]),
    });
  }

  get floatExtEntries(): FormArray {
    return this.floatForm.get('floatExtEntries') as FormArray;
  }

  get superAgencyExtEntries(): FormArray {
    return this.floatForm.get('superAgencyExtEntries') as FormArray;
  }

  private createExtEntry(entry?: { extCode: string; extMpesaName: string }): FormGroup {
    return this.fb.group({
      extCode: [entry?.extCode ?? '', Validators.required],
      extMpesaName: [entry?.extMpesaName ?? '', Validators.required],
    });
  }

  addFloatExtEntry(): void { this.floatExtEntries.push(this.createExtEntry()); }
  removeFloatExtEntry(i: number): void { this.floatExtEntries.removeAt(i); }
  addSuperAgencyExtEntry(): void { this.superAgencyExtEntries.push(this.createExtEntry()); }
  removeSuperAgencyExtEntry(i: number): void { this.superAgencyExtEntries.removeAt(i); }

  private loadFloatModule(): void {
    this.loading = true;
    this.branchesService
      .getFloatModule()
      .pipe(takeUntil(this.destroy$), finalize(() => (this.loading = false)))
      .subscribe({
        next: (module) => {
          this.floatModule = module;
          this.floatForm.patchValue({ moduleTypeId: module.id });
          if (this.branchId) this.loadFloatBranch(this.branchId);
        },
        error: () =>
          this.snackbar.alertError('Failed to load Float module. Check module configuration.'),
      });
  }

  private loadFloatBranch(id: number): void {
    this.loading = true;
    this.branchesService
      .getFloatBranchById(id)
      .pipe(takeUntil(this.destroy$), finalize(() => (this.loading = false)))
      .subscribe({
        next: (data: any) => {
          this.floatForm.patchValue({
            branchCode: data.branchCode,
            branchName: data.branchName,
            floatCode: data.floatCode,
            floatMpesaName: data.floatMpesaName,
            superAgencyCode: data.superAgencyCode ?? '',
            superAgencyMpesaName: data.superAgencyMpesaName ?? '',
            moduleTypeId: data.moduleTypeId,
          });
          this.floatExtEntries.clear();
          this.superAgencyExtEntries.clear();
          data.floatExtEntries?.forEach((e: any) => this.floatExtEntries.push(this.createExtEntry(e)));
          data.superAgencyExtEntries?.forEach((e: any) => this.superAgencyExtEntries.push(this.createExtEntry(e)));
          if (this.mode === 'view') this.floatForm.disable();
        },
        error: () => { this.snackbar.alertError('Failed to load float branch.'); this.navigateBack(); },
      });
  }

  submitFloat(): void {
    if (this.floatForm.invalid) { this.floatForm.markAllAsTouched(); return; }
    const v = this.floatForm.getRawValue();
    const payload = {
      branchCode: v.branchCode,
      branchName: v.branchName,
      floatCode: v.floatCode,
      floatMpesaName: v.floatMpesaName,
      superAgencyCode: v.superAgencyCode ?? '',
      superAgencyMpesaName: v.superAgencyMpesaName ?? '',
      floatExtEntries: v.floatExtEntries ?? [],
      superAgencyExtEntries: v.superAgencyExtEntries ?? [],
      moduleTypeId: v.moduleTypeId,
    };
    this.loading = true;
    const req$ =
      this.mode === 'edit' && this.branchId
        ? this.branchesService.updateFloatBranch(this.branchId, payload)
        : this.branchesService.createFloatBranch(payload);

    req$.pipe(finalize(() => (this.loading = false)), takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.snackbar.alertSuccess(`Float branch ${this.mode === 'edit' ? 'updated' : 'created'} successfully.`);
        this.navigateBack();
      },
      error: (err: any) =>
        this.snackbar.alertError(err?.error?.message ?? `Failed to ${this.mode === 'edit' ? 'update' : 'create'} float branch.`),
    });
  }

  // ─── Recon form ──────────────────────────────────────────────────────────

  private buildReconForm(): FormGroup {
    return this.fb.group({
      id: [null],
      name: ['', [Validators.required, Validators.maxLength(100)]],
      firstName: ['', [Validators.required, Validators.maxLength(50)]],
      lastName: ['', [Validators.required, Validators.maxLength(50)]],
      branchEmail: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
      branchCode: ['', [Validators.required, Validators.maxLength(10), Validators.pattern('^[0-9]+$')]],
      glMaintenanceIds: ['', [Validators.required]],
    });
  }

  loadGLs(searchTerm?: string): void {
    this.isLoadingGLs = true;
    const params = { page: 0, size: 1000, sortBy: 'glName', direction: 'asc', searchValue: searchTerm ?? '' };
    of(params)
      .pipe(
        switchMap((p) => this.branchesService.getGlMaintenances(p)),
        finalize(() => (this.isLoadingGLs = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (res: any) => {
          this.glList = res?.data ?? [];
          this.filteredGLs = this.glList.filter((gl) => gl.approvalStatus === 'APPROVED' && gl.status === true);
          this.syncGLSelection();
        },
      });
  }

  private syncGLSelection(): void {
    const currentIds: any[] = this.reconForm.get('glMaintenanceIds')?.value ?? [];
    if (!Array.isArray(currentIds) || currentIds.length === 0) return;
    this.selectedGLIds = new Set(currentIds);
  }

  private loadReconBranch(id: number): void {
    this.loading = true;
    this.branchesService
      .getReconBranchById(id)
      .pipe(takeUntil(this.destroy$), finalize(() => (this.loading = false)))
      .subscribe({
        next: (res: any) => {
          const data = res?.data ?? res;
          const glIds = data.glMaintenances?.map((gl: any) => gl.id) ?? data.glMaintenanceIds ?? [];
          this.reconForm.patchValue({
            id: data.id,
            name: data.name,
            firstName: data.firstName,
            lastName: data.lastName,
            branchEmail: data.branchEmail,
            branchCode: data.branchCode,
            glMaintenanceIds: glIds,
          });
          this.selectedGLIds = new Set(glIds);
          if (this.mode === 'view') this.reconForm.disable();
        },
        error: () => { this.snackbar.alertError('Failed to load recon branch.'); this.navigateBack(); },
      });
  }

  onGLSelectionChange(event: MatSelectChange): void {
    const values: any[] = event.value;
    this.selectedGLIds = new Set(values);
    this.reconForm.get('glMaintenanceIds')?.setValue(values);
    this.isAllGLsSelected = values.length === this.filteredGLs.length;
  }

  toggleSelectAllGLs(): void {
    if (this.isAllGLsSelected) {
      this.selectedGLIds.clear();
      this.reconForm.get('glMaintenanceIds')?.setValue([]);
      this.isAllGLsSelected = false;
    } else {
      const allIds = this.filteredGLs.map((gl) => gl.id);
      this.selectedGLIds = new Set(allIds);
      this.reconForm.get('glMaintenanceIds')?.setValue(allIds);
      this.isAllGLsSelected = true;
    }
  }

  submitRecon(): void {
    if (this.reconForm.invalid) { this.reconForm.markAllAsTouched(); return; }
    const payload = this.reconForm.value;
    this.loading = true;
    const req$ =
      this.mode === 'edit'
        ? this.branchesService.updateReconBranch(payload)
        : this.branchesService.createReconBranch(payload);

    of(payload)
      .pipe(exhaustMap(() => req$), finalize(() => (this.loading = false)), takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.snackbar.alertSuccess(`Recon branch ${this.mode === 'edit' ? 'updated' : 'created'} successfully.`);
          this.navigateBack();
        },
        error: (err: any) => this.snackbar.alertError(err?.error?.message ?? 'Something went wrong.'),
      });
  }

  // ─── Bulk upload (recon only) ─────────────────────────────────────────────

  toggleBulkUpload(): void { this.showBulkUpload = !this.showBulkUpload; }

  onFileSelected(event: any): void {
    const file: File = event.target.files[0];
    const allowed = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (file && allowed.includes(file.type)) {
      this.selectedFile = file;
      this.currentUploadStep = 2;
      this.snackbar.alertSuccess(`File selected: ${file.name}`);
    } else {
      this.snackbar.alertError('Please select a valid Excel file (.xls or .xlsx)');
      event.target.value = '';
    }
  }

  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.branchesService.downloadReconTemplate().pipe(takeUntil(this.destroy$)).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Branch_Template_${Date.now()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.templateDownloaded = true;
        this.downloadingTemplate = false;
        this.currentUploadStep = Math.max(this.currentUploadStep, 2);
        this.snackbar.alertSuccess('Template downloaded.');
      },
      error: () => { this.downloadingTemplate = false; this.snackbar.alertError('Failed to download template.'); },
    });
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) return;
    this.uploadingFile = true;
    const formData = new FormData();
    formData.append('file', this.selectedFile);
    this.branchesService.importReconBranch(formData).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.uploadingFile = false;
        this.currentUploadStep = 3;
        this.snackbar.alertSuccess(res?.message ?? 'Upload successful.');
        this.navigateBack();
      },
      error: (err: any) => {
        this.uploadingFile = false;
        this.snackbar.alertError(err?.error?.message ?? 'Bulk upload failed.');
      },
    });
  }

  // ─── Shared ──────────────────────────────────────────────────────────────

  onCancel(): void {
    const dirty = this.activeBranchType === BranchType.FLOAT
      ? this.floatForm.dirty
      : this.reconForm.dirty;

    if (dirty) {
      this.dialog.open(ConfirmDialogComponent, {
        disableClose: true, width: '520px', maxWidth: '90vw', panelClass: 'app-confirm-dialog',
        data: {
          title: 'Unsaved Changes',
          message: 'You have unsaved changes. If you leave now, your changes will be lost.',
          confirmText: 'Leave', cancelText: 'Stay',
        },
      }).afterClosed().subscribe((confirmed: boolean) => { if (confirmed) this.navigateBack(); });
    } else {
      this.navigateBack();
    }
  }

  private navigateBack(): void {
    this.router.navigate(['/admin/configurations/consolidated-branches']);
  }

  trackByIndex(i: number): number { return i; }
}
