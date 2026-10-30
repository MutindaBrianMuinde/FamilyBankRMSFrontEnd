import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ServiceService } from '../../services/service.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { finalize, Subject, takeUntil } from 'rxjs';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

interface GLMaintenance {
  id: number;
  glName: string;
  glNumber: string;
  currencyName: string;
  status: boolean;
}

interface Session {
  id: number;
  sessionName: string;
  sessionOrder: number;
}

interface Module {
  id: number;
  moduleName: string;
  processType: string;
  hasSessions: boolean;
  sessions: Session[];
  glMaintenances: GLMaintenance[];
}

interface RollbackRequest {
  moduleTypeId: number[];
  reconDate: string;
  startDate?: string;
  reason: string;
  sessionId?: number;
}

interface VerifyRollbackRequest {
  entityId: number;
  action: 'APPROVE' | 'REJECT';
  remarks: string;
  moduleTypeId: number;
  sessionId?: number;
}

type ActionType = 'ADD' | 'UPDATE' | 'APPROVE' | 'REJECT';

@Component({
  selector: 'app-add-rollback',
  standalone: false,
  templateUrl: './add-rollback.component.html',
  styleUrl: './add-rollback.component.sass'
})
export class AddRollbackComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;

  rollbackForm!: FormGroup;
  actionType!: ActionType;
  selectedRollback: any;

  loading = false;
  useDateRange = false;
  modules: Module[] = [];
  loadingReconDates = false;
  loadingModules = false;
  selectedModule: Module | null = null;
  availableReconDates: string[] = [];

  private destroy$ = new Subject<void>();
  maxDate = new Date().toISOString().split('T')[0];

  constructor(
    private dialogRef: MatDialogRef<AddRollbackComponent>,
    private notificationService: NotificationService,
    private fb: FormBuilder,
    private configService: ConfigshandlerService,
    private rollbackservice: ServiceService,
    private reconService: ReconService,
    @Inject(MAT_DIALOG_DATA) public dialogData: any
  ) {}

  ngOnInit(): void {
    this.actionType = this.dialogData.actionType;
    this.selectedRollback = this.dialogData.rollback;

    // Check if startDate exists to determine if date range should be enabled
    // This works for both ADD (when patching data) and UPDATE scenarios
    this.useDateRange = !!(this.selectedRollback?.startDate);

    this.rollbackForm = this.fb.group({
      id: [this.selectedRollback?.id],
      moduleTypeId: [this.selectedRollback?.moduleTypeId],
      reconDate: [this.selectedRollback?.reconDate],
      startDate: [this.selectedRollback?.startDate],
      reason: [this.selectedRollback?.reason],
      sessionId: [this.selectedRollback?.sessionId],
      remarks: ['']
    });

    // VALIDATIONS
    if (this.actionType === 'ADD') {
      this.rollbackForm.get('moduleTypeId')?.setValidators([Validators.required]);
      this.rollbackForm.get('reason')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    if (this.actionType === 'UPDATE') {
      this.rollbackForm.get('moduleTypeId')?.setValidators([Validators.required]);
      this.rollbackForm.get('reason')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    if (this.actionType === 'APPROVE' || this.actionType === 'REJECT') {
      this.rollbackForm.get('remarks')?.setValidators([Validators.required, Validators.maxLength(500)]);
    }

    this.rollbackForm.updateValueAndValidity();

    // PATCH DATA (IMPORTANT FOR VERIFY)
    if (this.dialogData?.rollback) {
      const data = this.dialogData.rollback;

      this.rollbackForm.patchValue({
        id: data.id,
        moduleTypeId: data.moduleTypeId,
        reconDate: data.reconDate,
        reason: data.reason,
        sessionId: data.sessionId ?? null,
        startDate: data.startDate || null // Ensure startDate is patched if it exists
      });

      // If startDate has a value, ensure useDateRange is true
      if (data.startDate) {
        this.useDateRange = true;
      }
    }

    // Update validators based on initial useDateRange state
    this.updateDateValidators();

    // Always load modules to get processType and other module details
    this.searchModuleTypes();

    // Subscribe to date changes for validation
    this.rollbackForm.get('startDate')?.valueChanges.subscribe(() => {
      this.validateDateRange();
    });

    this.rollbackForm.get('reconDate')?.valueChanges.subscribe(() => {
      this.validateDateRange();
    });
  }

  get showStartDate(): boolean {
    return this.rollbackForm.get('startDate')?.value;
  }

  get dialogTitle(): string {
    const actionTypeFormatted = this.actionType.charAt(0) + this.actionType.slice(1).toLowerCase();
    const processTypeFormatted = this.selectedModule?.processType 
      ? this.selectedModule.processType.charAt(0) + this.selectedModule.processType.slice(1).toLowerCase()
      : '';
    return `${actionTypeFormatted} ${processTypeFormatted} Rollback`;
  }

  get dialogDescription(): string {
    const actionTypeFormatted = this.actionType.toLowerCase();
    const processTypeFormatted = this.selectedModule?.processType 
      ? this.selectedModule.processType.toLowerCase()
      : '';
    return `Fill in the form below to ${actionTypeFormatted} ${processTypeFormatted} rollback`;
  }

  get actionTypeText(): string {
    if (this.actionType === 'APPROVE') {
      return 'Approval';
    }
    if (this.actionType === 'REJECT') {
      return 'Rejection';
    }
    const actionTypeFormatted = this.actionType.charAt(0) + this.actionType.slice(1).toLowerCase();
    return actionTypeFormatted;
  }

  get selectedModuleName(): string {
    return this.selectedModule?.moduleName || '';
  }

  get selectedSessionName(): string {
    const sessionId = this.rollbackForm.get('sessionId')?.value;
    return this.selectedModule?.sessions?.find(session => session.id === sessionId)?.sessionName || '';
  }

  get readableReconDate(): string {
    return this.toReadableDate(this.rollbackForm?.get('reconDate')?.value);
  }

  get readableStartDate(): string {
    return this.toReadableDate(this.rollbackForm?.get('startDate')?.value);
  }

  get maxStartDate(): string {
    const endDateValue = this.rollbackForm?.get('reconDate')?.value;
    if (!endDateValue) return this.maxDate;

    const parts = String(endDateValue).split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return this.maxDate;

    const dayBeforeEnd = new Date(parts[0], parts[1] - 1, parts[2]);
    dayBeforeEnd.setDate(dayBeforeEnd.getDate() - 1);

    const year = dayBeforeEnd.getFullYear();
    const month = String(dayBeforeEnd.getMonth() + 1).padStart(2, '0');
    const day = String(dayBeforeEnd.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  toReadableDate(value: string | null | undefined): string {
    if (!value) return '';

    const parts = String(value).split('-');
    if (parts.length !== 3) return '';

    const year = Number(parts[0]);
    const month = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (isNaN(year) || isNaN(month) || isNaN(day)) return '';

    const monthYear = new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      year: 'numeric'
    }).format(new Date(year, month, day));

    return `${day}${this.getOrdinalSuffix(day)} ${monthYear}`;
  }

  private getOrdinalSuffix(day: number): string {
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  }

  /**
   * A rollback range must contain at least two dates, so the start date must
   * be strictly earlier than the end date (reconDate).
   */
  private validateDateRange(): void {
    if (!this.useDateRange) return;

    const startDate = this.rollbackForm.get('startDate')?.value;
    const endDate = this.rollbackForm.get('reconDate')?.value;

    // Only validate if both dates are present
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);

      if (start >= end) {
        this.notificationService.alertError('Start date must be before the end date');
        this.rollbackForm.get('startDate')?.setValue(null, { emitEvent: false });
        this.rollbackForm.get('startDate')?.markAsTouched();
      }
    }
  }

  searchModuleTypes(searchTerm?: string) {
    this.loadingModules = true;

    const params = {
      page: 0,
      size: 1000,
      direction: 'asc',
      sortBy: 'moduleName',
      keyword: searchTerm ? searchTerm : ''
    };

    this.configService.searchAllModuleTypes(params).pipe(
      finalize(() => {
        this.loadingModules = false;
      }),
      takeUntil(this.destroy$))
    .subscribe({
      next: (res: any) => {
        this.modules = (res?.data || []).filter((m: any) => m.status === true).map((m: any) => ({
          id: m.id,
          moduleName: m.moduleName,
          processType: m.processType,
          hasSessions: m.hasSessions,
          sessions: m.sessions || [],
          glMaintenances: m.glMaintenances
        }));

        // For UPDATE/VERIFY actions, find and set the selected module
        if (this.selectedRollback?.moduleTypeId && this.actionType !== 'ADD') {
          this.selectedModule = this.modules.find(m => m.id === this.selectedRollback.moduleTypeId) || null;

          if (this.selectedModule) {
            if (this.selectedModule.hasSessions) {
              this.rollbackForm.get('sessionId')?.setValidators([Validators.required]);
            } else {
              this.rollbackForm.get('sessionId')?.clearValidators();
            }
            this.rollbackForm.get('sessionId')?.updateValueAndValidity();

            const isReconciliation = this.selectedModule?.processType?.toUpperCase() === 'RECONCILIATION';
            if (isReconciliation) {
              this.loadAvailableReconDatesForUpdate(this.selectedModule.id);
            } else {
              this.availableReconDates = [];
            }
          }
        }

        this.loading = false;
      },
      error: () => (this.loading = false)
    });
  }

  checkModulesOnClick() {
    if (this.modules.length === 0 && !this.loadingModules) {
      this.notificationService.alertError('No modules found');
    }
  }

  toggleDateMode(): void {
    this.useDateRange = !this.useDateRange;

    // Keep the latest completed reconciliation date prefilled when switching
    // between single-date and date-range rollback modes.
    this.rollbackForm.patchValue({
      reconDate: this.availableReconDates.at(-1) || '',
      startDate: '',
    });

    this.updateDateValidators();
  }

  private updateDateValidators(): void {
    const reconDate = this.rollbackForm.get('reconDate');
    const startDate = this.rollbackForm.get('startDate');

    if (this.useDateRange) {
      reconDate?.setValidators([Validators.required]);
      startDate?.setValidators([Validators.required]);
    } else {
      reconDate?.setValidators([Validators.required]);
      startDate?.clearValidators();
      startDate?.setValue(null);
    }

    reconDate?.updateValueAndValidity();
    startDate?.updateValueAndValidity();
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.modules.find(m => m.id === moduleId) || null;

    if (this.selectedModule?.hasSessions) {
      this.rollbackForm.get('sessionId')?.setValidators([Validators.required]);
    } else {
      this.rollbackForm.get('sessionId')?.clearValidators();
      this.rollbackForm.get('sessionId')?.setValue(null);
    }

    this.rollbackForm.get('sessionId')?.updateValueAndValidity();

    // Set validators and load data based on process type
    const isReconciliation = this.selectedModule?.processType?.toUpperCase() === 'RECONCILIATION';
    this.rollbackForm.get('reconDate')?.setValidators([Validators.required]);
    this.rollbackForm.get('reconDate')?.updateValueAndValidity();

    if (isReconciliation) {
      // Fetch available recon dates for completed reconciliations
      if (this.actionType === 'UPDATE') {
        this.loadAvailableReconDatesForUpdate(moduleId);
      } else {
        this.loadAvailableReconDates(moduleId);
      }
    } else {
      // Settlement process type - no need to load recon dates
      this.availableReconDates = [];
    }
  }

  private loadAvailableReconDates(moduleTypeId: number): void {
    this.loadingReconDates = true;
    this.reconService.getReconsByModuleType(0, 1000, moduleTypeId).pipe(
      finalize(() => {
        this.loadingReconDates = false;
      }),
      takeUntil(this.destroy$),
      ).subscribe({
      next: (res: any) => {
        const recons = res?.payload || [];
        const completedRecons = recons.filter((recon: any) => recon.status === 'COMPLETED');
        const uniqueDates = Array.from(
          new Set(completedRecons
            .map((recon: any) => recon.reconDate)
            .filter((date: string) => date !== null && date !== undefined && date !== '')
          )
        ).sort() as string[];

        const latestReconDate = uniqueDates.at(-1) || null;
        this.availableReconDates = latestReconDate ? [latestReconDate] : [];

        // New requests default to the latest completed reconciliation date.
        // Updates retain the date already stored on the rollback request.
        if (this.actionType !== 'UPDATE' || !this.selectedRollback?.reconDate) {
          this.rollbackForm.get('reconDate')?.setValue(latestReconDate);
        }
        this.rollbackForm.get('reconDate')?.updateValueAndValidity();
      },
      error: (err: any) => {
        console.error('Error loading recon dates:', err);
        this.availableReconDates = [];
      }
    });
  }

  private loadAvailableReconDatesForUpdate(moduleTypeId: number): void {
    this.loadingReconDates = true;
    this.reconService.getReconsByModuleType(0, 1000, moduleTypeId).pipe(
      finalize(() => {
        this.loadingReconDates = false;
      }),
      takeUntil(this.destroy$),
      ).subscribe({
      next: (res: any) => {
        const recons = res?.payload || [];
        const completedRecons = recons.filter((recon: any) => recon.status === 'COMPLETED');
        const uniqueDates = Array.from(
          new Set(completedRecons
            .map((recon: any) => recon.reconDate)
            .filter((date: string) => date !== null && date !== undefined && date !== '')
          )
        ).sort() as string[];

        this.availableReconDates = uniqueDates.length > 0 ? [uniqueDates[uniqueDates.length - 1]] : [];

        // Preserve the existing reconDate value for UPDATE action
        this.rollbackForm.get('reconDate')?.updateValueAndValidity();
      },
      error: (err: any) => {
        console.error('Error loading recon dates:', err);
        this.availableReconDates = [];
      }
    });
  }

  onSubmit(): void {
    if (this.rollbackForm.invalid) return;

    // Additional validation for date range
    if (this.useDateRange) {
      const startDate = this.rollbackForm.get('startDate')?.value;
      const endDate = this.rollbackForm.get('reconDate')?.value;

      if (startDate && endDate) {
        const start = new Date(startDate);
        const end = new Date(endDate);

        if (start >= end) {
          this.notificationService.alertError('Start date must be before the end date');
          this.rollbackForm.get('startDate')?.setValue(null);
          return;
        }
      }
    }

    const formValue = this.rollbackForm.value;

    // =========================
    // ADD / UPDATE
    // =========================
    if (this.actionType === 'ADD' || this.actionType === 'UPDATE') {
      const rollbackData: RollbackRequest = {
        moduleTypeId: formValue.moduleTypeId,
        reconDate: formValue.reconDate,
        startDate: this.useDateRange ? formValue.startDate : undefined,
        reason: formValue.reason,
        sessionId: formValue.sessionId
      };

      if (this.actionType === 'ADD') {
        const isReconciliation = this.selectedModule?.processType?.toUpperCase() === 'RECONCILIATION';
        const request$ = isReconciliation ? this.rollbackservice.createReconRollback(rollbackData)
          : this.rollbackservice.createSettlementRollback(rollbackData);
        this.handleRequest(request$);
      } else {
        const request$ = this.rollbackservice.updateRollback(formValue.id, rollbackData);
        this.handleRequest(request$);
      }
      return;
    }

    // =========================
    // VERIFY (APPROVE / REJECT)
    // =========================
    const verifyPayload: VerifyRollbackRequest = {
      entityId: formValue.id,
      action: this.actionType,
      remarks: formValue.remarks,
      moduleTypeId: this.selectedRollback.moduleTypeId
    };

    const isReconciliation = this.selectedModule?.processType?.toUpperCase() === 'RECONCILIATION';
    const request$ = isReconciliation ? this.rollbackservice.verifyReconRollback(verifyPayload)
      : this.rollbackservice.verifySettlementRollback(verifyPayload);

    this.handleRequest(request$);
  }

  private handleRequest(request$: any): void {
    this.loading = true;

    request$.subscribe({
      next: (res: any) => {
        this.notificationService.alertSuccess(res.message);
        this.dialogRef.close('success');
      },
      error: (err: any) => {
        this.loading = false;
        this.notificationService.alertError(err.error.message);
      }
    });
  }

  onClose(): void {
    this.dialogRef.close();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
