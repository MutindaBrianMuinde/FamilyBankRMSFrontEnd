import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  ApiStub,
  AuthType,
  HttpMethod,
  OutputFormat,
  SourceType,
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";

@Component({
  standalone: false,
  selector: "app-api-stub-dialog",
  templateUrl: "./api-stub-dialog.component.html",
  styleUrls: ["./api-stub-dialog.component.scss"],
})
export class ApiStubDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  form: FormGroup;
  mode: "add" | "edit";
  isTesting = false;
  connectionTestResult: { success: boolean; message: string } | null = null;
  gls: any[] = [];
  fileConfigs: any[] = [];
  loadingGLs = false;
  loadingFiles = false;

  httpMethods: HttpMethod[] = ["GET", "POST", "PUT", "PATCH"];
  authTypes: AuthType[] = [
    "API_KEY",
    "BEARER",
    "OAUTH2",
    "BASIC",
    "MUTUAL_TLS",
  ];
  outputFormats: OutputFormat[] = ["CSV", "TXT", "XLSX"];
  sourceTypes: SourceType[] = ["SOURCE", "DESTINATION", "BRIDGE"];
  paginationTypes = ["NONE", "PAGE_NUMBER", "CURSOR", "OFFSET"];

  readonly bodyTemplatePlaceholder =
    '{ "fromDate": "{{start_date}}", "toDate": "{{end_date}}", "glCode": "{{gl_code}}" }';

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { stub: ApiStub | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<ApiStubDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private configSvc: ConfigshandlerService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const s = data.stub;
    this.form = this.fb.group({
      name: [s?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [s?.description ?? ""],
      glMaintenanceId: [s?.glMaintenanceId ?? null, Validators.required],
      fileConfigId: [s?.fileConfigId ?? null, Validators.required],
      sourceType: [s?.sourceType ?? "SOURCE", Validators.required],
      outputFormat: [s?.outputFormat ?? "CSV", Validators.required],
      baseUrl: [
        s?.baseUrl ?? "",
        [Validators.required, Validators.pattern(/^https?:\/\/.+/)],
      ],
      endpoint: [s?.endpoint ?? "", Validators.required],
      httpMethod: [s?.httpMethod ?? "GET", Validators.required],
      authType: [s?.authType ?? "API_KEY", Validators.required],
      apiKey: [s?.apiKey ?? ""],
      bearerToken: [s?.bearerToken ?? ""],
      clientId: [s?.clientId ?? ""],
      clientSecret: [""],
      tokenUrl: [s?.tokenUrl ?? ""],
      requestBodyTemplate: [s?.requestBodyTemplate ?? ""],
      paginationType: [s?.paginationType ?? "NONE"],
      pageParamName: [s?.pageParamName ?? "page"],
      pageSizeParamName: [s?.pageSizeParamName ?? "size"],
      pageSize: [s?.pageSize ?? 100],
      rateLimitPerMinute: [s?.rateLimitPerMinute ?? 60],
      dateParamName: [s?.dateParamName ?? ""],
      dateFormat: [s?.dateFormat ?? "yyyy-MM-dd"],
    });
  }

  ngOnInit(): void {
    this.loadGLs();
    this.loadFileConfigs();
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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

  get authType(): string {
    return this.form.get("authType")?.value ?? "";
  }
  get showApiKey(): boolean {
    return this.authType === "API_KEY";
  }
  get showBearer(): boolean {
    return this.authType === "BEARER";
  }
  get showOAuth(): boolean {
    return this.authType === "OAUTH2";
  }
  get showBasic(): boolean {
    return this.authType === "BASIC";
  }
  get showPagination(): boolean {
    return this.form.get("paginationType")?.value !== "NONE";
  }

  onTestConnection(): void {
    this.isTesting = true;
    this.connectionTestResult = null;
    this.svc
      .testConnection("new")
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          this.connectionTestResult = res;
          this.isTesting = false;
        },
        error: () => {
          this.connectionTestResult = {
            success: false,
            message: "Connection failed",
          };
          this.isTesting = false;
        },
      });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const glRecord = this.gls.find(
      (g) => g.id === this.form.value.glMaintenanceId,
    );
    const fileRecord = this.fileConfigs.find(
      (f) => f.id === this.form.value.fileConfigId,
    );
    this.dialogRef.close({
      ...this.form.value,
      stubType: "API",
      glName: glRecord?.glName,
      fileConfigName: fileRecord?.fileName,
    });
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }
}
