import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import {
  DatabridgeService,
  SchedulerConfig,
  DataStub,
  TriggerMode,
  BackoffPolicy,
  OutputFormat,
} from '../../databridge.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

@Component({
  standalone: false,
  selector: 'app-add-scheduler-dialog',
  templateUrl: './add-scheduler-dialog.component.html',
  styleUrls: ['./add-scheduler-dialog.component.scss'],
})
export class AddSchedulerDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: 'add' | 'edit';
  stubs: DataStub[] = [];
  loadingStubs = false;
  outputFormats: OutputFormat[] = ['CSV', 'TXT', 'XLSX'];
  backoffPolicies: BackoffPolicy[] = ['FIXED', 'LINEAR', 'EXPONENTIAL'];

  commonCrons = [
    { label: 'Every day at 11:30 PM', value: '0 30 23 * * ?' },
    { label: 'Every day at midnight', value: '0 0 0 * * ?' },
    { label: 'Every day at 6 AM', value: '0 0 6 * * ?' },
    { label: 'Every hour', value: '0 0 * * * ?' },
    { label: 'Every 30 minutes', value: '0 0/30 * * * ?' },
  ];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { scheduler: SchedulerConfig | null; mode: 'add' | 'edit' },
    private dialogRef: MatDialogRef<AddSchedulerDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const s = data.scheduler;
    this.form = this.fb.group({
      name: [s?.name ?? '', [Validators.required, Validators.minLength(3)]],
      stubId: [s?.stubId ?? '', Validators.required],
      triggerMode: [s?.triggerMode ?? 'CRON', Validators.required],
      cronExpression: [s?.cronExpression ?? '0 30 23 * * ?'],
      intervalMinutes: [s?.intervalMinutes ?? 15, [Validators.min(1)]],
      stagingPath: [s?.stagingPath ?? '/data/staging/', Validators.required],
      outputFormat: [s?.outputFormat ?? 'CSV', Validators.required],
      enabled: [s?.enabled ?? true],
      maxRetries: [s?.maxRetries ?? 3, [Validators.required, Validators.min(0)]],
      backoffPolicy: [s?.backoffPolicy ?? 'EXPONENTIAL', Validators.required],
      backoffDelaySeconds: [s?.backoffDelaySeconds ?? 60, [Validators.required, Validators.min(5)]],
      escalationEmails: this.fb.array(
        (s?.escalationEmails ?? ['']).map(e => this.fb.control(e, Validators.email))
      ),
    });
  }

  ngOnInit(): void { this.loadStubs(); }
  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  loadStubs(): void {
    this.loadingStubs = true;
    this.svc.getStubs().pipe(takeUntil(this.destroy$)).subscribe({
      next: (stubs) => { this.stubs = stubs; this.loadingStubs = false; },
      error: () => this.loadingStubs = false,
    });
  }

  get isCron(): boolean { return this.form.get('triggerMode')?.value === 'CRON'; }
  get isInterval(): boolean { return this.form.get('triggerMode')?.value === 'INTERVAL'; }
  get escalationEmails(): FormArray { return this.form.get('escalationEmails') as FormArray; }

  addEmail(): void { this.escalationEmails.push(this.fb.control('', Validators.email)); }
  removeEmail(i: number): void { this.escalationEmails.removeAt(i); }

  setCron(value: string): void { this.form.patchValue({ cronExpression: value }); }

  getStubIcon(stub: DataStub): string {
    const map: Record<string, string> = { DATABASE: 'storage', SFTP: 'folder_open', EMAIL: 'mail_outline', API: 'api' };
    return map[stub.stubType] ?? 'device_hub';
  }

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const stub = this.stubs.find(s => s.id === this.form.value.stubId);
    this.dialogRef.close({
      ...this.form.value,
      stubName: stub?.name,
      stubType: stub?.stubType,
      glName: stub?.glName,
      escalationEmails: this.escalationEmails.value.filter((e: string) => e?.trim()),
    });
  }

  onCancel(): void { this.dialogRef.close(null); }
  isInvalid(f: string): boolean { const c = this.form.get(f); return !!(c?.invalid && c?.touched); }
}
