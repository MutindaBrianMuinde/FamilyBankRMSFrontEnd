import { Component, OnInit, OnDestroy } from "@angular/core";
import {
  FormBuilder,
  FormGroup,
  FormArray,
  Validators,
  AbstractControl,
} from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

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
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

type RouteProfileType =
  | "sql-query"
  | "file-transfer"
  | "api-call"
  | "email-pull";

@Component({
  standalone: false,
  selector: "app-ingestion-profile-form",
  templateUrl: "./ingestion-profile-form.component.html",
  styleUrls: ["./ingestion-profile-form.component.scss"],
})
export class IngestionProfileFormComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  mode: "add" | "edit" = "add";
  profileId: string | null = null;
  routeProfileType: RouteProfileType = "sql-query";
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

  readonly sourceTypes: SourceType[] = ["SOURCE", "DESTINATION", "BRIDGE"];
  readonly outputFormats: OutputFormat[] = ["CSV", "TXT", "XLSX", "JSON"];
  readonly paramTypes = ["DATE", "DATE_RANGE", "STRING", "NUMBER", "GL_CODE"];
  readonly httpMethods = ["GET", "POST", "PUT", "PATCH"];
  readonly postDownloadActions = ["LEAVE", "DELETE", "ARCHIVE"];

  // Maps route param to internal ProfileType
  private readonly routeToProfileType: Record<RouteProfileType, ProfileType> = {
    "sql-query": "SQL_QUERY",
    "file-transfer": "FILE_PULL",
    "api-call": "API_CALL",
    "email-pull": "EMAIL_PULL",
  };

  // Maps ProfileType back to route param (for edit mode)
  private readonly profileTypeToRoute: Record<ProfileType, RouteProfileType> = {
    SQL_QUERY: "sql-query",
    FILE_PULL: "file-transfer",
    API_CALL: "api-call",
    EMAIL_PULL: "email-pull",
  };

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private svc: DatabridgeService,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.profileId = this.route.snapshot.paramMap.get("id");
    const routeType = this.route.snapshot.paramMap.get(
      "profileType",
    ) as RouteProfileType | null;

    this.mode = this.profileId ? "edit" : "add";

    if (this.mode === "add" && routeType) {
      this.routeProfileType = routeType;
    }

    this.buildForm(null);
    this.loadStubs();

    if (this.mode === "edit") {
      this.loadProfile();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Getters ──────────────────────────────────────────────────────────────

  get profileType(): ProfileType {
    return this.routeToProfileType[this.routeProfileType] || "SQL_QUERY";
  }

  get isSql(): boolean {
    return this.profileType === "SQL_QUERY";
  }
  get isFile(): boolean {
    return this.profileType === "FILE_PULL";
  }
  get isApi(): boolean {
    return this.profileType === "API_CALL";
  }
  get isEmail(): boolean {
    return this.profileType === "EMAIL_PULL";
  }

  get profileTypeLabel(): string {
    const labels: Record<ProfileType, string> = {
      SQL_QUERY: "SQL Query",
      FILE_PULL: "File Transfer",
      API_CALL: "API Call",
      EMAIL_PULL: "Email Pull",
    };
    return labels[this.profileType];
  }

  get profileTypeIcon(): string {
    const icons: Record<ProfileType, string> = {
      SQL_QUERY: "terminal",
      FILE_PULL: "folder_open",
      API_CALL: "api",
      EMAIL_PULL: "mail_outline",
    };
    return icons[this.profileType];
  }

  get profileTypeColorClass(): string {
    const colors: Record<ProfileType, string> = {
      SQL_QUERY: "bg-indigo-100 text-indigo-700",
      FILE_PULL: "bg-blue-100 text-blue-700",
      API_CALL: "bg-emerald-100 text-emerald-700",
      EMAIL_PULL: "bg-purple-100 text-purple-700",
    };
    return colors[this.profileType];
  }

  get expectedStubType(): StubType {
    const map: Record<ProfileType, StubType> = {
      SQL_QUERY: "DATABASE",
      FILE_PULL: "SFTP",
      API_CALL: "API",
      EMAIL_PULL: "EMAIL",
    };
    return map[this.profileType];
  }

  get filteredStubs(): DataStub[] {
    return this.stubs.filter(
      (s) => s.stubType === this.expectedStubType && s.status !== "INACTIVE",
    );
  }

  get selectedStub(): DataStub | undefined {
    return this.stubs.find((s) => s.id === this.form.get("stubId")?.value);
  }

  get selectedStubName(): string {
    return this.selectedStub?.name ?? "No stub selected";
  }

  get pagedResultRows(): Record<string, any>[] {
    if (!this.runResult) return [];
    return this.runResult.rows.slice(
      this.resultCurrentPage * this.resultPageSize,
      (this.resultCurrentPage + 1) * this.resultPageSize,
    );
  }

  get resultTotalPages(): number {
    return this.runResult
      ? Math.ceil(this.runResult.rows.length / this.resultPageSize)
      : 0;
  }

  // ── Form ─────────────────────────────────────────────────────────────────

  buildForm(p: IngestionProfile | null): void {
    this.form = this.fb.group({
      // Identity
      name: [p?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [p?.description ?? ""],
      stubId: [p?.stubId ?? "", Validators.required],
      sourceType: [p?.sourceType ?? "SOURCE", Validators.required],
      outputFormat: [p?.outputFormat ?? "CSV", Validators.required],

      // SQL_QUERY
      queryText: [p?.queryText ?? ""],
      parameters: this.fb.array(
        (p?.parameters ?? []).map((x) => this.buildParamGroup(x)),
      ),

      // FILE_PULL
      remotePathOverride: [p?.remotePathOverride ?? ""],
      filePatternOverride: [p?.filePatternOverride ?? ""],
      expectedFileCount: [p?.expectedFileCount ?? null],
      postDownloadActionOverride: [p?.postDownloadActionOverride ?? "ARCHIVE"],

      // API_CALL
      endpointOverride: [p?.endpointOverride ?? ""],
      httpMethodOverride: [p?.httpMethodOverride ?? "GET"],
      responseDataPath: [p?.responseDataPath ?? ""],
      dateRangeParamName: [p?.dateRangeParamName ?? ""],
      dateRangeEndParamName: [p?.dateRangeEndParamName ?? ""],
      dateFormat: [p?.dateFormat ?? "yyyy-MM-dd"],
      queryParams: this.fb.array(
        (p?.queryParams ?? []).map((kv) => this.buildKvGroup(kv)),
      ),

      // EMAIL_PULL
      subjectFilterOverride: [p?.subjectFilterOverride ?? ""],
      senderFilterOverride: [p?.senderFilterOverride ?? ""],
      attachmentPatternOverride: [p?.attachmentPatternOverride ?? ""],
      folderOverride: [p?.folderOverride ?? ""],
    });
  }

  buildParamGroup(p?: Partial<ProfileParameter>): FormGroup {
    return this.fb.group({
      name: [p?.name ?? "", Validators.required],
      type: [p?.type ?? "DATE", Validators.required],
      label: [p?.label ?? "", Validators.required],
      required: [p?.required ?? true],
      defaultValue: [p?.defaultValue ?? ""],
      description: [p?.description ?? ""],
    });
  }

  buildKvGroup(kv?: Partial<KeyValuePair>): FormGroup {
    return this.fb.group({
      key: [kv?.key ?? "", Validators.required],
      value: [kv?.value ?? ""],
    });
  }

  get parameters(): FormArray {
    return this.form.get("parameters") as FormArray;
  }
  get queryParams(): FormArray {
    return this.form.get("queryParams") as FormArray;
  }

  addParameter(): void {
    this.parameters.push(this.buildParamGroup());
  }
  removeParameter(i: number): void {
    this.parameters.removeAt(i);
  }
  addQueryParam(): void {
    this.queryParams.push(this.buildKvGroup());
  }
  removeQueryParam(i: number): void {
    this.queryParams.removeAt(i);
  }

  ctrl(f: string): AbstractControl {
    return this.form.get(f)!;
  }
  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }

  prevResultPage(): void {
    if (this.resultCurrentPage > 0) this.resultCurrentPage--;
  }
  nextResultPage(): void {
    if (this.resultCurrentPage < this.resultTotalPages - 1)
      this.resultCurrentPage++;
  }

  // ── Data loading ──────────────────────────────────────────────────────────

  loadStubs(): void {
    this.loadingStubs = true;
    this.svc
      .getStubs()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (s) => {
          this.stubs = s;
          this.loadingStubs = false;
        },
        error: () => {
          this.loadingStubs = false;
        },
      });
  }

  loadProfile(): void {
    this.loading = true;
    this.svc
      .getProfileById(this.profileId!)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (p) => {
          if (p) {
            // Set the route profile type based on loaded profile
            this.routeProfileType = this.profileTypeToRoute[p.profileType];
            this.buildForm(p);
          }
          this.loading = false;
        },
        error: () => {
          this.toast.alertError("Failed to load profile");
          this.loading = false;
        },
      });
  }

  // ── SQL test run ──────────────────────────────────────────────────────────

  onRunQuery(): void {
    if (!this.form.get("queryText")?.value?.trim()) {
      this.toast.alertError("Query is empty");
      return;
    }
    if (!this.form.get("stubId")?.value) {
      this.toast.alertError("Select a database stub first");
      return;
    }
    this.isRunning = true;
    this.runResult = null;
    this.runError = null;
    this.resultCurrentPage = 0;
    this.svc
      .runProfile(this.profileId ?? "preview", this.testParamValues)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (r) => {
          this.runResult = r;
          this.isRunning = false;
          this.toast.alertSuccess(
            `${r.rowCount.toLocaleString()} rows in ${r.durationMs}ms`,
          );
        },
        error: (err) => {
          this.runError = err?.error?.message ?? "Query execution failed";
          this.isRunning = false;
          this.toast.alertError(this.runError!);
        },
      });
  }

  toggleTestParams(): void {
    this.showTestParams = !this.showTestParams;
  }

  // ── Submit ────────────────────────────────────────────────────────────────

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    const stub = this.selectedStub;
    const payload: Partial<IngestionProfile> = {
      ...this.form.value,
      profileType: this.profileType,
      stubName: stub?.name,
      stubType: stub?.stubType,
    };

    const call$ =
      this.mode === "edit"
        ? this.svc.updateProfile(this.profileId!, payload)
        : this.svc.createProfile(payload);

    call$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.toast.alertSuccess(
          this.mode === "edit" ? "Profile updated" : "Profile created",
        );
        this.router.navigate(["/admin/databridge/ingestion-profiles"]);
      },
      error: () => {
        this.toast.alertError("Failed to save profile");
        this.saving = false;
      },
    });
  }

  onCancel(): void {
    this.router.navigate(["/admin/databridge/ingestion-profiles"]);
  }

  getStubIcon(t: StubType): string {
    const map: Record<string, string> = {
      DATABASE: "storage",
      SFTP: "folder_open",
      EMAIL: "mail_outline",
      API: "api",
    };
    return map[t] ?? "device_hub";
  }
}
