import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { DatabridgeService, EmailStub, OutputFormat, SourceType } from '../../databridge.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

@Component({
  standalone: false,
  selector: 'app-email-stub-dialog',
  templateUrl: './email-stub-dialog.component.html',
  styleUrls: ['./email-stub-dialog.component.scss'],
})
export class EmailStubDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  form: FormGroup;
  mode: 'add' | 'edit';
  isTesting = false;
  connectionTestResult: { success: boolean; message: string } | null = null;
  gls: any[] = [];
  fileConfigs: any[] = [];
  loadingGLs = false;
  loadingFiles = false;
  outputFormats: OutputFormat[] = ['CSV', 'TXT', 'XLSX'];
  sourceTypes: SourceType[] = ['SOURCE', 'DESTINATION', 'BRIDGE'];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { stub: EmailStub | null; mode: 'add' | 'edit' },
    private dialogRef: MatDialogRef<EmailStubDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private configSvc: ConfigshandlerService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const s = data.stub;
    this.form = this.fb.group({
      name: [s?.name ?? '', [Validators.required, Validators.minLength(3)]],
      description: [s?.description ?? ''],
      glMaintenanceId: [s?.glMaintenanceId ?? null, Validators.required],
      fileConfigId: [s?.fileConfigId ?? null, Validators.required],
      sourceType: [s?.sourceType ?? 'SOURCE', Validators.required],
      outputFormat: [s?.outputFormat ?? 'XLSX', Validators.required],
      host: [s?.host ?? '', Validators.required],
      port: [s?.port ?? 993, [Validators.required, Validators.min(1)]],
      protocol: [s?.protocol ?? 'IMAP', Validators.required],
      username: [s?.username ?? '', [Validators.required, Validators.email]],
      password: [''],
      useSSL: [s?.useSSL ?? true],
      mailbox: [s?.mailbox ?? 'INBOX', Validators.required],
      subjectFilter: [s?.subjectFilter ?? ''],
      senderFilter: [s?.senderFilter ?? ''],
      attachmentPattern: [s?.attachmentPattern ?? '*.xlsx'],
      markAsRead: [s?.markAsRead ?? true],
      deleteAfterPull: [s?.deleteAfterPull ?? false],
    });
  }

  ngOnInit(): void {
    this.loadGLs();
    this.loadFileConfigs();
    // Auto-set port based on protocol
    this.form.get('protocol')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(proto => {
      const portMap: Record<string, number> = { IMAP: 993, POP3: 995, EXCHANGE: 443 };
      if (!this.data.stub) this.form.patchValue({ port: portMap[proto] ?? 993 });
    });
  }

  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  loadGLs(): void {
    this.loadingGLs = true;
    this.configSvc.getGLAccountsByApprovalStatus('APPROVED', 0, 1000, 'glName', 'asc')
      .pipe(takeUntil(this.destroy$)).subscribe({
        next: (res: any) => { this.gls = res.result?.data || res.result?.content || res || []; this.loadingGLs = false; },
        error: () => this.loadingGLs = false,
      });
  }

  loadFileConfigs(): void {
    this.loadingFiles = true;
    this.configSvc.getAllFileConfigurations(0, 1000, 'fileName', 'asc')
      .pipe(takeUntil(this.destroy$)).subscribe({
        next: (res: any) => { this.fileConfigs = res.result?.data || res.result?.content || res || []; this.loadingFiles = false; },
        error: () => this.loadingFiles = false,
      });
  }

  onTestConnection(): void {
    this.isTesting = true;
    this.connectionTestResult = null;
    this.svc.testConnection('new').pipe(takeUntil(this.destroy$)).subscribe({
      next: (res) => { this.connectionTestResult = res; this.isTesting = false; },
      error: () => { this.connectionTestResult = { success: false, message: 'Connection failed' }; this.isTesting = false; },
    });
  }

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const glRecord = this.gls.find(g => g.id === this.form.value.glMaintenanceId);
    const fileRecord = this.fileConfigs.find(f => f.id === this.form.value.fileConfigId);
    this.dialogRef.close({ ...this.form.value, stubType: 'EMAIL', glName: glRecord?.glName, fileConfigName: fileRecord?.fileName });
  }

  onCancel(): void { this.dialogRef.close(null); }
  isInvalid(f: string): boolean { const c = this.form.get(f); return !!(c?.invalid && c?.touched); }
}
