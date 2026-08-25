import { Component, Inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { exhaustMap, finalize, of, Subject, switchMap, takeUntil } from 'rxjs';
import { ConfigshandlerService } from '../../glconfigs/services/configshandler.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatSelectChange } from '@angular/material/select';
import { DialogRef } from '@angular/cdk/dialog';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { ReconBranch } from '../recon-branch-service/recon-branch';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-manage-recon-branch',
  standalone: false,
  templateUrl: './manage-recon-branch.component.html',
  styleUrl: './manage-recon-branch.component.scss',
})
export class ManageReconBranchComponent {
  protected readonly permissionsReference = PermissionsReference
  isReadonly: boolean = false;
  isLoading: boolean = false;
  branchForm: FormGroup;
  gls: any[] = [];
  branch: any = null;
  filteredGLs: any[] = []
  selectedGLIds: Set<string> = new Set();
  isAllSelected = false;
  private destroy$ = new Subject<void>();
  loadingModuleTypes: boolean = false;
  loading: boolean = false;

  //Pagination
  page: number = 0
  size: number = 1000
  searchValue: string = ''
  sortBy: string = 'glName'
  direction: string = 'asc'

  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;
  showBulkUpload = false;
  currentUploadStep = 1;
  selectedFile: File | null = null;

  mode: 'create' | 'edit' | 'view' = 'create';

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private formBuilder: FormBuilder,
    private configService: ConfigshandlerService,
    private dialog: MatDialog,
    private snackbar: NotificationToastService,
    private reconBranchService: ReconBranch
  ) {
    this.branchForm = this.formBuilder.group({
      id: [null],
      name: ['', [Validators.required, Validators.maxLength(100)]],
      firstName: ['', [Validators.required, Validators.maxLength(50)]],
      lastName: ['', [Validators.required, Validators.maxLength(50)]],
      branchEmail: ['', [Validators.required, Validators.email, Validators.maxLength(100)]],
      branchCode: ['', [Validators.required, Validators.maxLength(10), Validators.pattern('^[0-9]+$')]],
      glMaintenanceIds: ['', [Validators.required]]
    });
  }


  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.mode = 'edit';
      this.loadBranchById(+id);
    } else {
      this.mode = 'create';
    }
    this.searchGLs();
  }

  loadBranchById(id: number): void {
    this.loading = true;
    this.reconBranchService.getReconBranchById(id).pipe(
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response: any) => {
        this.branch = response?.data ?? response;
        this.branchForm.patchValue({
          id: this.branch.id,
          name: this.branch.name,
          firstName: this.branch.firstName,
          lastName: this.branch.lastName,
          branchEmail: this.branch.branchEmail,
          branchCode: this.branch.branchCode,
          glMaintenanceIds: this.branch.glMaintenances.map((gl: any) => gl.id)
        });
        console.log("Patched Branch Form",this.branchForm)
        this.initializeGLSelection()
      },
      error: (err: any) => this.showError(err?.error?.message || 'Failed to load branch')
    });
  }

  searchGLs(searchTerm?: string) {
    let params = {
      page: this.page,
      size: this.size,
      sortBy: this.sortBy,
      direction: this.direction,
      searchValue: searchTerm ?? ''
    };


    this.isLoading = true;
    of(params).pipe(
      switchMap(p => this.configService.searchAllGlmaintenance(p)),
      finalize(() => this.isLoading = false)
    ).subscribe({
      next: (response: any) => {
        console.log("Response", response)
        this.gls = response?.data ?? [];
        this.filteredGLs = this.gls.filter(gl => gl.approvalStatus === 'APPROVED' && gl.status === true);
        this.initializeGLSelection()
      }
    });
  }

  initializeGLSelection() {
    if (!this.filteredGLs || !Array.isArray(this.filteredGLs) || !this.branch?.glMaintenanceIds) return;
    console.log("Initializing GL Selection")
    this.branch.glMaintenanceIds.forEach((glId: any) => {
      const matchingGL = this.filteredGLs.find(gl => gl.id === glId)

      if (matchingGL) {
        this.selectedGLIds.add(glId)
      }
    })
    this.branchForm.get('glMaintenanceIds')?.setValue(Array.from(this.selectedGLIds));
  }

  onGLSelectionChange(event: MatSelectChange) {
    const values: string[] = event.value;
    this.selectedGLIds = new Set(values);
    this.branchForm.get('glMaintenanceIds')?.setValue(values);
    this.isAllSelected = values.length === this.filteredGLs.length;
  }

  toggleSelectAll() {

    console.log("isAllSelected", this.isAllSelected);
    if (this.isAllSelected) {
      console.log("Deselecting....")
      // Deselect everything
      this.selectedGLIds.clear();
      this.branchForm.get('glMaintenanceIds')?.setValue([]);
      this.isAllSelected = false;
    } else {
      console.log("Selecting...")
      // Select all (ONLY real IDs)

      const allIds = this.filteredGLs.map(m => m.id);
      this.selectedGLIds = new Set(allIds);
      this.branchForm.get('glMaintenanceIds')?.setValue(allIds);
      this.isAllSelected = true;
    }
  }

  // Call this after backend returns new results while isAllSelected is true
  patchNewGLsIfAllSelected() {
    if (!this.isAllSelected) return;

    const allIds = this.filteredGLs.map(m => m.id);
    this.branchForm.get('glMaintenanceIds')?.setValue(allIds);
    this.selectedGLIds = new Set(allIds);
  }

  onPanelOpen(isOpen: boolean) {
    if (isOpen && this.isAllSelected) {
      this.patchNewGLsIfAllSelected();
    }
  }

  hasSelectedGLs(): boolean {
    return this.selectedGLIds.size > 0 || this.isAllSelected;
  }

  clearGLFilter() {
    this.branchForm.get('glMaintenanceIds')?.setValue([]);
    this.selectedGLIds.clear();
    this.isAllSelected = false;
  }


  toggleBulkUpload(): void { this.showBulkUpload = !this.showBulkUpload; }


  onFileSelected(event: any): void {
    const file = event.target.files[0];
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

  uploadBulkFile(): void {
    if (!this.selectedFile) return;
    this.uploadingFile = true;
    const formData = new FormData();
    formData.append('file', this.selectedFile);
    this.reconBranchService.importReconBranch(formData).pipe(takeUntil(this.destroy$)).subscribe({
      next: (res: any) => {
        this.uploadingFile = false;
        this.currentUploadStep = 3;
        this.snackbar.alertSuccess(res?.message || 'Upload successful');
        this.navigateBack();
      },
      error: (err: any) => {
        this.uploadingFile = false;
        this.showError(err?.error?.message || 'Bulk upload failed');
      },
    });
  }

  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.reconBranchService.downloadReconBranchesBulkUploadTemplate().pipe(takeUntil(this.destroy$)).subscribe({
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
        this.snackbar.alertSuccess('Template downloaded');
      },
      error: () => {
        this.downloadingTemplate = false;
        this.showError('Failed to download template');
      },
    });
  }


  onCancel(): void {
    if (this.branchForm.dirty) {
      const ref = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: '520px',
        maxWidth: '90vw',
        panelClass: 'app-confirm-dialog',
        data: {
          title: 'Unsaved Changes',
          message: 'You have unsaved changes. If you leave now, your changes will be lost.',
          confirmText: 'Leave',
          cancelText: 'Stay',
        },
      });
      ref.afterClosed().subscribe((confirmed: boolean) => {
        if (confirmed) this.navigateBack();
      });
    } else {
      this.navigateBack();
    }
  }

  private navigateBack(): void {
    this.router.navigate(['admin/configurations/recon-branch-maintenance']);
  }

  trackByIndex(index: number): number { return index; }

  private showError(message: string): void {
    this.snackbar.alertError(message);
  }

  onSubmit() {
    if (this.branchForm.invalid) return;
    const payload = this.branchForm.value;
    this.loading = true;
    const request$ = this.mode === 'edit'
      ? this.reconBranchService.updateReconBranch(payload)
      : this.reconBranchService.createReconBranch(payload);

    of(payload).pipe(
      exhaustMap(() => request$),
      finalize(() => this.loading = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: () => this.navigateBack(),
      error: (err: any) => this.showError(err?.error?.message || 'Something Went Wrong')
    });
  }
}
