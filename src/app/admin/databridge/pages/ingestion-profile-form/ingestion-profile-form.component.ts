import { Component, OnInit, OnDestroy, ViewChild, ElementRef, AfterViewInit } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators, AbstractControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import {
  DatabridgeService,
  IngestionProfile,
  DataStub,
  ProfileType,
  StubType,
  SourceType,
  OutputFormat,
  QueryRunResult,
  ProfileParameter,
  KeyValuePair,
} from '../../databridge.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

@Component({
  standalone: false,
  selector: 'app-ingestion-profile-form',
  templateUrl: './ingestion-profile-form.component.html',
  styleUrls: ['./ingestion-profile-form.component.scss'],
})
export class IngestionProfileFormComponent implements OnInit, OnDestroy, AfterViewInit {
  private destroy$ = new Subject<void>();
  private observer?: IntersectionObserver;

  @ViewChild('scrollContainer') scrollContainerRef!: ElementRef<HTMLElement>;
  activeSection = 'sec-identity';
  readonly sections = ['sec-identity', 'sec-pull-config', 'sec-output'];

  mode: 'add' | 'edit' = 'add';
  profileId: string | null = null;
  saving = false;
  loading = false;

  form!: FormGroup;
  stubs: DataStub[] = [];
  loadingStubs = false;

  // SQL test run
  isRunning = false;
  runResult: QueryRunResult | null = null;
  runError: string | null = null;
  testParamValues: Record<string, string> = {};
  showTestParams = false;
  resultCurrentPage = 0;
  readonly resultPageSize = 10;

  readonly sourceTypes: SourceType[] = ['SOURCE', 'DESTINATION', 'BRIDGE'];
  readonly outputFormats: OutputFormat[] = ['CSV', 'TXT', 'XLSX', 'JSON'];
  readonly paramTypes = ['DATE', 'DATE_RANGE', 'STRING', 'NUMBER', 'GL_CODE'];

  readonly profileTypeOptions: { value: ProfileType; label: string; icon: string; desc: string; stubs: StubType[] }[] = [
    { value: 'SQL_QUERY',  label: 'SQL Query',   icon: 'terminal',     desc: 'Write and execute SQL against a database stub', stubs: ['DATABASE'] },
    { value: 'FILE_PULL',  label: 'File Pull',   icon: 'folder_open',  desc: 'Pull files from an SFTP / FTP server',           stubs: ['SFTP'] },
    { value: 'API_CALL',   label: 'API Call',    icon: 'api',          desc: 'Fetch data from a REST API endpoint',            stubs: ['API'] },
    { value: 'EMAIL_PULL', label: 'Email Pull',  icon: 'mail_outline', desc: 'Download email attachments via IMAP / Graph',    stubs: ['EMAIL'] },
  ];

  readonly httpMethods = ['GET', 'POST', 'PUT', 'PATCH'];
  readonly postDownloadActions = ['LEAVE', 'DELETE', 'ARCHIVE'];

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private svc: DatabridgeService,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.profileId = this.route.snapshot.paramMap.get('id');
    this.mode = this.profileId ? 'edit' : 'add';
    this.buildForm(null);
    this.loadStubs();
    if (this.mode === 'edit') this.loadProfile();

