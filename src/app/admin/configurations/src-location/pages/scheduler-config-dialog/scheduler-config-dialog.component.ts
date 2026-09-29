import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { AbstractControl, FormGroup, UntypedFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { finalize, takeUntil } from 'rxjs/operators';
import { ConfigshandlerService } from '../../../glconfigs/services/configshandler.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

export interface SchedulerConfigDialogData {
  sourceLocationId: number;
  sourceType: string;
  reconFileConfigName?: string;
  existingSchedulerId?: number;
}

export interface RegexPreset {
  label: string;
  pattern: string;
}

function regexValidator(control: AbstractControl): ValidationErrors | null {
  const v = control.value;
  if (!v) return null;
  try {
    new RegExp(v);
    return null;
  } catch {
    return { invalidRegex: true };
  }
}

@Component({
  selector: 'app-scheduler-config-dialog',
  standalone: false,
  templateUrl: './scheduler-config-dialog.component.html',
  styleUrls: ['./scheduler-config-dialog.component.scss'],
})
export class SchedulerConfigDialogComponent implements OnInit, OnDestroy {
  form: FormGroup;
  isLoading = false;
  isEditMode = false;

  // Backend-driven state
  sourceLocation: any = null;
  regexPresets: RegexPreset[] = [];
  schedulerEnabled = true;
  timezones: string[] = [];

  // Test connection state
  testing = false;
  connectionStatus: 'idle' | 'ok' | 'failed' = 'idle';

  frequencyOptions = [
    { value: 'HOURLY', label: 'Hourly' },
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'MONTHLY', label: 'Monthly' },
  ];

  scheduleTypeOptions = ['EMAIL', 'SFTP', 'API', 'LOCAL', 'DATABASE'];

  private destroy$ = new Subject<void>();

  constructor(
    private fb: UntypedFormBuilder,
    public dialogRef: MatDialogRef<SchedulerConfigDialogComponent>,
    private configService: ConfigshandlerService,
    private notification: NotificationToastService,
    @Inject(MAT_DIALOG_DATA) public data: SchedulerConfigDialogData,
  ) { }

  ngOnInit(): void {
    this.buildTimezones();
    this.buildForm();

    if (this.data.sourceType) {
      this.form.patchValue({ scheduleType: this.data.sourceType });
    }

    this.loadSourceLocation();
    this.loadRegexPresets();

    if (this.data.existingSchedulerId) {
      this.isEditMode = true;
      this.loadExisting(this.data.existingSchedulerId);
    } else {
      this.discoverExistingScheduler();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ---------- Getters used by the template ----------

  /** Edit the field names here to match your source-location DTO. */
  get sourceLocationLabel(): string {
    const s = this.sourceLocation;
    if (!s) return '';
    return s.name || s.host || s.path || '';
  }

  get regexValue(): string {
    return this.form.get('customRegex')?.value ?? '';
  }

  get regexState(): 'empty' | 'valid' | 'invalid' {
    if (!this.regexValue) return 'empty';
    return this.form.get('customRegex')?.hasError('invalidRegex') ? 'invalid' : 'valid';
  }

  get runSummary(): string {
    const { frequency, inputTime, timezone } = this.form.value;
    const time = inputTime || '00:00';
    switch (frequency) {
      case 'HOURLY': return `Every hour${inputTime ? ` at :${time.split(':')[1]}` : ''}`;
      case 'DAILY': return `Every day at ${time} (${timezone})`;
      case 'WEEKLY': return `Every week at ${time} (${timezone})`;
      case 'MONTHLY': return `Every month at ${time} (${timezone})`;
      default: return '';
    }
  }

  // ---------- Setup ----------

  private buildTimezones(): void {
    const intl: any = Intl;
    const list: string[] =
      typeof intl.supportedValuesOf === 'function' ? intl.supportedValuesOf('timeZone') : ['UTC'];
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    this.timezones = list.includes(browserTz) ? list : [browserTz, ...list];
  }

  private buildForm(): void {
    this.form = this.fb.group({
      scheduleType: ['', Validators.required],
      frequency: ['DAILY', Validators.required],
      inputTime: [''],
      timezone: [Intl.DateTimeFormat().resolvedOptions().timeZone, Validators.required],
      customRegex: ['', regexValidator],
      notifyOnFailure: [true],
    });
  }

  private applyScheduler(d: any): void {
    this.schedulerEnabled = d.enabled ?? true;
    this.form.patchValue({
      scheduleType: d.scheduleType,
      frequency: d.frequency,
      inputTime: d.inputTime,
      timezone: d.timezone || this.form.value.timezone,
      customRegex: d.customRegex ?? '',
      notifyOnFailure: d.notifyOnFailure ?? true,
    });
  }

  // ---------- Backend calls ----------

  private loadSourceLocation(): void {
    // Source location context is already passed via dialog data — no extra call needed.
  }

  private loadRegexPresets(): void {
    this.configService.getRegexPresets(this.data.sourceLocationId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => (this.regexPresets = res.result ?? res ?? []),
        error: () => (this.regexPresets = []),
      });
  }

  private loadExisting(id: number): void {
    this.isLoading = true;
    this.configService.getSchedulerConfigById(id)
      .pipe(finalize(() => (this.isLoading = false)), takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => this.applyScheduler(res.result ?? res),
        error: () => this.notification.alertError('Could not load existing scheduler.'),
      });
  }

  private discoverExistingScheduler(): void {
    this.configService.getSchedulerConfigBySourceId(this.data.sourceLocationId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          // API returns { result: { data: [...] } }
          const list: any[] = res?.result?.data ?? res?.data ?? (Array.isArray(res) ? res : []);
          const first = list[0];
          if (first?.id) {
            this.isEditMode = true;
            this.data = { ...this.data, existingSchedulerId: first.id };
            this.applyScheduler(first);
          }
        },
        error: () => { /* no scheduler found — stay in create mode */ },
      });
  }

  // ---------- Actions ----------

  setFrequency(value: string): void {
    this.form.patchValue({ frequency: value });
    this.form.get('frequency')?.markAsTouched();
  }

  setRegex(pattern: string): void {
    this.form.patchValue({ customRegex: pattern });
    this.form.get('customRegex')?.markAsDirty();
  }

  testConnection(): void {
    this.testing = true;
    this.connectionStatus = 'idle';
    this.configService.testSourceConnection(this.data.sourceLocationId)
      .pipe(finalize(() => (this.testing = false)), takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.connectionStatus = 'ok';
          this.notification.alertSuccess('Connection successful.');
        },
        error: (err: any) => {
          this.connectionStatus = 'failed';
          this.notification.alertError(err.error?.message ?? 'Connection failed.');
        },
      });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isLoading = true;

    const payload = {
      ...this.form.value,
      sourceLocationId: this.data.sourceLocationId,
      enabled: true,
    };

    const request$ = this.isEditMode && this.data.existingSchedulerId
      ? this.configService.updateSchedulerConfig(this.data.existingSchedulerId, payload)
      : this.configService.createSchedulerConfig(payload);

    request$
      .pipe(finalize(() => (this.isLoading = false)), takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.notification.alertSuccess(
            this.isEditMode ? 'Scheduler updated successfully.' : 'Scheduler created successfully.',
          );
          this.dialogRef.close({ saved: true });
        },
        error: (err: any) =>
          this.notification.alertError(err.error?.message ?? 'Failed to save scheduler.'),
      });
  }

  onSkip(): void {
    this.dialogRef.close({ saved: false });
  }
}