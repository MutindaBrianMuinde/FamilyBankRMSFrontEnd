import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, FormArray, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  ApiStub,
  AuthType,
  HttpMethod,
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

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
  connectionTestResult: {
    success: boolean;
    message: string;
    durationMs?: number;
  } | null = null;

  httpMethods: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];
  authTypes: { value: AuthType; label: string }[] = [
    { value: "API_KEY", label: "API Key" },
    { value: "BEARER", label: "Bearer Token" },
    { value: "OAUTH2", label: "OAuth2 (Client Credentials)" },
    { value: "BASIC", label: "Basic Auth" },
    { value: "MUTUAL_TLS", label: "Mutual TLS" },
  ];

  contentTypes = [
    "application/json",
    "application/xml",
    "application/x-www-form-urlencoded",
  ];

  paginationTypes = ["NONE", "PAGE_NUMBER", "OFFSET", "CURSOR"];

  readonly bodyPlaceholder =
    '{ "fromDate": "{{start_date}}", "toDate": "{{end_date}}", "glCode": "{{gl_code}}" }';

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { stub: ApiStub | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<ApiStubDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const s = data.stub as any;

    const toKvArray = (pairs: any[]) =>
      (pairs ?? []).map((p) =>
        this.fb.group({ key: [p.key ?? ""], value: [p.value ?? ""] }),
      );

    this.form = this.fb.group({
      // Identity
      name: [s?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [s?.description ?? ""],
      // Endpoint
      baseUrl: [
        s?.baseUrl ?? "",
        [Validators.required, Validators.pattern(/^https?:\/\/.+/)],
      ],
      endpoint: [s?.endpoint ?? "", Validators.required],
      httpMethod: [s?.httpMethod ?? "GET", Validators.required],
      contentType: [s?.contentType ?? "application/json"],
      connectionTimeout: [s?.connectionTimeout ?? 30],
      // Auth
      authType: [s?.authType ?? "API_KEY", Validators.required],
      // API_KEY
      apiKey: [""],
      apiKeyName: [s?.apiKeyName ?? "X-API-Key"],
      apiKeyLocation: [s?.apiKeyLocation ?? "HEADER"],
      // BEARER
      bearerToken: [""],
      // OAUTH2
      clientId: [s?.clientId ?? ""],
      clientSecret: [""],
      tokenUrl: [s?.tokenUrl ?? ""],
      scope: [s?.scope ?? ""],
      audience: [s?.audience ?? ""],
      // BASIC
      basicUsername: [s?.basicUsername ?? ""],
      basicPassword: [""],
      // MUTUAL_TLS
      clientCertPath: [s?.clientCertPath ?? ""],
      clientKeyPath: [s?.clientKeyPath ?? ""],
      clientKeyPassphrase: [""],
      caCertPath: [s?.caCertPath ?? ""],
      // Static headers / params
      staticHeaders: this.fb.array(toKvArray(s?.staticHeaders ?? [])),
      staticQueryParams: this.fb.array(toKvArray(s?.staticQueryParams ?? [])),
      // Request body
      requestBodyTemplate: [s?.requestBodyTemplate ?? ""],
      // Response
      responseRootPath: [s?.responseRootPath ?? ""],
      // Pagination
      paginationType: [s?.paginationType ?? "NONE"],
      pageParamName: [s?.pageParamName ?? "page"],
      pageSizeParamName: [s?.pageSizeParamName ?? "size"],
      pageSize: [s?.pageSize ?? 100],
      startPage: [s?.startPage ?? 0],
      offsetParamName: [s?.offsetParamName ?? "offset"],
      limitParamName: [s?.limitParamName ?? "limit"],
      cursorParamName: [s?.cursorParamName ?? "cursor"],
      nextCursorResponsePath: [s?.nextCursorResponsePath ?? ""],
      stopConditionField: [s?.stopConditionField ?? ""],
      stopConditionValue: [s?.stopConditionValue ?? ""],
      // Rate limiting & retry
      rateLimitPerMinute: [s?.rateLimitPerMinute ?? 60],
      honorRetryAfterHeader: [s?.honorRetryAfterHeader ?? true],
      maxRetries: [s?.maxRetries ?? 3],
      retryOnStatusCodes: [s?.retryOnStatusCodes ?? "429,502,503"],
      // SSL
      verifySsl: [s?.verifySsl ?? true],
      // Date filter
      dateParamName: [s?.dateParamName ?? ""],
      dateFormat: [s?.dateFormat ?? "yyyy-MM-dd"],
    });
  }

  ngOnInit(): void {}
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // FormArrays
  get staticHeaders(): FormArray {
    return this.form.get("staticHeaders") as FormArray;
  }
  get staticQueryParams(): FormArray {
    return this.form.get("staticQueryParams") as FormArray;
  }

  addHeader(): void {
    this.staticHeaders.push(this.fb.group({ key: [""], value: [""] }));
  }
  removeHeader(i: number): void {
    this.staticHeaders.removeAt(i);
  }
  addQueryParam(): void {
    this.staticQueryParams.push(this.fb.group({ key: [""], value: [""] }));
  }
  removeQueryParam(i: number): void {
    this.staticQueryParams.removeAt(i);
  }

  // Conditional getters
  get authType(): string {
    return this.form.get("authType")?.value ?? "";
  }
  get httpMethod(): string {
    return this.form.get("httpMethod")?.value ?? "GET";
  }
  get pagination(): string {
    return this.form.get("paginationType")?.value ?? "NONE";
  }

  get showBody(): boolean {
    return ["POST", "PUT", "PATCH"].includes(this.httpMethod);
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
  get showMutualTls(): boolean {
    return this.authType === "MUTUAL_TLS";
  }
  get showPagination(): boolean {
    return this.pagination !== "NONE";
  }
  get isPageNumber(): boolean {
    return this.pagination === "PAGE_NUMBER";
  }
  get isOffset(): boolean {
    return this.pagination === "OFFSET";
  }
  get isCursor(): boolean {
    return this.pagination === "CURSOR";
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
          res.success
            ? this.toast.alertSuccess(`Connected in ${res.durationMs}ms`)
            : this.toast.alertError(res.message);
        },
        error: () => {
          this.connectionTestResult = {
            success: false,
            message: "Connection test failed",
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
    this.dialogRef.close({ ...this.form.value, stubType: "API" });
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }
}
