import { Component, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormArray, FormBuilder, FormControl, FormGroup, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import {
  DayOfWeek,
  MisfirePolicy,
  ModuleTypeOption,
  ProceedPolicy,
  ReconDateMode,
  ReconSchedule,
  ReconScheduleRequest,
  ScheduleFrequency,
  ReconSchedulerService
} from '../recon-scheduler.service';

@Component({
  selector: 'app-add-recon-scheduler',
  standalone: false,
  templateUrl: './add-recon-scheduler.component.html',
  styleUrl: './add-recon-scheduler.component.sass',
})
export class AddReconSchedulerComponent implements OnInit, OnDestroy {
  readonly frequencyOptions = Object.values(ScheduleFrequency);
  readonly reconDateModes = Object.values(ReconDateMode);
  readonly proceedPolicies = Object.values(ProceedPolicy);
  readonly misfirePolicies = Object.values(MisfirePolicy);
  readonly daysOfWeek: DayOfWeek[] = [
    'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'
  ];
  moduleTypes: ModuleTypeOption[] = [];
  sessions: Array<{ id: number; sessionName: string }> = [];
  mainForm: FormGroup;
  isLoading = false;
  isLoadingModuleTypes = false;
  isEditMode = false;
  scheduleId: number | null = null;
  private readonly destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
    private service: ReconSchedulerService,
    private notifications: NotificationToastService
  ) {
    this.mainForm = this.fb.group({
      moduleTypeId: [null, Validators.required],
      sessionId: [null],
      frequency: [ScheduleFrequency.DAILY, Validators.required],
      timeOfDay: ['02:00', Validators.required],
      daysOfWeek: [[]],
      dayOfMonth: [null],
      lastDayOfMonth: [false],
      activeFrom: [''],
      activeUntil: [''],
      skipWeekends: [false],
      skipDatesArray: this.fb.array([]),
      reconDateMode: [ReconDateMode.PREVIOUS_DAY, Validators.required],
      rangeDays: [null],
      onFileMiss: [ProceedPolicy.FAIL, Validators.required],
      onDateMismatch: [ProceedPolicy.FAIL, Validators.required],
      recipientEmailsArray: this.fb.array([this.createEmailControl()], [this.emailArrayValidator()]),
      misfirePolicy: [MisfirePolicy.RUN_ONCE, Validators.required],
      misfireGraceMinutes: [60, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
      maxRetries: [2, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
      retryDelayMinutes: [15, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]]
    }, { validators: this.scheduleRulesValidator() });
  }

  ngOnInit(): void {
    this.mainForm.get('moduleTypeId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(moduleTypeId => this.updateSessions(moduleTypeId));
    this.mainForm.get('sessionId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.applySessionRules());
    this.mainForm.get('lastDayOfMonth')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(lastDayOfMonth => {
        if (lastDayOfMonth) {
          this.mainForm.get('dayOfMonth')?.setValue(null, { emitEvent: false });
        }
      });
    this.mainForm.get('skipWeekends')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(skipWeekends => {
        const dateMode = this.mainForm.get('reconDateMode');
        if (dateMode?.pristine) {
          dateMode.setValue(skipWeekends ? ReconDateMode.PREVIOUS_BUSINESS_DAY : ReconDateMode.PREVIOUS_DAY);
        }
      });

    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.isEditMode = Number.isFinite(id) && id > 0;
    this.scheduleId = this.isEditMode ? id : null;
    this.isLoadingModuleTypes = true;
    this.service.getModuleTypes().pipe(takeUntil(this.destroy$)).subscribe({
      next: moduleTypes => {
        this.moduleTypes = moduleTypes;
        this.isLoadingModuleTypes = false;
        if (this.scheduleId !== null) {
          this.loadSchedule(this.scheduleId);
        }
      },
      error: error => {
        this.isLoadingModuleTypes = false;
        this.notifications.alertError(error.error?.message || 'Failed to load module types');
      }
    });
  }

  private createEmailControl(): FormControl {
    return this.fb.control('', [Validators.required, Validators.email]);
  }

  private createDateControl(): FormControl {
    return this.fb.control('', [Validators.required]);
  }

  private emailArrayValidator(): ValidatorFn {
    return (formArray: AbstractControl): ValidationErrors | null => {
      const emailArray = formArray as FormArray;
      const validEmails = emailArray.controls.map(control => control.value?.trim())
        .filter(email => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
      
      if (validEmails.length === 0) {
        return { atLeastOneEmail: true };
      }

      const uniqueEmails = new Set(validEmails);
      if (uniqueEmails.size !== validEmails.length) {
        return { duplicateEmails: true };
      }

      if (validEmails.length > 50) {
        return { tooManyEmails: true };
      }

      return null;
    };
  }

  get recipientEmailsArray(): FormArray {
    return this.mainForm.get('recipientEmailsArray') as FormArray;
  }

  get skipDatesArray(): FormArray {
    return this.mainForm.get('skipDatesArray') as FormArray;
  }

  addRecipientEmail(): void {
    this.recipientEmailsArray.push(this.createEmailControl());
  }

  removeRecipientEmail(index: number): void {
    if (this.recipientEmailsArray.length > 1) {
      this.recipientEmailsArray.removeAt(index);
    }
  }

  addSkipDate(): void {
    this.skipDatesArray.push(this.createDateControl());
  }

  removeSkipDate(index: number): void {
    this.skipDatesArray.removeAt(index);
  }

  private scheduleRulesValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value;
      const errors: ValidationErrors = {};
      if (value.frequency === ScheduleFrequency.WEEKLY && !(value.daysOfWeek || []).length) {
        errors['daysOfWeekRequired'] = true;
      }
      if (value.frequency === ScheduleFrequency.MONTHLY) {
        const hasDay = value.dayOfMonth !== null && value.dayOfMonth !== '';
        const hasLastDay = value.lastDayOfMonth === true;
        if (hasDay === hasLastDay) {
          errors['monthlyDayChoice'] = true;
        }
      }
      if (value.reconDateMode === ReconDateMode.LAST_N_DAYS_RANGE && (!Number.isInteger(Number(value.rangeDays)) 
        || Number(value.rangeDays) < 1 || Number(value.rangeDays) > 31)) {
        errors['rangeDaysInvalid'] = true;
      }
      if (value.sessionId == null &&
          (value.skipWeekends || value.reconDateMode === ReconDateMode.PREVIOUS_BUSINESS_DAY)) {
        errors['sessionlessDateMode'] = true;
      }
      if (value.activeFrom && value.activeUntil && value.activeUntil < value.activeFrom) {
        errors['activeDateRange'] = true;
      }
      return Object.keys(errors).length ? errors : null;
    };
  }

  private parseList(value: string | string[] | null | undefined): string[] {
    if (Array.isArray(value)) {
      return value.map(item => String(item).trim()).filter(Boolean);
    }
    return (value || '').split(/[,;\n]/).map(item => item.trim()).filter(Boolean);
  }

  private updateSessions(moduleTypeId: number | null): void {
    const selected = this.moduleTypes.find(moduleType => Number(moduleType.id) === Number(moduleTypeId));
    this.sessions = selected?.sessions || [];
    if (!this.isEditMode) {
      this.mainForm.get('sessionId')?.setValue(null, { emitEvent: false });
    }
    this.applySessionRules();
  }

  private applySessionRules(): void {
    if (this.mainForm.get('sessionId')?.value != null) {
      return;
    }
    if (this.mainForm.get('skipWeekends')?.value) {
      this.mainForm.get('skipWeekends')?.setValue(false, { emitEvent: false });
    }
    if (this.mainForm.get('reconDateMode')?.value === ReconDateMode.PREVIOUS_BUSINESS_DAY) {
      this.mainForm.get('reconDateMode')?.setValue(ReconDateMode.PREVIOUS_DAY, { emitEvent: false });
    }
  }

  private loadSchedule(id: number): void {
    this.isLoading = true;
    this.service.getById(id).pipe(takeUntil(this.destroy$)).subscribe({
      next: (schedule: ReconSchedule) => {
        this.updateSessions(schedule.moduleTypeId);
        
        // Clear existing FormArrays
        this.recipientEmailsArray.clear();
        this.skipDatesArray.clear();

        // Populate recipient emails
        const emails = schedule.recipientEmails || [];
        if (emails.length > 0) {
          emails.forEach(email => {
            this.recipientEmailsArray.push(this.fb.control(email, [Validators.required, Validators.email]));
          });
        } else {
          this.recipientEmailsArray.push(this.createEmailControl());
        }

        // Populate skip dates
        const dates = schedule.skipDates || [];
        dates.forEach(date => {
          this.skipDatesArray.push(this.fb.control(date, [Validators.required]));
        });

        this.mainForm.patchValue({
          ...schedule,
          daysOfWeek: schedule.daysOfWeek || []
        });
        this.isLoading = false;
      },
      error: error => {
        this.isLoading = false;
        this.notifications.alertError(error.error?.message || 'Failed to load schedule');
      }
    });
  }

  onSubmit(): void {
    if (this.mainForm.invalid || this.isLoading) {
      this.mainForm.markAllAsTouched();
      return;
    }

    const value = this.mainForm.getRawValue();
    
    // Extract and clean recipient emails from FormArray
    const recipientEmails = this.recipientEmailsArray.controls.map(control => control.value?.trim())
      .filter(email => email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email));
    
    // Remove duplicates
    const uniqueEmails = Array.from(new Set(recipientEmails));

    // Extract and clean skip dates from FormArray
    const skipDates = this.skipDatesArray.controls.map(control => control.value?.trim()).filter(date => date);
    
    // Remove duplicates
    const uniqueDates = Array.from(new Set(skipDates));

    const request: ReconScheduleRequest = {
      moduleTypeId: Number(value.moduleTypeId),
      sessionId: value.sessionId === null || value.sessionId === '' ? null : Number(value.sessionId),
      frequency: value.frequency,
      timeOfDay: value.timeOfDay,
      daysOfWeek: value.frequency === ScheduleFrequency.WEEKLY ? value.daysOfWeek : [],
      dayOfMonth: value.frequency === ScheduleFrequency.MONTHLY && !value.lastDayOfMonth
        ? Number(value.dayOfMonth) : null,
      lastDayOfMonth: value.frequency === ScheduleFrequency.MONTHLY && value.lastDayOfMonth,
      activeFrom: value.activeFrom || null,
      activeUntil: value.activeUntil || null,
      skipWeekends: value.skipWeekends,
      skipDates: uniqueDates,
      reconDateMode: value.reconDateMode,
      rangeDays: value.reconDateMode === ReconDateMode.LAST_N_DAYS_RANGE ? Number(value.rangeDays) : null,
      onFileMiss: value.onFileMiss,
      onDateMismatch: value.onDateMismatch,
      recipientEmails: uniqueEmails,
      misfirePolicy: value.misfirePolicy,
      misfireGraceMinutes: Number(value.misfireGraceMinutes),
      maxRetries: Number(value.maxRetries),
      retryDelayMinutes: Number(value.retryDelayMinutes)
    };

    this.isLoading = true;
    const request$ = this.isEditMode
      ? this.service.update(this.scheduleId!, request)
      : this.service.create(request);
    request$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.notifications.alertSuccess(this.isEditMode ? 'Schedule updated successfully' : 'Schedule created successfully');
        this.router.navigate(['/admin/configurations/recon-scheduler']);
      },
      error: error => {
        this.isLoading = false;
        this.notifications.alertError(error.error?.message || 'Failed to save schedule');
      }
    });
  }

  onCancel(): void {
    if (!this.mainForm.dirty) {
      this.backToList();
      return;
    }
    this.dialog.open(ConfirmDialogComponent, {
      disableClose: true,
      width: '520px',
      maxWidth: '90vw',
      panelClass: 'app-confirm-dialog',
      data: {
        title: 'Unsaved Changes',
        message: 'You have unsaved changes. If you leave now, your changes will be lost.',
        confirmText: 'Leave',
        cancelText: 'Stay'
      }
    }).afterClosed().pipe(takeUntil(this.destroy$)).subscribe(confirmed => {
      if (confirmed) {
        this.backToList();
      }
    });
  }

  private backToList(): void {
    this.router.navigate(['/admin/configurations/recon-scheduler']);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