    // When stub changes, auto-set profileType based on stub type
    this.form.get('stubId')!.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(id => {
      const stub = this.stubs.find(s => s.id === id);
      if (stub) {
        const typeMap: Record<StubType, ProfileType> = {
          DATABASE: 'SQL_QUERY',
          SFTP:     'FILE_PULL',
          API:      'API_CALL',
          EMAIL:    'EMAIL_PULL',
        };
        this.form.patchValue({ profileType: typeMap[stub.stubType] });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.observer?.disconnect();
  }

  ngAfterViewInit(): void {
    setTimeout(() => this.setupScrollListener(), 200);
  }

  private setupScrollListener(): void {
    const el = this.scrollContainerRef?.nativeElement;
    if (!el) return;
    el.addEventListener('scroll', () => this.onScroll(), { passive: true });
  }

  private onScroll(): void {
    const container = this.scrollContainerRef?.nativeElement;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    let current = this.sections[0];
    for (const id of this.sections) {
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.getBoundingClientRect().top - containerTop <= 40) current = id;
    }
    if (this.activeSection !== current) this.activeSection = current;
  }

  scrollTo(id: string): void {
    this.activeSection = id;
    const container = this.scrollContainerRef?.nativeElement;
    const el = document.getElementById(id);
    if (!container || !el) return;
    const offset = el.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop - 16;
    container.scrollTo({ top: offset, behavior: 'smooth' });
  }

  // ── Form ─────────────────────────────────────────────────────────────────

  buildForm(p: IngestionProfile | null): void {
    this.form = this.fb.group({
      // Identity
      name:        [p?.name        ?? '',         [Validators.required, Validators.minLength(3)]],
      description: [p?.description ?? ''],
      stubId:      [p?.stubId      ?? '',          Validators.required],
      profileType: [p?.profileType ?? 'SQL_QUERY', Validators.required],
      sourceType:  [p?.sourceType  ?? 'SOURCE',    Validators.required],
      outputFormat:[p?.outputFormat ?? 'CSV',       Validators.required],

      // SQL_QUERY
      queryText:  [p?.queryText ?? ''],
      parameters: this.fb.array((p?.parameters ?? []).map(x => this.buildParamGroup(x))),

      // FILE_PULL
      remotePathOverride:        [p?.remotePathOverride    ?? ''],
      filePatternOverride:       [p?.filePatternOverride   ?? ''],
      expectedFileCount:         [p?.expectedFileCount     ?? null],
      postDownloadActionOverride:[p?.postDownloadActionOverride ?? 'ARCHIVE'],

      // API_CALL
      endpointOverride:      [p?.endpointOverride      ?? ''],
      httpMethodOverride:    [p?.httpMethodOverride     ?? 'GET'],
      responseDataPath:      [p?.responseDataPath       ?? ''],
      dateRangeParamName:    [p?.dateRangeParamName     ?? ''],
      dateRangeEndParamName: [p?.dateRangeEndParamName  ?? ''],
      dateFormat:            [p?.dateFormat             ?? 'yyyy-MM-dd'],
      queryParams:           this.fb.array((p?.queryParams ?? []).map(kv => this.buildKvGroup(kv))),

      // EMAIL_PULL
      subjectFilterOverride:     [p?.subjectFilterOverride     ?? ''],
      senderFilterOverride:      [p?.senderFilterOverride      ?? ''],
      attachmentPatternOverride: [p?.attachmentPatternOverride ?? ''],
      folderOverride:            [p?.folderOverride            ?? ''],
    });
  }

  buildParamGroup(p?: Partial<ProfileParameter>): FormGroup {
    return this.fb.group({
      name:         [p?.name         ?? '', Validators.required],
      type:         [p?.type         ?? 'DATE', Validators.required],
      label:        [p?.label        ?? '', Validators.required],
      required:     [p?.required     ?? true],
      defaultValue: [p?.defaultValue ?? ''],
      description:  [p?.description  ?? ''],
    });
  }

  buildKvGroup(kv?: Partial<KeyValuePair>): FormGroup {
    return this.fb.group({
      key:   [kv?.key   ?? '', Validators.required],
      value: [kv?.value ?? ''],
    });
  }

  get parameters(): FormArray  { return this.form.get('parameters') as FormArray; }
  get queryParams(): FormArray  { return this.form.get('queryParams') as FormArray; }

  addParameter(): void  { this.parameters.push(this.buildParamGroup()); }
  removeParameter(i: number): void { this.parameters.removeAt(i); }
  addQueryParam(): void  { this.queryParams.push(this.buildKvGroup()); }
  removeQueryParam(i: number): void { this.queryParams.removeAt(i); }

  ctrl(f: string): AbstractControl { return this.form.get(f)!; }
  isInvalid(f: string): boolean { const c = this.form.get(f); return !!(c?.invalid && c?.touched); }

  get isSql():   boolean { return this.form.get('profileType')?.value === 'SQL_QUERY'; }
  get isFile():  boolean { return this.form.get('profileType')?.value === 'FILE_PULL'; }
  get isApi():   boolean { return this.form.get('profileType')?.value === 'API_CALL'; }
  get isEmail(): boolean { return this.form.get('profileType')?.value === 'EMAIL_PULL'; }

  get selectedStub(): DataStub | undefined {
    return this.stubs.find(s => s.id === this.form.get('stubId')?.value);
  }

  get selectedStubName(): string {
    return this.selectedStub?.name ?? 'No stub selected';
  }

  get filteredStubs(): DataStub[] {
    const pt = this.form.get('profileType')?.value as ProfileType;
    const stubTypeMap: Record<ProfileType, StubType> = {
      SQL_QUERY:  'DATABASE',
      FILE_PULL:  'SFTP',
      API_CALL:   'API',
      EMAIL_PULL: 'EMAIL',
    };
    if (!pt) return this.stubs;
    const target = stubTypeMap[pt];
    return this.stubs.filter(s => s.stubType === target);
  }

  get pagedResultRows(): Record<string, any>[] {
    if (!this.runResult) return [];
    return this.runResult.rows.slice(
      this.resultCurrentPage * this.resultPageSize,
      (this.resultCurrentPage + 1) * this.resultPageSize,
    );
  }

  get resultTotalPages(): number {
    return this.runResult ? Math.ceil(this.runResult.rows.length / this.resultPageSize) : 0;
  }

  prevResultPage(): void { if (this.resultCurrentPage > 0) this.resultCurrentPage--; }
  nextResultPage(): void { if (this.resultCurrentPage < this.resultTotalPages - 1) this.resultCurrentPage++; }

  // ── Data loading ──────────────────────────────────────────────────────────

  loadStubs(): void {
    this.loadingStubs = true;
    this.svc.getStubs().pipe(takeUntil(this.destroy$)).subscribe({
      next: s => { this.stubs = s.filter(x => x.status !== 'INACTIVE'); this.loadingStubs = false; },
      error: () => { this.loadingStubs = false; },
    });
  }

  loadProfile(): void {
    this.loading = true;
    this.svc.getProfileById(this.profileId!).pipe(takeUntil(this.destroy$)).subscribe({
      next: p => {
        if (p) this.buildForm(p);
        this.loading = false;
      },
      error: () => {
        this.toast.alertError('Failed to load profile');
        this.loading = false;
      },
    });
  }

  // ── SQL test run ──────────────────────────────────────────────────────────

  onRunQuery(): void {
    if (!this.form.get('queryText')?.value?.trim()) {
      this.toast.alertError('Query is empty'); return;
    }
    if (!this.form.get('stubId')?.value) {
      this.toast.alertError('Select a database stub first'); return;
    }
    this.isRunning = true;
    this.runResult = null;
    this.runError = null;
    this.resultCurrentPage = 0;
    this.svc.runProfile(this.profileId ?? 'preview', this.testParamValues)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: r => {
          this.runResult = r;
          this.isRunning = false;
          this.toast.alertSuccess(`${r.rowCount.toLocaleString()} rows in ${r.durationMs}ms`);
        },
        error: (err) => {
          this.runError = err?.error?.message ?? 'Query execution failed';
          this.isRunning = false;
          this.toast.alertError(this.runError!);
        },
      });
  }

  toggleTestParams(): void { this.showTestParams = !this.showTestParams; }

  // ── Submit ────────────────────────────────────────────────────────────────

  onSubmit(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.saving = true;
    const stub = this.selectedStub;
    const payload: Partial<IngestionProfile> = {
      ...this.form.value,
      stubName: stub?.name,
      stubType: stub?.stubType,
    };

    const call$ = this.mode === 'edit'
      ? this.svc.updateProfile(this.profileId!, payload)
      : this.svc.createProfile(payload);

    call$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.toast.alertSuccess(this.mode === 'edit' ? 'Profile updated' : 'Profile created');
        this.router.navigate(['/admin/databridge/ingestion-profiles']);
      },
      error: () => {
        this.toast.alertError('Failed to save profile');
        this.saving = false;
      },
    });
  }

  onCancel(): void {
    this.router.navigate(['/admin/databridge/ingestion-profiles']);
  }

  getStubIcon(t: StubType): string {
    const map: Record<string, string> = { DATABASE: 'storage', SFTP: 'folder_open', EMAIL: 'mail_outline', API: 'api' };
    return map[t] ?? 'device_hub';
  }
}
