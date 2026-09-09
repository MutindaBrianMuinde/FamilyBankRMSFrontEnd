import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, FormArray, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  IngestionProfile,
  ProfileParameter,
  QueryRunResult,
  DataStub,
  SourceType,
  OutputFormat,
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";

@Component({
  standalone: false,
  selector: "app-query-editor-dialog",
  templateUrl: "./query-editor-dialog.component.html",
  styleUrls: ["./query-editor-dialog.component.scss"],
})
export class QueryEditorDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: "add" | "edit";
  isRunning = false;
  isSaving = false;

  stubs: DataStub[] = [];
  gls: any[] = [];
  fileConfigs: any[] = [];
  loadingStubs = false;
  loadingGLs = false;
  loadingFiles = false;

  runResult: QueryRunResult | null = null;
  runError: string | null = null;

  sourceTypes: SourceType[] = ["SOURCE", "DESTINATION", "BRIDGE"];
  outputFormats: OutputFormat[] = ["CSV", "TXT", "XLSX"];
  paramTypes = ["DATE", "DATE_RANGE", "STRING", "NUMBER", "GL_CODE"];

  // Runtime parameter test values (for Run button)
  testParamValues: Record<string, string> = {};
  showTestParams = false;

  // Results grid state
  resultCurrentPage = 0;
  resultPageSize = 10;

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: {
      query: IngestionProfile | null;
      mode: "add" | "edit";
      preselectedStubId?: string;
    },
    private dialogRef: MatDialogRef<QueryEditorDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private configSvc: ConfigshandlerService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const q = data.query;
    this.form = this.fb.group({
      name: [q?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [q?.description ?? ""],
      stubId: [data.preselectedStubId ?? q?.stubId ?? "", Validators.required],
      glMaintenanceId: [(q as any)?.glMaintenanceId ?? null],
      fileConfigId: [(q as any)?.fileConfigId ?? null],
      sourceType: [q?.sourceType ?? "SOURCE", Validators.required],
      outputFormat: [(q as any)?.outputFormat ?? "CSV", Validators.required],
      queryText: [q?.queryText ?? "", Validators.required],
      parameters: this.fb.array(
        (q?.parameters ?? []).map((p) => this.buildParamGroup(p)),
      ),
    });
  }

  ngOnInit(): void {
    this.loadStubs();
    this.loadGLs();
    this.loadFileConfigs();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Loaders ──────────────────────────────────────────────────────────────

  loadStubs(): void {
    this.loadingStubs = true;
    this.svc
      .getStubs()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (stubs) => {
          // Only DB stubs have queries
          this.stubs = stubs.filter((s) => s.stubType === "DATABASE");
          this.loadingStubs = false;
        },
        error: () => (this.loadingStubs = false),
      });
  }

  loadGLs(): void {
    this.loadingGLs = true;
    this.configSvc
      .getGLAccountsByApprovalStatus("APPROVED", 0, 1000, "glName", "asc")
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.gls = res.result?.data || res.result?.content || res || [];
          this.loadingGLs = false;
        },
        error: () => (this.loadingGLs = false),
      });
  }

  loadFileConfigs(): void {
    this.loadingFiles = true;
    this.configSvc
      .getAllFileConfigurations(0, 1000, "fileName", "asc")
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.fileConfigs =
            res.result?.data || res.result?.content || res || [];
          this.loadingFiles = false;
        },
        error: () => (this.loadingFiles = false),
      });
  }

  // ── Parameters FormArray ─────────────────────────────────────────────────

  get parameters(): FormArray {
    return this.form.get("parameters") as FormArray;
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

  addParameter(): void {
    this.parameters.push(this.buildParamGroup());
  }

  removeParameter(idx: number): void {
    this.parameters.removeAt(idx);
  }

  // ── Query Execution ──────────────────────────────────────────────────────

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

    const queryId = this.data.query?.id ?? "preview";
    this.svc
      .runQuery(queryId, this.testParamValues)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (result) => {
          this.runResult = result;
          this.isRunning = false;
          this.toast.alertSuccess(
            `Returned ${result.rowCount.toLocaleString()} rows in ${result.durationMs}ms`,
          );
        },
        error: (err) => {
          this.runError = err?.error?.message ?? "Query execution failed";
          this.isRunning = false;
          this.toast.alertError(this.runError!);
        },
      });
  }

  // ── Result paging ────────────────────────────────────────────────────────

  get pagedResultRows(): Record<string, any>[] {
    if (!this.runResult) return [];
    const start = this.resultCurrentPage * this.resultPageSize;
    return this.runResult.rows.slice(start, start + this.resultPageSize);
  }

  get resultTotalPages(): number {
    if (!this.runResult) return 0;
    return Math.ceil(this.runResult.rows.length / this.resultPageSize);
  }

  prevResultPage(): void {
    if (this.resultCurrentPage > 0) this.resultCurrentPage--;
  }
  nextResultPage(): void {
    if (this.resultCurrentPage < this.resultTotalPages - 1)
      this.resultCurrentPage++;
  }

  // ── Save ─────────────────────────────────────────────────────────────────

  onSave(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const glRecord = this.gls.find(
      (g) => g.id === this.form.value.glMaintenanceId,
    );
    const stub = this.stubs.find((s) => s.id === this.form.value.stubId);
    const fileRecord = this.fileConfigs.find(
      (f) => f.id === this.form.value.fileConfigId,
    );

    const result: Partial<IngestionProfile> & Record<string,any> = {
      ...this.form.value,
      glName: glRecord?.glName,
      stubName: stub?.name,
      fileConfigName: fileRecord?.fileName,
    };
    this.dialogRef.close(result);
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }

  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }

  toggleTestParams(): void {
    this.showTestParams = !this.showTestParams;
  }

  initTestParam(name: string): void {
    if (!this.testParamValues[name]) this.testParamValues[name] = "";
  }

  get selectedStubName(): string {
    return (
      this.stubs.find((s) => s.id === this.form.get("stubId")?.value)?.name ??
      "No stub"
    );
  }
}
