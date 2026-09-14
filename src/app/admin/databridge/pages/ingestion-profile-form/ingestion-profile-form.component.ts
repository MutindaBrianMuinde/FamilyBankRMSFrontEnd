import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  ViewEncapsulation,
  AfterViewInit,
} from "@angular/core";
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
  encapsulation: ViewEncapsulation.None,
})
export class IngestionProfileFormComponent
  implements OnInit, OnDestroy, AfterViewInit
{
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
  resultPageSize = 10;

  // SQL editor
  sqlSortKey: string | null = null;
  sqlSortDir: "asc" | "desc" = "asc";
  highlightedSql = "";
  sqlLineNumbers = "1\n2\n3\n4\n5\n6\n7\n8";
  sqlDarkMode = false; // Default to light theme
  sqlAutoFormat = true;
  sqlDetectParams = true;

  // CodeMirror Editor
  private editorView: any = null;
  private codemirrorHostEl: HTMLDivElement | null = null;

  @ViewChild("codemirrorHost") set codemirrorHostRef(
    el: ElementRef<HTMLDivElement>,
  ) {
    if (el && !this.editorView) {
      this.codemirrorHostEl = el.nativeElement;
      this.initCodeMirror();
    }
  }

  // SQL Console state
  sqlFullscreen = false;
  sqlEditorHeight = 250; // Initial editor height in pixels (updated based on screen size)
  private isDragging = false;
  private startY = 0;
  private startHeight = 0;
  sqlHasRun = false; // Track if query has been run at least once
  sqlResultsSearch = ""; // Search filter for results

  // Default heights based on screen size
  private readonly DEFAULT_HEIGHT_SM = 250; // md and below
  private readonly DEFAULT_HEIGHT_LG = 300; // lg and xl screens

  // ViewChild refs
  sqlTextareaEl: HTMLTextAreaElement | null = null;
  sqlHighlightEl: HTMLDivElement | null = null;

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

  @ViewChild("sqlTextarea") set sqlTextareaRef(
    el: ElementRef<HTMLTextAreaElement>,
  ) {
    if (el) this.sqlTextareaEl = el.nativeElement;
  }
  @ViewChild("sqlHighlight") set sqlHighlightRef(
    el: ElementRef<HTMLDivElement>,
  ) {
    if (el) this.sqlHighlightEl = el.nativeElement;
  }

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

    // Set editor height based on screen size (lg breakpoint is 1024px)
    this.sqlEditorHeight =
      window.innerWidth >= 1024
        ? this.DEFAULT_HEIGHT_LG
        : this.DEFAULT_HEIGHT_SM;

    this.buildForm(null);
    this.loadStubs();
    // initialize syntax highlight and line numbers
    this.highlightedSql = this.buildHighlightedSql("");
    this.updateLineNumbers("");

    if (this.mode === "edit") {
      this.loadProfile();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    // Destroy CodeMirror
    if (this.editorView) {
      this.editorView.destroy();
    }
  }

  ngAfterViewInit(): void {
    // CodeMirror initialization is now handled by the ViewChild setter
    // since the element may appear after ngAfterViewInit due to *ngIf
  }

  private async initCodeMirror(): Promise<void> {
    if (!this.codemirrorHostEl) return;

    const { EditorView, basicSetup } = await import("codemirror");
    const { sql } = await import("@codemirror/lang-sql");
    const { oneDark } = await import("@codemirror/theme-one-dark");
    const { EditorState } = await import("@codemirror/state");
    const { placeholder } = await import("@codemirror/view");

    const initialValue = this.form.get("queryText")?.value || "";

    const updateListener = EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        const value = update.state.doc.toString();
        this.form.get("queryText")?.setValue(value);
      }
    });

    const extensions = [
      basicSetup,
      sql(),
      updateListener,
      EditorView.lineWrapping,
      placeholder(
        "-- Write your SQL query here...\n-- Use :param_name for parameters",
      ),
      ...(this.sqlDarkMode ? [oneDark] : []),
    ];

    this.editorView = new EditorView({
      state: EditorState.create({
        doc: initialValue,
        extensions,
      }),
      parent: this.codemirrorHostEl,
    });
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

  get filteredResultRows(): Record<string, any>[] {
    if (!this.runResult) return [];
    if (!this.sqlResultsSearch.trim()) return this.runResult.rows;

    const search = this.sqlResultsSearch.toLowerCase().trim();
    return this.runResult.rows.filter((row) =>
      Object.values(row).some((val) =>
        String(val ?? "")
          .toLowerCase()
          .includes(search),
      ),
    );
  }

  get pagedResultRows(): Record<string, any>[] {
    const filtered = this.filteredResultRows;
    return filtered.slice(
      this.resultCurrentPage * this.resultPageSize,
      (this.resultCurrentPage + 1) * this.resultPageSize,
    );
  }

  get resultTotalPages(): number {
    const filtered = this.filteredResultRows;
    return filtered.length
      ? Math.max(1, Math.ceil(filtered.length / this.resultPageSize))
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
            this.highlightedSql = this.buildHighlightedSql(p.queryText ?? "");
            this.updateLineNumbers(p.queryText ?? "");
            // Update CodeMirror if already initialized
            if (this.editorView) {
              this.editorView.dispatch({
                changes: {
                  from: 0,
                  to: this.editorView.state.doc.length,
                  insert: p.queryText ?? "",
                },
              });
            }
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
    this.sqlHasRun = true; // Mark that query has been run at least once
    this.runResult = null;
    this.runError = null;
    this.resultCurrentPage = 0;
    this.sqlResultsSearch = ""; // Reset search on new query
    this.svc
      .runProfile(this.profileId ?? "preview", this.testParamValues)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (r) => {
          this.runResult = r;
          this.isRunning = false;
          this.sqlSortKey = null;
          this.sqlSortDir = "asc";
          this.resultCurrentPage = 0;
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

  // ── SQL editor helpers ────────────────────────────────────────────────────

  private readonly SQL_KEYWORDS = [
    "SELECT",
    "FROM",
    "WHERE",
    "AND",
    "OR",
    "JOIN",
    "LEFT",
    "RIGHT",
    "INNER",
    "OUTER",
    "ON",
    "GROUP BY",
    "ORDER BY",
    "LIMIT",
    "OFFSET",
    "INSERT",
    "INTO",
    "VALUES",
    "UPDATE",
    "SET",
    "DELETE",
    "AS",
    "IN",
    "LIKE",
    "NOT",
    "NULL",
    "IS",
    "HAVING",
    "DISTINCT",
    "COUNT",
    "SUM",
    "AVG",
    "MAX",
    "MIN",
    "ASC",
    "DESC",
    "WITH",
    "CASE",
    "WHEN",
    "THEN",
    "ELSE",
    "END",
    "EXISTS",
    "UNION",
    "ALL",
    "TOP",
    "CREATE",
    "TABLE",
  ];

  private buildHighlightedSql(sql: string): string {
    if (!sql) return "\n";

    let out = sql
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    // strings - emerald
    out = out.replace(/('[^']*')/g, '<span class="sql-str">$1</span>');
    // bind params :name - fuchsia
    out = out.replace(
      /(:[a-zA-Z_][a-zA-Z0-9_]*)/g,
      '<span class="sql-param">$1</span>',
    );
    // numbers - sky
    out = out.replace(/\b(\d+(\.\d+)?)\b/g, '<span class="sql-num">$1</span>');
    // keywords - amber
    const kwRegex = new RegExp(`\\b(${this.SQL_KEYWORDS.join("|")})\\b`, "gi");
    out = out.replace(kwRegex, '<span class="sql-kw">$1</span>');
    // comments
    out = out.replace(/(--[^\n]*)/g, '<span class="sql-cmt">$1</span>');

    return out + "\n";
  }

  onSqlInput(): void {
    const sql = this.form.get("queryText")?.value ?? "";
    this.highlightedSql = this.buildHighlightedSql(sql);
    this.updateLineNumbers(sql);
  }

  private updateLineNumbers(sql: string): void {
    const lines = (sql || "").split("\n").length;
    const minLines = 8; // Show at least 8 line numbers
    const count = Math.max(lines, minLines);
    this.sqlLineNumbers = Array.from({ length: count }, (_, i) => i + 1).join(
      "\n",
    );
  }

  async toggleSqlDarkMode(): Promise<void> {
    this.sqlDarkMode = !this.sqlDarkMode;
    // Rebuild CodeMirror with new theme
    if (this.editorView && this.codemirrorHostEl) {
      const currentValue = this.editorView.state.doc.toString();
      this.editorView.destroy();

      const { EditorView, basicSetup } = await import("codemirror");
      const { sql } = await import("@codemirror/lang-sql");
      const { oneDark } = await import("@codemirror/theme-one-dark");
      const { EditorState } = await import("@codemirror/state");
      const { placeholder } = await import("@codemirror/view");

      const updateListener = EditorView.updateListener.of((update) => {
        if (update.docChanged) {
          const value = update.state.doc.toString();
          this.form.get("queryText")?.setValue(value);
        }
      });

      const extensions = [
        basicSetup,
        sql(),
        updateListener,
        EditorView.lineWrapping,
        placeholder(
          "-- Write your SQL query here...\n-- Use :param_name for parameters",
        ),
        ...(this.sqlDarkMode ? [oneDark] : []),
      ];

      this.editorView = new EditorView({
        state: EditorState.create({
          doc: currentValue,
          extensions,
        }),
        parent: this.codemirrorHostEl,
      });
    }
  }

  toggleSqlFullscreen(): void {
    this.sqlFullscreen = !this.sqlFullscreen;
    // Adjust editor height for fullscreen
    if (this.sqlFullscreen) {
      this.sqlEditorHeight = Math.max(300, window.innerHeight * 0.4);
    } else {
      // Reset to screen-appropriate default
      this.sqlEditorHeight =
        window.innerWidth >= 1024
          ? this.DEFAULT_HEIGHT_LG
          : this.DEFAULT_HEIGHT_SM;
    }
  }

  onDividerMouseDown(event: MouseEvent): void {
    event.preventDefault();
    this.isDragging = true;
    this.startY = event.clientY;
    this.startHeight = this.sqlEditorHeight;

    const onMouseMove = (e: MouseEvent) => {
      if (!this.isDragging) return;
      const deltaY = e.clientY - this.startY;
      const newHeight = Math.max(100, Math.min(600, this.startHeight + deltaY));
      this.sqlEditorHeight = newHeight;
    };

    const onMouseUp = () => {
      this.isDragging = false;
      document.removeEventListener("mousemove", onMouseMove);
      document.removeEventListener("mouseup", onMouseUp);
    };

    document.addEventListener("mousemove", onMouseMove);
    document.addEventListener("mouseup", onMouseUp);
  }

  onSqlScroll(): void {
    if (this.sqlHighlightEl && this.sqlTextareaEl) {
      this.sqlHighlightEl.scrollTop = this.sqlTextareaEl.scrollTop;
      this.sqlHighlightEl.scrollLeft = this.sqlTextareaEl.scrollLeft;
    }
  }

  syncSqlScroll(): void {
    // Alias for onSqlScroll - kept for compatibility
    this.onSqlScroll();
  }

  onSqlKeydown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      this.onRunQuery();
    }
  }

  setSqlSort(col: string): void {
    if (this.sqlSortKey === col) {
      this.sqlSortDir = this.sqlSortDir === "asc" ? "desc" : "asc";
    } else {
      this.sqlSortKey = col;
      this.sqlSortDir = "asc";
    }
    this.resultCurrentPage = 0;
    this.applySqlSort();
  }

  private applySqlSort(): void {
    if (!this.runResult || !this.sqlSortKey) return;
    const key = this.sqlSortKey;
    const dir = this.sqlSortDir;
    this.runResult = {
      ...this.runResult,
      rows: [...this.runResult.rows].sort((a, b) => {
        const av = a[key],
          bv = b[key];
        if (typeof av === "number" && typeof bv === "number") {
          return dir === "asc" ? av - bv : bv - av;
        }
        return dir === "asc"
          ? String(av).localeCompare(String(bv))
          : String(bv).localeCompare(String(av));
      }),
    };
  }

  getResultRangeEnd(): number {
    const filtered = this.filteredResultRows;
    if (!filtered.length) return 0;
    return Math.min(
      (this.resultCurrentPage + 1) * this.resultPageSize,
      filtered.length,
    );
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
