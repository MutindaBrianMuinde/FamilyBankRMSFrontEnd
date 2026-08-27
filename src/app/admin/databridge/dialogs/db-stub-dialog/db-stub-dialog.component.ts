import { Component, Inject, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { DatabridgeService, DbStub, DbEngine, OutputFormat, SourceType } from '../../databridge.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

@Component({
  standalone: false,
  selector: 'app-db-stub-dialog',
  templateUrl: './db-stub-dialog.component.html',
  styleUrls: ['./db-stub-dialog.component.scss'],
})
export class DbStubDialogComponent implements OnInit, OnDestroy {

  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: 'add' | 'edit';
  isLoading = false;
  isTesting = false;
  connectionTestResult: { success: boolean; message: string; durationMs?: number } | null = null;

  gls: any[] = [];
  fileConfigs: any[] = [];
  loadingGLs = false;
  loadingFiles = false;

  dbEngines: { value: DbEngine; label: string; defaultPort: number }[] = [
    { value: 'POSTGRESQL', label: 'PostgreSQL', defaultPort: 5432 },
    { value: 'MYSQL', label: 'MySQL', defaultPort: 3306 },
    { value: 'MSSQL', label: 'Microsoft SQL Server', defaultPort: 1433 },
    { value: 'ORACLE', label: 'Oracle', defaultPort: 1521 },
    { value: 'MONGODB', label: 'MongoDB', defaultPort: 27017 },
  ];

  outputFormats: OutputFormat[] = ['CSV', 'TXT', 'XLSX'];
  sourceTypes: SourceType[] = ['SOURCE', 'DESTINATION', 'BRIDGE'];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: { stub: DbStub | null; mode: 'add' | 'edit' },
    private dialogRef: MatDialogRef<DbStubDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private configSvc: ConfigshandlerService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    this.form = this.fb.group({
      name: [data.stub?.name ?? '', [Validators.required, Validators.minLength(3)]],
      description: [data.stub?.description ?? ''],
      glMaintenanceId: [data.stub?.glMaintenanceId ?? null, Validators.required],
      fileConfigId: [data.stub?.fileConfigId ?? null, Validators.required],
      sourceType: [data.stub?.sourceType ?? 'SOURCE', Validators.required],
      outputFormat: [data.stub?.outputFormat ?? 'CSV', Validators.required],
      dbEngine: [data.stub?.dbEngine ?? 'POSTGRESQL', Validators.required],
      host: [data.stub?.host ?? '', Validators.required],
      port: [data.stub?.port ?? 5432, [Validators.required, Validators.min(1), Validators.max(65535)]],
      databaseName: [data.stub?.databaseName ?? '', Validators.required],
      schema: [data.stub?.schema ?? ''],
      username: [data.stub?.username ?? '', Validators.required],
      password: [''],  // write-only — never pre-populated
      connectionTimeout: [data.stub?.connectionTimeout ?? 30, [Validators.required, Validators.min(5)]],
      queryTimeout: [data.stub?.queryTimeout ?? 120, [Validators.required, Validators.min(5)]],
      useSSL: [data.stub?.useSSL ?? true],
    });
  }

  ngOnInit(): void {
    this.loadGLs();
    this.loadFileConfigs();

    // Auto-update port when engine changes
    this.form.get('dbEngine')?.valueChanges.pipe(takeUntil(this.destroy$)).subscribe((engine: DbEngine) => {
      const found = this.dbEngines.find(e => e.value === engine);
      if (found && !this.data.stub) {
        this.form.patchValue({ port: found.defaultPort });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadGLs(): void {
    this.loadingGLs = true;
    this.configSvc.getGLAccountsByApprovalStatus('APPROVED', 0, 1000, 'glName', 'asc')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.gls = res.result?.data || res.result?.content || res || [];
          this.loadingGLs = false;
        },
        error: () => { this.loadingGLs = false; },
      });
  }

  loadFileConfigs(): void {
    this.loadingFiles = true;
    this.configSvc.getAllFileConfigurations(0, 1000, 'fileName', 'asc')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.fileConfigs = res.result?.data || res.result?.content || res || [];
          this.loadingFiles = false;
        },
        error: () => { this.loadingFiles = false; },
      });
  }

  onTestConnection(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isTesting = true;
    this.connectionTestResult = null;
    // For add mode we test against form values via a mock
    this.svc.testConnection(this.data.stub?.id ?? 'new')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.connectionTestResult = res;
          this.isTesting = false;
          if (res.success) {
            this.toast.alertSuccess(`Connected in ${res.durationMs}ms`);
          } else {
            this.toast.alertError(res.message);
          }
        },
        error: () => {
          this.connectionTestResult = { success: false, message: 'Connection failed' };
          this.isTesting = false;
        },
      });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const glRecord = this.gls.find(g => g.id === this.form.value.glMaintenanceId);
    const fileRecord = this.fileConfigs.find(f => f.id === this.form.value.fileConfigId);
    const result: Partial<DbStub> = {
      ...this.form.value,
      stubType: 'DATABASE',
      glName: glRecord?.glName,
      fileConfigName: fileRecord?.fileName,
    };
    // Don't send empty password on edit
    if (this.mode === 'edit' && !result.password) {
      delete result.password;
    }
    this.dialogRef.close(result);
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }

  isInvalid(field: string): boolean {
    const ctrl = this.form.get(field);
    return !!(ctrl?.invalid && ctrl?.touched);
  }
}
