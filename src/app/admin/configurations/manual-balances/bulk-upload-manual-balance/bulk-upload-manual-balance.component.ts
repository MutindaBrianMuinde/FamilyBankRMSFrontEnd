import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from '../../glconfigs/services/configshandler.service';
import {
  ManualBalancesService,
  ManualBalanceUploadSummary,
} from '../../manual-balances.service';
import { MatchingConfigurationsService } from '../../matching-configurations.service';

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

@Component({
  selector: 'app-bulk-upload-manual-balance',
  standalone: false,
  templateUrl: './bulk-upload-manual-balance.component.html',
  styleUrls: ['./bulk-upload-manual-balance.component.sass'],
})
export class BulkUploadManualBalanceComponent implements OnInit, OnDestroy {
  form: FormGroup;

  moduleTypes: LookupItem[] = [];
  glAccounts: LookupItem[] = [];
  selectedModule: LookupItem | null = null;
  loadingModuleTypes = false;
  loadingGlAccounts = false;

  selectedFile: File | null = null;
  loading = false;
  saveToDb = false;
  testPassed = false;
  testResultMessage = '';
  testResultIsError = false;
  downloadingTemplate = false;

  summary: ManualBalanceUploadSummary | null = null;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private manualBalancesService: ManualBalancesService,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService,
    private matchingService: MatchingConfigurationsService,
    private router: Router,
    private route: ActivatedRoute,
  ) {
    this.form = this.fb.group({
      moduleTypeId: [null, Validators.required],
      glMaintenanceId: [null, Validators.required],
    });
  }

  ngOnInit(): void {
    this.loadModuleTypes();
    this.form.get('moduleTypeId')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((moduleTypeId: number) => {
      this.form.patchValue({ glMaintenanceId: null }, { emitEvent: false });
      this.glAccounts = [];
      this.resetUploadState();

      if (moduleTypeId) {
        this.loadGlAccountsByModuleType(moduleTypeId);
      }
    });
    this.loadGLAccounts();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadModuleTypes(searchTerm?: string): void {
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
        next: (res: any) => {
          this.moduleTypes = (res?.data || []).filter((m: any) => m.status === true && m.processType === 'RECONCILIATION').map((m: any) => ({
            id: m.id,
            name: m.moduleName,
          }));

          this.loading = false;
        },
        error: () => this.notificationService.alertError('Failed to load module types'),
      });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.moduleTypes.find(m => m.id === moduleId) || null;
  }

  private loadGlAccountsByModuleType(moduleTypeId: number): void {
    this.loadingGlAccounts = true;
    this.configService
      .getGLAccountsByModuleType(moduleTypeId)
      .pipe(
        finalize(() => (this.loadingGlAccounts = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response?.result || response || [];
          this.glAccounts = Array.isArray(data)
            ? data
                .filter((item: any) => item.status === true)
                .map((item: any) => ({
                  id: item.id,
                  name: item.glName,
                  code: item.glNumber,
                }))
            : [];
        },
        error: () => {
          this.glAccounts = [];
          this.notificationService.alertError('Failed to load GL accounts for selected module type');
        },
      });
  }

  private loadGLAccounts(): void {
    this.loadingGlAccounts = true;
    this.matchingService.getAllGlMaintenances(0, 1000, 'glName', 'asc')
      .pipe(
        finalize(() => (this.loadingGlAccounts = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response) => {
          const data = response || [];
          this.glAccounts = Array.isArray(data)
            ? data
            .filter((item: any) => item.status === true) 
            .map((item: any) => ({
              id: item.id,
              name: item.glName,
              code: item.glNumber,
            }))
            : [];
        },
        error: (error) => {
          console.error("Error loading GL accounts:", error);
          this.notificationService.alertError("Failed to load GL accounts");
        },
      });
  }

  checkGlAccountsOnClick(): void {
    if (this.glAccounts.length === 0) {
      this.notificationService.alertError('No GL accounts found for this module type');
    }
  }

  onFileSelected(event: any): void {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    const allowedExtensions = ['.xls', '.xlsx'];
    const fileExtension = file.name.substring(file.name.lastIndexOf('.')).toLowerCase();

    if (!allowedExtensions.includes(fileExtension)) {
      this.notificationService.alertError('Please select a valid Excel file (.xls or .xlsx)');
      event.target.value = '';
      this.selectedFile = null;
      return;
    }

    this.selectedFile = file;
    this.testPassed = false;
    this.testResultMessage = '';
    this.testResultIsError = false;
    this.summary = null;
  }

  clearFile(fileInput: HTMLInputElement): void {
    fileInput.value = '';
    this.resetUploadState();
  }

  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.manualBalancesService.downloadManualBalanceBulkUploadTemplate().subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'manual_balance_bulk_upload_template.xlsx';
        link.click();
        window.URL.revokeObjectURL(url);
        this.downloadingTemplate = false;
      },
      error: () => {
        this.downloadingTemplate = false;
        this.notificationService.alertError('Failed to download template');
      },
    });
  }

  onTest(): void {
    if (!this.form.valid || !this.selectedFile) {
      this.form.markAllAsTouched();
      this.notificationService.alertError('Please select a module type, GL account and file');
      return;
    }

    this.loading = true;
    this.saveToDb = false;

    const { moduleTypeId, glMaintenanceId } = this.form.value;

    this.manualBalancesService.bulkUploadManualBalances(moduleTypeId, glMaintenanceId, false, this.selectedFile).subscribe({
      next: (summary) => {
        this.loading = false;
        this.testPassed = true;
        this.summary = summary;
        this.testResultMessage = summary.message;
        this.testResultIsError = false;
        this.notificationService.alertSuccess(summary.message);
      },
      error: (error) => {
        this.loading = false;
        this.testPassed = false;
        const errorMessage =
          error?.error?.message || error?.message || 'Test failed. Please check your file and try again.';
        this.testResultMessage = errorMessage;
        this.testResultIsError = true;
        this.notificationService.alertError(errorMessage);
      },
    });
  }

  onSubmit(): void {
    if (!this.form.valid || !this.selectedFile || !this.testPassed) {
      this.notificationService.alertError('Please run a test before submitting');
      return;
    }

    this.loading = true;
    this.saveToDb = true;

    const { moduleTypeId, glMaintenanceId } = this.form.value;

    this.manualBalancesService.bulkUploadManualBalances(moduleTypeId, glMaintenanceId, true, this.selectedFile).subscribe({
      next: (summary) => {
        this.loading = false;
        this.summary = summary;
        this.testResultMessage = summary.message;
        this.testResultIsError = false;
        this.notificationService.alertSuccess(summary.message);
        this.selectedFile = null;
        this.testPassed = false;
      },
      error: (error) => {
        this.loading = false;
        const errorMessage =
          error?.error?.message || error?.message || 'Failed to upload manual balances';
        this.testResultMessage = errorMessage;
        this.testResultIsError = true;
        this.notificationService.alertError(errorMessage);
      },
    });
  }

  onCancel(): void {
    this.router.navigate(['..'], { relativeTo: this.route });
  }

  private resetUploadState(): void {
    this.selectedFile = null;
    this.testPassed = false;
    this.testResultMessage = '';
    this.testResultIsError = false;
    this.summary = null;
  }
}
