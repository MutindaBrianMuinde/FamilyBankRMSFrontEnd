import { Component, OnInit, OnDestroy } from "@angular/core";
import {
  UntypedFormBuilder,
  UntypedFormGroup,
  FormArray,
  FormGroup,
  Validators,
} from "@angular/forms";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { finalize, takeUntil } from "rxjs/operators";
import { MatDialog } from "@angular/material/dialog";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ReconService } from "../../../recon-status/recon.service";
import { MoverService } from "../mover.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

export enum SourceType {
  EMAIL = "EMAIL",
  SFTP = "SFTP",
  API = "API",
  DATABASE = "DATABASE",
}

export enum EmailAccountType {
  IMAP = "IMAP",
  POP3 = "POP3",
  OUTLOOK = "Outlook",
  GMAIL = "Gmail",
  OTHERS = "Others",
}

export const EmailServerMap: Record<EmailAccountType, string> = {
  [EmailAccountType.IMAP]: "imap.custom.com",
  [EmailAccountType.POP3]: "pop3.custom.com",
  [EmailAccountType.OUTLOOK]: "outlook.office365.com",
  [EmailAccountType.GMAIL]: "imap.gmail.com",
  [EmailAccountType.OTHERS]: "",
};

export enum AuthType {
  NONE = "NONE",
  API_KEY = "API_KEY",
  BEARER = "BEARER",
  BASIC = "BASIC",
  JWT_BEARER = "JWT_BEARER",
  OAUTH_CLIENT = "OAUTH_CLIENT",
}

export enum ApiAttributeType {
  PARAMS = "PARAMS",
  HEADERS = "HEADERS",
  BODY = "BODY",
}

interface FieldConfig {
  name: string;
  label: string;
  type: "text" | "number" | "password" | "select" | "textarea" | "checkbox";
  required: boolean;
  options?: string[] | any[];
}

interface FileSourceData {
  sourceType: SourceType;
  localPath?: string;
  remotePath?: string;
  hostname?: string;
  port?: number;
  username?: string;
  password?: string;
  apiKey?: string;
  query?: string;
  dateOffsetDays?: number;
  status?: boolean;
  reconFileConfigId?: number;
  databaseType?: string;
  databaseName?: string;
  collectionName?: string;
  authDatabase?: string;
  clientId?: string;
  clientSecret?: string;
  emailAccountType?: EmailAccountType;
  authType?: string;
  apiAttributes?: any[];
  renameFilesEnabled?: boolean;
  postRenameMoveEnabled?: boolean;
  stagingPath?: string;
}

interface ReconFileConfig {
  id: number;
  fileName: string;
  glMaintenanceName: string;
}

@Component({
  selector: "app-add-src-location",
  standalone: false,
  templateUrl: "./add-src-location.component.html",
  styleUrls: ["./add-src-location.component.scss"],
})
export class AddSrcLocationComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  mainForm: UntypedFormGroup;
  loading = false;
  isEditMode = false;
  isViewMode = false;
  loadingReconFileConfigs = false;
  fileSourceId: number | null = null;
  mode: "add" | "edit" | "view" = "add";

  configurationSaved = false;
  testingConnection = false;
  savedSourceLocationId: number | null = null;

  configSaved = false;
  savedApiConfig: any = null;
  private apiConfigCache: any = null;

  sourceTypes = Object.values(SourceType);
  emailAccountTypes = Object.values(EmailAccountType);
  reconFileConfigs: ReconFileConfig[] = [];

  showApiConfiguration = false;
  apiStep = 1;
  apiTesterForm: FormGroup;
  apiConfigForm: FormGroup;
  protocols: string[] = ["HTTPS", "HTTP"];
  httpMethods = ["GET", "POST", "PUT", "DELETE", "PATCH"];
  authTypes = Object.values(AuthType);
  attributeTypes = Object.values(ApiAttributeType);
  activeTab = "params";
  apiResponse: any = null;
  apiLoading = false;
  responseTime = 0;
  statusCode: number | null = null;

  configStep = 1;

  showCustomHostname = false;

  selectedReconFile: ReconFileConfig | null = null;

  // Field configurations for each source type - removed reconFileConfigId from arrays
  private fieldConfigs: { [key: string]: FieldConfig[] } = {
    [SourceType.SFTP]: [
      { name: "localPath", label: "Local Path", type: "text", required: true },
      {
        name: "remotePath",
        label: "Remote Path",
        type: "text",
        required: true,
      },
      { name: "hostname", label: "Hostname", type: "text", required: true },
      { name: "port", label: "Port", type: "number", required: true },
      { name: "username", label: "Username", type: "text", required: true },
      {
        name: "password",
        label: "Password",
        type: "password",
        required: false,
      },
      {
        name: "dateOffsetDays",
        label: "Date Intervals",
        type: "number",
        required: false,
      },
      {
        name: "renameFilesEnabled",
        label: "Enable File Rename Before Read",
        type: "checkbox",
        required: false,
      },
      {
        name: "postRenameMoveEnabled",
        label: "Move Files to Destination After Rename",
        type: "checkbox",
        required: false,
      },
      {
        name: "stagingPath",
        label: "Staging Path",
        type: "text",
        required: false,
      },
    ],
    [SourceType.DATABASE]: [
      { name: "localPath", label: "Local Path", type: "text", required: true },
      {
        name: "remotePath",
        label: "Remote Path",
        type: "text",
        required: true,
      },
      { name: "hostname", label: "Hostname", type: "text", required: true },
      { name: "port", label: "Port", type: "number", required: true },
      { name: "username", label: "Username", type: "text", required: true },
      {
        name: "password",
        label: "Password",
        type: "password",
        required: false,
      },
      {
        name: "databaseType",
        label: "Database Type",
        type: "text",
        required: true,
      },
      {
        name: "databaseName",
        label: "Database Name",
        type: "text",
        required: true,
      },
      {
        name: "authDatabase",
        label: "Auth Database",
        type: "text",
        required: false,
      },
      {
        name: "dateOffsetDays",
        label: "Date Intervals",
        type: "number",
        required: false,
      },
      { name: "query", label: "Query", type: "textarea", required: false },
    ],
    [SourceType.EMAIL]: [
      {
        name: "hostname",
        label: "Email Provider",
        type: "select",
        required: true,
        options: Object.values(EmailAccountType),
      },
      { name: "port", label: "Port", type: "number", required: true },
      { name: "username", label: "Email", type: "text", required: true },
      {
        name: "password",
        label: "Password",
        type: "password",
        required: false,
      },
      { name: "localPath", label: "Local Path", type: "text", required: true },
      {
        name: "dateOffsetDays",
        label: "Date Intervals",
        type: "number",
        required: false,
      },
      {
        name: "renameFilesEnabled",
        label: "Enable File Rename Before Read",
        type: "checkbox",
        required: false,
      },
      {
        name: "postRenameMoveEnabled",
        label: "Move Files to Destination After Rename",
        type: "checkbox",
        required: false,
      },
      {
        name: "stagingPath",
        label: "Staging Path",
        type: "text",
        required: false,
      },
    ],
  };

  private destroy$ = new Subject<void>();
  // showCustomHostname: boolean;

  constructor(
    private fb: UntypedFormBuilder,
    private router: Router,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
    private snackbar: NotificationToastService,
    private http: HttpClient,
    private dialog: MatDialog,
    private moveService: MoverService,
  ) {
    this.mainForm = this.createForm();
    this.apiTesterForm = this.createApiTesterForm();
    this.apiConfigForm = this.createApiConfigForm();
    this.mainForm.get("sourceType")?.setValue(SourceType.SFTP);
    this.onSourceTypeChange();
  }

  ngOnInit(): void {
    this.loadReconFileConfigs();

    const navState = history.state;
    console.log("Navigation state:", navState);

    if (navState && navState.data) {
      const funcType = navState.function_type;
      const data = navState.data;

      this.mode =
        funcType === "VIEW" ? "view" : funcType === "EDIT" ? "edit" : "add";
      this.isEditMode = funcType === "EDIT";
      this.isViewMode = funcType === "VIEW";
      this.fileSourceId = data?.id ?? null;

      this.populateForm(data);
    } else {
      this.mode = "add";
      this.mainForm.get("sourceType")?.setValue(SourceType.SFTP);
      this.onSourceTypeChange();
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createApiTesterForm(): FormGroup {
    return this.fb.group({
      method: ["GET"],
      url: [""],
      authType: [AuthType.NONE],
      apiKey: [""],
      apiKeyHeader: ["X-API-Key"],
      bearerToken: [""],
      basicUsername: [""],
      basicPassword: [""],
      jwtToken: [""],
      oauth2Token: [""],
      params: this.fb.array([]),
      headers: this.fb.array([this.createKeyValuePair()]),
      bodyType: ["JSON"],
      bodyJson: [""],
      bodyXml: [""],
      bodyFormData: [this.fb.group({})],
      bodyRaw: [""],
      dateOffsetDays: [0],
    });
  }

  private createApiConfigForm(): FormGroup {
    return this.fb.group({
      localPath: ["", Validators.required],
      remotePath: ["", Validators.required],
      hostname: ["", Validators.required],
      port: ["", Validators.required],
      protocol: ["https", Validators.required],
      method: ["POST", Validators.required],
      username: [""],
      password: [""],
      authType: [AuthType.NONE, Validators.required],
      apiKey: [""],
      apiKeyHeader: [""],
      bearerToken: [""],
      basicUsername: [""],
      basicPassword: [""],
      jwtToken: [""],
      oauth2Token: [""],
      oauth2ClientId: [""],
      oauth2ClientSecret: [""],
      bodyType: ["JSON", Validators.required],
      bodyJson: [""],
      bodyXml: [""],
      bodyFormData: [""],
      bodyRaw: [""],
      configHeaders: this.fb.array([this.createKeyValuePair()]),
      apiAttributes: this.fb.array([]),
      reconFileConfigId: ["", Validators.required],
      dateOffsetDays: [0, Validators.min(0)], // Added validation for non-negative numbers,
    });
  }

  onEmailProviderChange(provider: EmailAccountType): void {
    if (provider === EmailAccountType.OTHERS) {
      // Show custom hostname input
      this.showCustomHostname = true;
      this.mainForm.get("hostname")?.setValue("");
      this.mainForm.get("port")?.setValue("");
    } else if (provider) {
      this.showCustomHostname = false;

      const defaultPorts: Record<string, number> = {
        [EmailAccountType.GMAIL]: 993,
        [EmailAccountType.OUTLOOK]: 993,
        [EmailAccountType.IMAP]: 993,
        [EmailAccountType.POP3]: 995,
      };

      this.mainForm.get("port")?.setValue(defaultPorts[provider]);
    }
  }

  private createKeyValuePair(): FormGroup {
    return this.fb.group({
      headerName: [""],
      headerValue: [""],
    });
  }

  private createApiAttribute(): FormGroup {
    return this.fb.group({
      attributeName: ["", Validators.required],
      attributeValue: ["", Validators.required],
      type: ["PARAMS", Validators.required],
    });
  }

  get testerParams(): FormArray {
    return this.apiTesterForm.get("params") as FormArray;
  }

  get testerHeaders(): FormArray {
    return this.apiTesterForm.get("headers") as FormArray;
  }

  get configHeaders(): FormArray {
    return this.apiConfigForm.get("configHeaders") as FormArray;
  }

  get apiAttributes(): FormArray {
    return this.apiConfigForm.get("apiAttributes") as FormArray;
  }

  addTesterParam(): void {
    this.testerParams.push(this.createKeyValuePair());
  }

  removeTesterParam(index: number): void {
    this.testerParams.removeAt(index);
  }

  addTesterHeader(): void {
    this.testerHeaders.push(this.createKeyValuePair());
  }

  removeTesterHeader(index: number): void {
    if (this.testerHeaders.length > 1) {
      this.testerHeaders.removeAt(index);
    }
  }

  addConfigHeader(): void {
    this.configHeaders.push(this.createKeyValuePair());
  }

  removeConfigHeader(index: number): void {
    if (this.configHeaders.length > 1) {
      this.configHeaders.removeAt(index);
    }
  }

  addApiAttribute(): void {
    this.apiAttributes.push(this.createApiAttribute());
  }

  removeApiAttribute(index: number): void {
    this.apiAttributes.removeAt(index);
  }

  getTesterAuthType(): string {
    return this.apiTesterForm.get("authType")?.value || AuthType.NONE;
  }

  getConfigAuthType(): string {
    return this.apiConfigForm.get("authType")?.value || AuthType.NONE;
  }

  changeApiStep(step: number): void {
    this.apiStep = step;
    if (step === 2) {
      this.configStep = 1;
    }
  }

  changeConfigStep(step: number): void {
    this.configStep = step;
  }

  sendApiRequest(): void {
    const method = this.apiTesterForm.value.method;
    let url = this.apiTesterForm.value.url;

    if (!url) {
      this.snackbar.alertError("Please enter a URL");
      return;
    }

    const params = this.testerParams.value.filter((p: any) => p.key);
    if (params.length > 0) {
      const queryString = params
        .map(
          (p: any) =>
            `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`,
        )
        .join("&");
      url += (url.includes("?") ? "&" : "?") + queryString;
    }

    let httpHeaders = new HttpHeaders();
    const headers = this.testerHeaders.value.filter((h: any) => h.key);
    headers.forEach((h: any) => {
      httpHeaders = httpHeaders.set(h.key, h.value);
    });

    const authType = this.getTesterAuthType();
    httpHeaders = this.addAuthHeaders(
      httpHeaders,
      authType,
      this.apiTesterForm.value,
    );

    const bodyType = this.apiTesterForm.value.bodyType || "JSON";
    let body: any = "";
    switch (bodyType) {
      case "JSON":
        body = this.apiTesterForm.value.bodyJson;
        try {
          body = body ? JSON.parse(body) : {};
        } catch {
          this.snackbar.alertError("Invalid JSON in request body");
          return;
        }
        break;
      case "XML":
        body = this.apiTesterForm.value.bodyXml || "";
        httpHeaders = httpHeaders.set("Content-Type", "application/xml");
        break;
      case "FORM_DATA":
        body = new FormData();
        const formDataObj = this.apiTesterForm.value.bodyFormData || {};
        Object.keys(formDataObj).forEach((key) => {
          body.append(key, formDataObj[key]);
        });
        break;
      case "RAW":
        body = this.apiTesterForm.value.bodyRaw || "";
        break;
    }

    this.apiLoading = true;
    this.apiResponse = null;
    this.statusCode = null;
    const startTime = Date.now();

    let request;
    switch (method) {
      case "GET":
        request = this.http.get(url, {
          headers: httpHeaders,
          observe: "response",
        });
        break;
      case "POST":
        request = this.http.post(url, body, {
          headers: httpHeaders,
          observe: "response",
        });
        break;
      case "PUT":
        request = this.http.put(url, body, {
          headers: httpHeaders,
          observe: "response",
        });
        break;
      case "DELETE":
        request = this.http.delete(url, {
          headers: httpHeaders,
          observe: "response",
        });
        break;
      case "PATCH":
        request = this.http.patch(url, body, {
          headers: httpHeaders,
          observe: "response",
        });
        break;
      default:
        request = this.http.get(url, {
          headers: httpHeaders,
          observe: "response",
        });
    }

    request.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: any) => {
        this.responseTime = Date.now() - startTime;
        this.statusCode = response.status;
        this.apiResponse = response.body;
        this.apiLoading = false;
        this.snackbar.alertSuccess(`Request successful - ${response.status}`);
      },
      error: (error: any) => {
        this.responseTime = Date.now() - startTime;
        this.statusCode = error.status || 0;
        this.apiResponse = error.error || { message: error.message };
        this.apiLoading = false;
        this.snackbar.alertError(
          `Request failed - ${error.status || "Network Error"}`,
        );
      },
    });
  }

  private addAuthHeaders(
    headers: HttpHeaders,
    authType: string,
    formValue: any,
  ): HttpHeaders {
    switch (authType) {
      case AuthType.API_KEY:
        if (formValue.apiKey && formValue.apiKeyHeader) {
          headers = headers.set(formValue.apiKeyHeader, formValue.apiKey);
        }
        break;
      case AuthType.BEARER:
        if (formValue.bearerToken) {
          headers = headers.set(
            "Authorization",
            `Bearer ${formValue.bearerToken}`,
          );
        }
        break;
      case AuthType.BASIC:
        if (formValue.basicUsername && formValue.basicPassword) {
          const credentials = btoa(
            `${formValue.basicUsername}:${formValue.basicPassword}`,
          );
          headers = headers.set("Authorization", `Basic ${credentials}`);
        }
        break;
      case AuthType.JWT_BEARER:
        if (formValue.jwtToken) {
          headers = headers.set(
            "Authorization",
            `Bearer ${formValue.jwtToken}`,
          );
        }
        break;
      case AuthType.OAUTH_CLIENT:
        if (formValue.oauth2Token) {
          headers = headers.set(
            "Authorization",
            `Bearer ${formValue.oauth2Token}`,
          );
        }
        break;
    }
    return headers;
  }

  private loadReconFileConfigs(searchTerm?: string) {
    this.loadingReconFileConfigs = true;

    const params = {
      page: 0,
      size: 1000,
      direction: "asc",
      sortBy: "fileName",
      searchValue: searchTerm ? searchTerm : "",
    };

    this.configService
      .searchFileConfigurations(params)
      .pipe(
        finalize(() => (this.loadingReconFileConfigs = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (res: any) => {
          const configs = res?.data || res;
          console.log("configs", configs);

          this.reconFileConfigs = configs.map((config: any) => ({
            id: config.id,
            fileName: config.fileName,
            glMaintenanceName: config.glMaintenanceName,
          }));
          console.log("recon files", this.reconFileConfigs);
        },
        error: (error: any) => {
          console.error("Failed to load recon file configs:", error);
          this.snackbar.alertError("Failed to load recon file configs");
        },
      });
  }

  onReconFileChange(reconFileId: number): void {
    this.selectedReconFile =
      this.reconFileConfigs.find((c) => c.id === reconFileId) || null;
  }

  private createForm(): UntypedFormGroup {
    const formConfig: any = {
      sourceType: [SourceType.SFTP, Validators.required],
      reconFileConfigId: ["", Validators.required],
    };
    formConfig.status = [this.isEditMode || this.isViewMode ? true : false];
    return this.fb.group(formConfig);
  }

  onSourceTypeChange(): void {
    const sourceType = this.mainForm.get("sourceType")?.value;
    if (!sourceType) return;

    this.connectionTested = false;

    this.showApiConfiguration = sourceType === SourceType.API;

    if (!this.showApiConfiguration) {
      Object.keys(this.mainForm.controls).forEach((key) => {
        if (
          key !== "sourceType" &&
          key !== "status" &&
          key !== "reconFileConfigId"
        ) {
          this.mainForm.removeControl(key);
        }
      });

      const fields = this.fieldConfigs[sourceType] || [];
      fields.forEach((field) => {
        const validators = field.required ? [Validators.required] : [];
        let defaultValue: any = "";
        if (field.name === "dateOffsetDays") {
          defaultValue = 0;
        } else if (field.type === "checkbox") {
          defaultValue = false;
        }
        this.mainForm.addControl(
          field.name,
          this.fb.control(defaultValue, validators),
        );
      });
    } else {
      this.apiStep = 1;
      this.configStep = 1;
    }
  }

  getCurrentStepFields(): FieldConfig[] {
    const sourceType = this.mainForm.get("sourceType")?.value;
    if (!sourceType) return [];

    return this.fieldConfigs[sourceType] || [];
  }

  connectionTested = false;

  // Update onSubmit method - Auto-opens dialog after successful submission
  onSubmit(): void {
    if (this.showApiConfiguration) {
      if (!this.apiConfigForm.valid) {
        this.snackbar.alertError("Please complete all required fields");
        this.apiConfigForm.markAllAsTouched();
        return;
      }

      this.apiConfigCache = {
        ...this.apiConfigForm.value,
        apiAttributes: this.apiAttributes.value,
        configHeaders: this.configHeaders.value,
      };

      this.goToTester();
      Promise.resolve().then(() => this.prefillApiTester(this.apiConfigCache));
    } else {
      const sourceType = this.mainForm.get("sourceType")?.value;

      if (!this.mainForm.valid) {
        this.snackbar.alertError("Please complete all required fields");
        Object.keys(this.mainForm.controls).forEach((key) =>
          this.mainForm.get(key)?.markAsTouched(),
        );
        return;
      }

      // SFTP/DATABASE: Check if connection tested
      if (
        (sourceType === SourceType.SFTP ||
          sourceType === SourceType.DATABASE) &&
        !this.connectionTested
      ) {
        this.snackbar.alertError(
          "Please test the connection first before submitting",
        );
        return;
      }

      this.loading = true;
      const fileSourceData: FileSourceData = { ...this.mainForm.value };

      // Map hostname for EMAIL source type
      if (
        fileSourceData.sourceType === SourceType.EMAIL &&
        fileSourceData.hostname
      ) {
        if (this.showCustomHostname) {
          // hostname is already the custom value - no mapping needed
        } else {
          const emailProvider =
            fileSourceData.hostname as unknown as EmailAccountType;
          fileSourceData.hostname = EmailServerMap[emailProvider];
        }
      }

      if (!this.isEditMode) delete fileSourceData.status;

      const apiCall = this.isEditMode
        ? this.configService.updateFileSource(this.fileSourceId, fileSourceData)
        : this.configService.createFileSource(fileSourceData);

      apiCall.pipe(takeUntil(this.destroy$)).subscribe({
        next: (response: any) => {
          this.loading = false;
          this.savedSourceLocationId =
            response?.result?.id || response?.id || this.fileSourceId;
          this.configurationSaved = true;

          const successMessage = this.isEditMode
            ? `${sourceType} Source updated successfully!`
            : `${sourceType} Source created successfully!`;

          this.snackbar.alertSuccess(successMessage);
          this.router.navigate([
            "/admin/configurations/src-location/file-sources",
          ]);

          // AUTO-OPEN MOVE FILES DIALOG for all source types
          // setTimeout(() => {
          //   this.openMoveFilesDialog(sourceType);
          // }, 500);
        },
        error: (error: any) => {
          this.loading = false;
          console.error("Failed to save File Source:", error);
          this.snackbar.alertError(
            error.error?.message || "Failed to save File Source",
          );
        },
      });
    }
  }

  // Update testConfiguration method - Only for SFTP/DATABASE
  testConfiguration(): void {
    const sourceType = this.mainForm.get("sourceType")?.value;

    if (!this.mainForm.valid) {
      this.snackbar.alertError(
        "Please fill in all required fields before testing",
      );
      Object.keys(this.mainForm.controls).forEach((key) =>
        this.mainForm.get(key)?.markAsTouched(),
      );
      return;
    }

    this.testingConnection = true;

    if (sourceType === SourceType.SFTP) {
      const testPayload = {
        hostname: this.mainForm.get("hostname")?.value,
        port: Number(this.mainForm.get("port")?.value),
        username: this.mainForm.get("username")?.value,
        password: this.mainForm.get("password")?.value,
        remotePath: this.mainForm.get("remotePath")?.value,
        localPath: this.mainForm.get("localPath")?.value,
        dateOffsetDays: Number(this.mainForm.get("dateOffsetDays")?.value) || 0,
      };

      this.reconService
        .testSftpConnection(testPayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: any) => {
            this.testingConnection = false;
            this.connectionTested = true;
            this.snackbar.alertSuccess(
              "Connection test successful! You can now submit the configuration.",
            );
          },
          error: (error: any) => {
            this.testingConnection = false;
            this.connectionTested = false;
            this.snackbar.alertError(
              error.error?.message || "Connection test failed",
            );
          },
        });
    } else if (sourceType === SourceType.DATABASE) {
      const testPayload = {
        hostname: this.mainForm.get("hostname")?.value,
        port: Number(this.mainForm.get("port")?.value),
        username: this.mainForm.get("username")?.value,
        password: this.mainForm.get("password")?.value,
        databaseType: this.mainForm.get("databaseType")?.value,
        databaseName: this.mainForm.get("databaseName")?.value,
        authDatabase: this.mainForm.get("authDatabase")?.value || "",
        dateOffsetDays: Number(this.mainForm.get("dateOffsetDays")?.value) || 0,
      };

      this.reconService
        .testDatabaseConnection(testPayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: any) => {
            this.testingConnection = false;
            this.connectionTested = true;
            this.snackbar.alertSuccess(
              "Connection test successful! You can now submit the configuration.",
            );
          },
          error: (error: any) => {
            this.testingConnection = false;
            this.connectionTested = false;
            this.snackbar.alertError(
              error.error?.message || "Connection test failed",
            );
          },
        });
    }
  }

  openMoveFilesDialog(sourceType: SourceType): void {
    this.moveService.openMoveFilesDialog(
      sourceType,
      () => {
        this.router.navigate([
          "/admin/configurations/src-location/file-sources",
        ]);
      },
      this.savedSourceLocationId!,
      this.mainForm.get("username")?.value, // ← Passed from the form
    );
  }

  private populateForm(fileSource: any): void {
    this.mainForm.get("sourceType")?.setValue(fileSource.sourceType);
    this.connectionTested = false;

    const patchForm = () => {
      console.log("Patching form with data:", fileSource);

      this.onSourceTypeChange();

      const formData = {
        ...fileSource,
        reconFileConfigId: fileSource.reconFileConfig?.id ?? null,
      };

      // Reverse map hostname for EMAIL source type when editing
      if (fileSource.sourceType === SourceType.EMAIL && fileSource.hostname) {
        const reverseMap = Object.entries(EmailServerMap).find(
          ([_, value]) => value === fileSource.hostname,
        );

        if (reverseMap) {
          // Known provider - use the mapped value
          formData.hostname = reverseMap[0];
          this.showCustomHostname = false;
        } else {
          // Custom hostname - set to "Others" in select and show custom input
          // First, set the dropdown to "Others"
          this.mainForm.get("hostname")?.setValue(EmailAccountType.OTHERS);
          this.showCustomHostname = true;
          // Then set the actual custom hostname value
          setTimeout(() => {
            this.mainForm.get("hostname")?.setValue(fileSource.hostname);
          }, 100);
        }
      }

      console.log("Prepared form data for patching:", formData);
      this.mainForm.patchValue(formData);

      // Set saved state for edit mode
      if (this.isEditMode || this.isViewMode) {
        // this.configurationSaved = true;
        this.savedSourceLocationId = fileSource.id;
      }

      if (fileSource.sourceType === SourceType.API) {
        this.apiConfigForm.patchValue(fileSource);

        this.testerHeaders.clear();
        (fileSource.configHeaders || []).forEach((h: any) => {
          this.testerHeaders.push(
            this.fb.group({ key: h.key, value: h.value }),
          );
        });

        this.testerParams.clear();
        (fileSource.apiAttributes || []).forEach((attr: any) => {
          this.testerParams.push(
            this.fb.group({
              key: attr.attributeName,
              value: attr.attributeValue,
            }),
          );
        });

        this.prefillApiTester(fileSource);
      }

      if (this.isViewMode) {
        this.mainForm.disable();
        this.apiConfigForm.disable();
      }
    };

    if (this.reconFileConfigs.length === 0) {
      this.loading = true;
      this.configService
        .getAllFileConfigurations()
        .pipe(
          takeUntil(this.destroy$),
          finalize(() => (this.loading = false)),
        )
        .subscribe({
          next: (res: any) => {
            const configs = res.result?.data || [];
            this.reconFileConfigs = configs.map((c: any) => ({
              id: c.id,
              fileName: c.fileName,
              glMaintenanceName: c.glMaintenanceName,
            }));
            patchForm();
          },
          error: () => patchForm(),
        });
    } else {
      patchForm();
    }
  }

  saveApiConfiguration(): void {
    if (!this.apiConfigForm.valid) {
      this.snackbar.alertError("Configuration is invalid. Please review.");
      return;
    }

    this.loading = true;

    const fileSourceData: any = {
      sourceType: SourceType.API,
      localPath: this.apiConfigForm.value.localPath,
      remotePath: this.apiConfigForm.value.remotePath,
      hostname: this.apiConfigForm.value.hostname,
      port: Number(this.apiConfigForm.value.port),
      username: this.apiConfigForm.value.username,
      password: this.apiConfigForm.value.password,
      dateOffsetDays: Number(this.apiConfigForm.value.dateOffsetDays) || 0,
      clientId: this.apiConfigForm.value.oauth2ClientId || "",
      clientSecret: this.apiConfigForm.value.oauth2ClientSecret || "",
      apiKey: this.apiConfigForm.value.apiKey || "",
      query: "",
      status: true,
      reconFileConfigId: Number(this.apiConfigForm.value.reconFileConfigId),
      databaseType: "",
      databaseName: "",
      collectionName: "",
      authDatabase: "",
      bodyType: this.apiConfigForm.value.bodyType || "JSON",
      httpMethod: this.apiConfigForm.value.method,
      protocol: this.apiConfigForm.value.protocol,
      responseFormat: "",
      responseDataPath: "",
      tokenPath: "",
      authType: this.apiConfigForm.value.authType || "NONE",
      targetType: "FILE",
      apiHeaders: (this.configHeaders.value || []).map((h: any) => ({
        headerName: h.headerName || h.key || "",
        headerValue: h.headerValue || h.value || "",
      })),
      apiAttributes: (this.apiAttributes.value || []).map((attr: any) => ({
        attributeName: attr.attributeName || attr.key || "",
        attributeValue: attr.attributeValue || attr.value || "",
        type: attr.type || "PARAMS",
      })),
    };

    if (!this.isEditMode) delete fileSourceData.status;

    const apiCall = this.isEditMode
      ? this.configService.updateFileSource(this.fileSourceId, fileSourceData)
      : this.configService.createFileSource(fileSourceData);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        this.snackbar.alertSuccess("API Configuration saved successfully!");
        this.router.navigate([
          "/admin/configurations/src-location/file-sources",
        ]);
      },
      error: (error: any) => {
        this.loading = false;
        console.error("Failed to save API Source:", error);
        this.snackbar.alertError(
          error.error?.message || "Failed to save API Source",
        );
      },
    });
  }

  prefillApiTester(config: any): void {
    let bodyContent = "";
    switch (config.bodyType) {
      case "JSON":
        bodyContent = config.bodyJson || "";
        break;
      case "XML":
        bodyContent = config.bodyXml || "";
        break;
      case "FORM_DATA":
        bodyContent = config.bodyFormData
          ? Object.entries(config.bodyFormData)
              .map(([k, v]) => `${k}=${v}`)
              .join("&")
          : "";
        break;
      case "RAW":
        bodyContent = config.bodyRaw || "";
        break;
    }

    this.apiTesterForm.patchValue({
      method: config.httpMethod || "POST",
      url: config.remotePath || "",
      authType: config.authType || AuthType.NONE,
      apiKeyHeader: config.apiHeaders?.[0]?.headerName || "",
      apiKey: config.apiKey || "",
      bearerToken: config.bearerToken || "",
      basicUsername: config.basicUsername || "",
      basicPassword: config.basicPassword || "",
      jwtToken: config.jwtToken || "",
      oauth2ClientId: config.oauth2ClientId || "",
      oauth2ClientSecret: config.oauth2ClientSecret || "",
      oauth2Token: config.oauth2Token || "",
      bodyType: config.bodyType || "JSON",
      bodyJson: config.bodyJson || "",
      bodyXml: config.bodyXml || "",
      bodyFormData: config.bodyFormData || {},
      bodyRaw: config.bodyRaw || "",
      dateOffsetDays: config.dateOffsetDays || 0,
    });

    this.testerHeaders.clear();
    (config.apiHeaders || []).forEach((h: any) => {
      this.testerHeaders.push(
        this.fb.group({ key: h.headerName, value: h.headerValue }),
      );
    });

    this.testerParams.clear();
    (config.apiAttributes || []).forEach((attr: any) => {
      this.testerParams.push(
        this.fb.group({ key: attr.attributeName, value: attr.attributeValue }),
      );
    });
  }

  goToTester(): void {
    this.apiStep = 2;
  }

  goBackToConfiguration(): void {
    this.apiStep = 1;

    if (!this.apiConfigCache) return;

    this.apiConfigForm.patchValue(this.apiConfigCache);

    this.configHeaders.clear();
    (this.apiConfigCache.configHeaders || []).forEach((h: any) =>
      this.configHeaders.push(
        this.fb.group({ key: h.headerName, value: h.headerValue }),
      ),
    );

    this.apiAttributes.clear();
    (this.apiConfigCache.apiAttributes || []).forEach((attr: any) => {
      const group = this.createApiAttribute();
      group.patchValue({
        attributeName: attr.attributeName,
        attributeValue: attr.attributeValue,
        type: attr.type || "PARAMS",
      });
      this.apiAttributes.push(group);
    });
  }

  onApiTestSuccess(): void {
    if (this.apiConfigCache) {
      this.saveApiConfiguration();
    }
  }

  onCancel(): void {
    if (this.mainForm.dirty || this.apiConfigForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",
        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message:
            "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate([
            "/admin/configurations/src-location/file-sources",
          ]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/src-location/file-sources"]);
    }
  }

  trackByIndex(index: number): number {
    return index;
  }
}
