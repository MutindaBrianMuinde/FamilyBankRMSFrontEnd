import {
  Component,
  OnInit,
  OnDestroy,
  Inject,
  ChangeDetectorRef,
} from "@angular/core";
import {
  UntypedFormBuilder,
  UntypedFormGroup,
  FormArray,
  FormGroup,
  Validators,
} from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject, interval } from "rxjs";
import { takeUntil, switchMap, takeWhile } from "rxjs/operators";
import {
  MatDialog,
  MatDialogRef,
  MAT_DIALOG_DATA,
} from "@angular/material/dialog";
import { MatSnackBar } from "@angular/material/snack-bar";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../../glconfigs/services/configshandler.service";
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ReconService } from "../../../recon-status/recon.service";
import { 
  MoveFilesDialogComponent, 
  MoveFilesDialogData, 
  MoveFilesDialogResult 
} from './move-files-dialog/move-files-dialog.component';
// import {Share}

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
  type: "text" | "number" | "password" | "select" | "textarea";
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
}

interface ReconFileConfig {
  id: number;
  fileName: string;
}

@Component({
  selector: "app-add-src-location",
  standalone: false,
  templateUrl: "./add-src-location.component.html",
  styleUrls: ["./add-src-location.component.scss"],
})
export class AddSrcLocationComponent implements OnInit, OnDestroy {
  mainForm: UntypedFormGroup;
  loading = false;
  isEditMode = false;
  isViewMode = false;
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
      { name: "password", label: "Password", type: "password", required: true },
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
      { name: "password", label: "Password", type: "password", required: true },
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
      { name: "password", label: "Password", type: "password", required: true },
      { name: "localPath", label: "Local Path", type: "text", required: true },
    ],
  };

  private destroy$ = new Subject<void>();
  // showCustomHostname: boolean;

  constructor(
    private fb: UntypedFormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService,
    private configService: ConfigshandlerService,
    private reconService: ReconService,
    private snackBar: MatSnackBar,
    private http: HttpClient,
    private cd: ChangeDetectorRef,
    private dialog: MatDialog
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
      this.snackBar.open("Please enter a URL", "Close", { duration: 2000 });
      return;
    }

    const params = this.testerParams.value.filter((p: any) => p.key);
    if (params.length > 0) {
      const queryString = params
        .map(
          (p: any) =>
            `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`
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
      this.apiTesterForm.value
    );

    const bodyType = this.apiTesterForm.value.bodyType || "JSON";
    let body: any = "";
    switch (bodyType) {
      case "JSON":
        body = this.apiTesterForm.value.bodyJson;
        try {
          body = body ? JSON.parse(body) : {};
        } catch {
          this.snackBar.open("Invalid JSON in request body", "Close", {
            duration: 3000,
          });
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
        this.snackBar.open(`Request successful - ${response.status}`, "Close", {
          duration: 2000,
        });
      },
      error: (error: any) => {
        this.responseTime = Date.now() - startTime;
        this.statusCode = error.status || 0;
        this.apiResponse = error.error || { message: error.message };
        this.apiLoading = false;
        this.snackBar.open(
          `Request failed - ${error.status || "Network Error"}`,
          "Close",
          { duration: 3000 }
        );
      },
    });
  }

  private addAuthHeaders(
    headers: HttpHeaders,
    authType: string,
    formValue: any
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
            `Bearer ${formValue.bearerToken}`
          );
        }
        break;
      case AuthType.BASIC:
        if (formValue.basicUsername && formValue.basicPassword) {
          const credentials = btoa(
            `${formValue.basicUsername}:${formValue.basicPassword}`
          );
          headers = headers.set("Authorization", `Basic ${credentials}`);
        }
        break;
      case AuthType.JWT_BEARER:
        if (formValue.jwtToken) {
          headers = headers.set("Authorization", `Bearer ${formValue.jwtToken}`);
        }
        break;
      case AuthType.OAUTH_CLIENT:
        if (formValue.oauth2Token) {
          headers = headers.set(
            "Authorization",
            `Bearer ${formValue.oauth2Token}`
          );
        }
        break;
    }
    return headers;
  }

  private loadReconFileConfigs(): void {
    this.configService
      .getAllFileConfigurations()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const configs = res.result?.data || res;
          this.reconFileConfigs = configs.map((config: any) => ({
            id: config.id,
            fileName: config.fileName,
          }));
        },
        error: (error: any) => {
          console.error("Failed to load recon file configs:", error);
          this.snackBar.open("Failed to load recon file configs", "Close", {
            duration: 3000,
          });
        },
      });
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

    this.showApiConfiguration = sourceType === SourceType.API;

    if (!this.showApiConfiguration) {
      // Keep sourceType, reconFileConfigId, and status - remove others
      Object.keys(this.mainForm.controls).forEach((key) => {
        if (key !== "sourceType" && key !== "status" && key !== "reconFileConfigId") {
          this.mainForm.removeControl(key);
        }
      });

      const fields = this.fieldConfigs[sourceType] || [];
      fields.forEach((field) => {
        const validators = field.required ? [Validators.required] : [];
        this.mainForm.addControl(field.name, this.fb.control("", validators));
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

  // onSubmit(): void {
  //   if (this.showApiConfiguration) {
  //     if (!this.apiConfigForm.valid) {
  //       this.snackBar.open("Please complete all required fields", "Close", {
  //         duration: 2000,
  //       });
  //       this.apiConfigForm.markAllAsTouched();
  //       return;
  //     }

  //     this.apiConfigCache = {
  //       ...this.apiConfigForm.value,
  //       apiAttributes: this.apiAttributes.value,
  //       configHeaders: this.configHeaders.value,
  //     };

  //     this.goToTester();

  //     Promise.resolve().then(() => this.prefillApiTester(this.apiConfigCache));
  //   } else {
  //     if (!this.mainForm.valid) {
  //       this.snackBar.open("Please complete all required fields", "Close", {
  //         duration: 2000,
  //       });
  //       Object.keys(this.mainForm.controls).forEach((key) =>
  //         this.mainForm.get(key)?.markAsTouched()
  //       );
  //       return;
  //     }

  //     this.loading = true;
  //     const fileSourceData: FileSourceData = { ...this.mainForm.value };
  //     const sourceType = this.mainForm.get("sourceType")?.value;

  //     // Map hostname for EMAIL source type
  //     if (
  //       fileSourceData.sourceType === SourceType.EMAIL &&
  //       fileSourceData.hostname
  //     ) {
  //       // If "Others" is selected, use the custom hostname value
  //       if (this.showCustomHostname) {  // ← NEW CONDITION
  //         // hostname is already the custom value entered by user
  //         // no mapping needed
  //       } else {  // ← NEW ELSE BLOCK
  //         const emailProvider = fileSourceData.hostname as unknown as EmailAccountType;
  //         fileSourceData.hostname = EmailServerMap[emailProvider];
  //       }
  //     }

  //     if (!this.isEditMode) delete fileSourceData.status;

  //     const apiCall = this.isEditMode
  //       ? this.configService.updateFileSource(this.fileSourceId, fileSourceData)
  //       : this.configService.createFileSource(fileSourceData);

  //     apiCall.pipe(takeUntil(this.destroy$)).subscribe({
  //       next: (response: any) => {
  //         this.loading = false;
  //         this.savedSourceLocationId = response?.result?.id || response?.id || this.fileSourceId;
  //         this.configurationSaved = true;

  //         // For EMAIL, skip test and go directly to move files dialog
  //         if (sourceType === SourceType.EMAIL) {
  //           this.snackBar.open(
  //             this.isEditMode
  //               ? "Email Source updated successfully! Select date range to download emails."
  //               : "Email Source created successfully! Select date range to download emails.",
  //             "Close",
  //             { duration: 3000 }
  //           );
  //           // Open move files dialog directly
  //           setTimeout(() => {
  //             this.openMoveFilesDialog(sourceType);
  //           }, 500);
  //         } else {
  //           // For SFTP and DATABASE, show test button
  //           this.snackBar.open(
  //             this.isEditMode
  //               ? "File Source updated successfully! You can now test the configuration."
  //               : "File Source created successfully! You can now test the configuration.",
  //             "Close",
  //             { duration: 3000 }
  //           );
  //         }
  //       },
  //       error: (error: any) => {
  //         this.loading = false;
  //         console.error("Failed to save File Source:", error);
  //         this.snackBar.open(
  //           error.error?.message || "Failed to save File Source",
  //           "Close",
  //           { duration: 5000 }
  //         );
  //       },
  //     });
  //   }
  // }



  onSubmit(): void {
  if (this.showApiConfiguration) {
    // API configuration logic...
    if (!this.apiConfigForm.valid) {
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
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
    if (!this.mainForm.valid) {
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
      Object.keys(this.mainForm.controls).forEach((key) =>
        this.mainForm.get(key)?.markAsTouched()
      );
      return;
    }

    this.loading = true;
    const fileSourceData: FileSourceData = { ...this.mainForm.value };
    const sourceType = this.mainForm.get("sourceType")?.value;

    // Map hostname for EMAIL source type
    if (fileSourceData.sourceType === SourceType.EMAIL && fileSourceData.hostname) {
      // If "Others" is selected, use the custom hostname value
      if (this.showCustomHostname) {
        // hostname is already the custom value entered by user - no mapping needed
      } else {
        const emailProvider = fileSourceData.hostname as unknown as EmailAccountType;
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
        this.savedSourceLocationId = response?.result?.id || response?.id || this.fileSourceId;
        this.configurationSaved = true;

        // WORKFLOW: For EMAIL, skip test and go directly to move files dialog
        if (sourceType === SourceType.EMAIL) {
          this.snackBar.open(
            this.isEditMode
              ? "Email Source updated successfully! Select date range to download emails."
              : "Email Source created successfully! Select date range to download emails.",
            "Close",
            { duration: 3000 }
          );
          // Open move files dialog directly after short delay
          setTimeout(() => {
            this.openMoveFilesDialog(sourceType);
          }, 500);
        } else {
          // WORKFLOW: For SFTP and DATABASE, show test button first
          this.snackBar.open(
            this.isEditMode
              ? "File Source updated successfully! You can now test the configuration."
              : "File Source created successfully! You can now test the configuration.",
            "Close",
            { duration: 3000 }
          );
          // configurationSaved is already set to true, which will show the Test button
        }
      },
      error: (error: any) => {
        this.loading = false;
        console.error("Failed to save File Source:", error);
        this.snackBar.open(
          error.error?.message || "Failed to save File Source",
          "Close",
          { duration: 5000 }
        );
      },
    });
  }
}

  testConfiguration(): void {
    const sourceType = this.mainForm.get("sourceType")?.value;
    
    if (!this.savedSourceLocationId) {
      this.snackBar.open("Please save the configuration first", "Close", {
        duration: 2000,
      });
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
      };

      this.reconService
        .testSftpConnection(testPayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: any) => {
            this.testingConnection = false;
            this.snackBar.open("Connection test successful!", "Close", {
              duration: 2000,
            });
            this.openMoveFilesDialog(sourceType);
          },
          error: (error: any) => {
            this.testingConnection = false;
            this.snackBar.open(
              error.error?.message || "Connection test failed",
              "Close",
              { duration: 5000 }
            );
          },
        });
    } else if (sourceType === SourceType.EMAIL) {
      const testPayload = {
        hostname: this.mainForm.get("hostname")?.value,
        port: Number(this.mainForm.get("port")?.value),
        username: this.mainForm.get("username")?.value,
        password: this.mainForm.get("password")?.value,
      };

      this.reconService
        .testEmailConnection(testPayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: any) => {
            this.testingConnection = false;
            this.snackBar.open("Connection test successful!", "Close", {
              duration: 2000,
            });
            this.openMoveFilesDialog(sourceType);
          },
          error: (error: any) => {
            this.testingConnection = false;
            this.snackBar.open(
              error.error?.message || "Connection test failed",
              "Close",
              { duration: 5000 }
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
      };

      this.reconService
        .testDatabaseConnection(testPayload)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response: any) => {
            this.testingConnection = false;
            this.snackBar.open("Connection test successful!", "Close", {
              duration: 2000,
            });
            this.openMoveFilesDialog(sourceType);
          },
          error: (error: any) => {
            this.testingConnection = false;
            this.snackBar.open(
              error.error?.message || "Connection test failed",
              "Close",
              { duration: 5000 }
            );
          },
        });
    }
  }

 openMoveFilesDialog(sourceType: SourceType): void {
  const dialogData: MoveFilesDialogData = {
    title: 'Move Files',
    message: sourceType === SourceType.EMAIL 
      ? 'Select the date range for emails to download:' 
      : `Select the date for files to download from ${sourceType}:`,
    confirmText: 'Move Folder',
    cancelText: 'Cancel',
    showFileOption: true,
    fileButtonText: 'Move File',
    sourceType: sourceType
  };

  const dialogRef = this.dialog.open(MoveFilesDialogComponent, {
    disableClose: true,
    width: '560px',
    maxWidth: '90vw',
    panelClass: 'move-files-dialog',
    data: dialogData
  });

  dialogRef.afterClosed().subscribe((result: MoveFilesDialogResult) => {
    if (result && result.confirmed) {
      this.moveFiles(
        sourceType,
        result.dateFrom,
        result.dateTo,
        result.moveType
      );
    }
  });
}

  // moveFiles(
  //   sourceType: SourceType,
  //   dateFrom?: string,
  //   dateTo?: string,
  //   moveType: "folder" | "file" = "folder"
  // ): void {
  //   this.loading = true;

  //   const dateStr = dateFrom || new Date().toISOString().split("T")[0];

  //   let downloadObservable;

  //   if (sourceType === SourceType.SFTP) {
  //     if (moveType === "folder") {
  //       downloadObservable = this.reconService.downloadSftpFolder(
  //         this.savedSourceLocationId!,
  //         dateStr,
  //       );
  //     } else {
  //       downloadObservable = this.reconService.downloadSftpFile(
  //         this.savedSourceLocationId!,
  //         dateStr
  //       );
  //     }
  //   } else if (sourceType === SourceType.EMAIL) {
  //     const dateToStr = dateTo || dateStr;
  //         const configuredEmail = this.mainForm.get("username")?.value;

  //     if (moveType === "folder") {
  //       downloadObservable = this.reconService.downloadEmailFolder(
  //         configuredEmail,    
  //         dateStr,
  //         dateToStr,
  //       );
  //     } else {
  //       downloadObservable = this.reconService.downloadEmailFile(
  //         this.savedSourceLocationId!,
  //         dateStr
  //       );
  //     }
  //   } else if (sourceType === SourceType.DATABASE) {
  //     if (moveType === "folder") {
  //       downloadObservable = this.reconService.downloadDatabaseFolder(
  //         this.savedSourceLocationId!,
  //         dateStr,
  //         false
  //       );
  //     } else {
  //       downloadObservable = this.reconService.downloadDatabaseFile(
  //         this.savedSourceLocationId!,
  //         dateStr
  //       );
  //     }
  //   }

  //   if (downloadObservable) {
  //     downloadObservable.pipe(takeUntil(this.destroy$)).subscribe({
  //       next: (response: any) => {
  //         this.loading = false;

  //         // Check if operation is async and we need to poll for progress
  //         if (response.taskId) {
  //           this.pollDownloadProgress(sourceType, response.taskId);
  //         } else {
  //           this.snackBar.open(
  //             `Files moved successfully! ${moveType === "folder" ? "Folder" : "File"} downloaded.`,
  //             "Close",
  //             { duration: 2000 }
  //           );
  //           this.router.navigate(["/admin/configurations/src-location/view"]);
  //         }
  //       },
  //       error: (error: any) => {
  //         this.loading = false;
  //         this.snackBar.open(
  //           error.error?.message || "Failed to move files",
  //           "Close",
  //           { duration: 5000 }
  //         );
  //       },
  //     });
  //   }
  // }


  moveFiles(
  sourceType: SourceType,
  dateFrom?: string,
  dateTo?: string,
  moveType: "folder" | "file" = "folder"
): void {
  this.loading = true;

  const dateStr = dateFrom || new Date().toISOString().split("T")[0];

  let downloadObservable;

  if (sourceType === SourceType.SFTP) {
    if (moveType === "folder") {
      downloadObservable = this.reconService.downloadSftpFolder(
        this.savedSourceLocationId!,
        dateStr
      );
    } else {
      downloadObservable = this.reconService.downloadSftpFile(
        this.savedSourceLocationId!,
        dateStr
      );
    }
  } else if (sourceType === SourceType.EMAIL) {
    const dateToStr = dateTo || dateStr;
    // Get the configured email username from the form
    const configuredEmail = this.mainForm.get("username")?.value;

    if (moveType === "folder") {
      // Pass configured email address instead of source ID
      downloadObservable = this.reconService.downloadEmailFolder(
        configuredEmail,
        dateStr,
        dateToStr
      );
    } else {
      downloadObservable = this.reconService.downloadEmailFile(
        configuredEmail,
        dateStr
      );
    }
  } else if (sourceType === SourceType.DATABASE) {
    if (moveType === "folder") {
      downloadObservable = this.reconService.downloadDatabaseFolder(
        this.savedSourceLocationId!,
        dateStr,
        false
      );
    } else {
      downloadObservable = this.reconService.downloadDatabaseFile(
        this.savedSourceLocationId!,
        dateStr
      );
    }
  }

  if (downloadObservable) {
    downloadObservable.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: any) => {
        this.loading = false;

        // Check if operation is async and we need to poll for progress
        if (response.taskId) {
          this.pollDownloadProgress(sourceType, response.taskId);
        } else {
          this.snackBar.open(
            `Files moved successfully! ${moveType === "folder" ? "Folder" : "File"} downloaded.`,
            "Close",
            { duration: 2000 }
          );
          this.router.navigate(["/admin/configurations/src-location/view"]);
        }
      },
      error: (error: any) => {
        this.loading = false;
        this.snackBar.open(
          error.error?.message || "Failed to move files",
          "Close",
          { duration: 5000 }
        );
      },
    });
  }
}

// 4. Fix the populateForm method to handle "Others" option
private populateForm(fileSource: any): void {
  this.mainForm.get("sourceType")?.setValue(fileSource.sourceType);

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
        ([_, value]) => value === fileSource.hostname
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
      this.configurationSaved = true;
      this.savedSourceLocationId = fileSource.id;
    }

    if (fileSource.sourceType === SourceType.API) {
      this.apiConfigForm.patchValue(fileSource);

      this.testerHeaders.clear();
      (fileSource.configHeaders || []).forEach((h: any) => {
        this.testerHeaders.push(
          this.fb.group({ key: h.key, value: h.value })
        );
      });

      this.testerParams.clear();
      (fileSource.apiAttributes || []).forEach((attr: any) => {
        this.testerParams.push(
          this.fb.group({
            key: attr.attributeName,
            value: attr.attributeValue,
          })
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
    this.configService
      .getAllFileConfigurations()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const configs = res.result?.data || [];
          this.reconFileConfigs = configs.map((c: any) => ({
            id: c.id,
            fileName: c.fileName,
          }));
          patchForm();
        },
        error: () => patchForm(),
      });
  } else {
    patchForm();
  }
}

  pollDownloadProgress(sourceType: SourceType, taskId: string): void {
    let progressObservable;

    if (sourceType === SourceType.SFTP) {
      progressObservable = this.reconService.getSftpDownloadProgress(taskId);
    } else if (sourceType === SourceType.EMAIL) {
      progressObservable = this.reconService.getEmailDownloadProgress(taskId);
    } else if (sourceType === SourceType.DATABASE) {
      progressObservable = this.reconService.getDatabaseDownloadProgress(taskId);
    }

    if (progressObservable) {
      // Show progress dialog
      const progressDialogRef = this.dialog.open(ProgressDialogComponent, {
        disableClose: true,
        width: "400px",
        data: { taskId, sourceType },
      });

      // Poll every 2 seconds
      interval(2000)
        .pipe(
          switchMap(() => progressObservable!),
          takeWhile(
            (progress: any) =>
              progress.status !== "COMPLETED" &&
              progress.status !== "FAILED",
            true
          ),
          takeUntil(this.destroy$)
        )
        .subscribe({
          next: (progress: any) => {
            progressDialogRef.componentInstance.updateProgress(progress);

            if (
              progress.status === "COMPLETED" ||
              progress.status === "FAILED"
            ) {
              this.loading = false;
              progressDialogRef.close();

              if (progress.status === "COMPLETED") {
                this.snackBar.open("Files moved successfully!", "Close", {
                  duration: 2000,
                });
                this.router.navigate([
                  "/admin/configurations/src-location/view",
                ]);
              } else {
                this.snackBar.open(
                  progress.message || "Failed to move files",
                  "Close",
                  { duration: 5000 }
                );
              }
            }
          },
          error: (error: any) => {
            this.loading = false;
            progressDialogRef.close();
            this.snackBar.open(
              error.error?.message || "Failed to track progress",
              "Close",
              { duration: 5000 }
            );
          },
        });
    }
  }

  saveApiConfiguration(): void {
    if (!this.apiConfigForm.valid) {
      this.snackBar.open("Configuration is invalid. Please review.", "Close", {
        duration: 2000,
      });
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
        this.snackBar.open("API Configuration saved successfully!", "Close", {
          duration: 3000,
        });
        this.router.navigate(["/admin/configurations/src-location/view"]);
      },
      error: (error: any) => {
        this.loading = false;
        console.error("Failed to save API Source:", error);
        this.snackBar.open(
          error.error?.message || "Failed to save API Source",
          "Close",
          { duration: 5000 }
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
    });

    this.testerHeaders.clear();
    (config.apiHeaders || []).forEach((h: any) => {
      this.testerHeaders.push(
        this.fb.group({ key: h.headerName, value: h.headerValue })
      );
    });

    this.testerParams.clear();
    (config.apiAttributes || []).forEach((attr: any) => {
      this.testerParams.push(
        this.fb.group({ key: attr.attributeName, value: attr.attributeValue })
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
        this.fb.group({ key: h.headerName, value: h.headerValue })
      )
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
          this.router.navigate(["/admin/configurations/src-location/view"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/src-location/view"]);
    }
  }

  // private populateForm(fileSource: any): void {
  //   this.mainForm.get("sourceType")?.setValue(fileSource.sourceType);

  //   const patchForm = () => {
  //     console.log("Patching form with data:", fileSource);

  //     this.onSourceTypeChange();

  //     const formData = {
  //       ...fileSource,
  //       reconFileConfigId: fileSource.reconFileConfig?.id ?? null,
  //     };

  //    // Reverse map hostname for EMAIL source type when editing
  //     if (fileSource.sourceType === SourceType.EMAIL && fileSource.hostname) {
  //       const reverseMap = Object.entries(EmailServerMap).find(
  //         ([_, value]) => value === fileSource.hostname
  //       );
        
  //       if (reverseMap) { 
  //         formData.hostname = reverseMap[0];
  //         this.showCustomHostname = false;  
  //       } else {  
  //         // Custom hostname - set to "Others" and show input
  //         formData.hostname = fileSource.hostname;  
  //         this.showCustomHostname = true;  
  //       }
  //     }

  //     console.log("Prepared form data for patching:", formData);
  //     this.mainForm.patchValue(formData);

  //     // Set saved state for edit mode
  //     if (this.isEditMode || this.isViewMode) {
  //       this.configurationSaved = true;
  //       this.savedSourceLocationId = fileSource.id;
  //     }

  //     if (fileSource.sourceType === SourceType.API) {
  //       this.apiConfigForm.patchValue(fileSource);

  //       this.testerHeaders.clear();
  //       (fileSource.configHeaders || []).forEach((h: any) => {
  //         this.testerHeaders.push(
  //           this.fb.group({ key: h.key, value: h.value })
  //         );
  //       });

  //       this.testerParams.clear();
  //       (fileSource.apiAttributes || []).forEach((attr: any) => {
  //         this.testerParams.push(
  //           this.fb.group({
  //             key: attr.attributeName,
  //             value: attr.attributeValue,
  //           })
  //         );
  //       });

  //       this.prefillApiTester(fileSource);
  //     }

  //     if (this.isViewMode) {
  //       this.mainForm.disable();
  //       this.apiConfigForm.disable();
  //     }
  //   };

  //   if (this.reconFileConfigs.length === 0) {
  //     this.configService
  //       .getAllFileConfigurations()
  //       .pipe(takeUntil(this.destroy$))
  //       .subscribe({
  //         next: (res: any) => {
  //           const configs = res.result?.data || [];
  //           this.reconFileConfigs = configs.map((c: any) => ({
  //             id: c.id,
  //             fileName: c.fileName,
  //           }));
  //           patchForm();
  //         },
  //         error: () => patchForm(),
  //       });
  //   } else {
  //     patchForm();
  //   }
  // }

  trackByIndex(index: number): number {
    return index;
  }
}

// // Move Files Dialog Component
// @Component({
//   selector: "app-move-files-dialog",
//   template: `
//     <div class="dialog-container">
//       <h2 class="dialog-title">{{ data.title }}</h2>
//       <div class="dialog-content">
//         <p class="dialog-message">{{ data.message }}</p>

//         <!-- Single Date Picker for SFTP/DATABASE -->
//         <div class="date-inputs" *ngIf="data.sourceType !== 'EMAIL'">
//           <div class="form-group">
//             <mat-form-field appearance="outline" class="full-width">
//               <mat-label>Select Date</mat-label>
//               <input
//                 matInput
//                 [matDatepicker]="picker"
//                 [(ngModel)]="selectedDate"
//                 placeholder="Select date"
//                 required
//               />
//               <mat-datepicker-toggle matSuffix [for]="picker"></mat-datepicker-toggle>
//               <mat-datepicker #picker></mat-datepicker>
//               <mat-hint>Files from this date will be downloaded</mat-hint>
//             </mat-form-field>
//           </div>
//         </div>

//         <!-- Date Range Picker for EMAIL -->
//         <div class="date-inputs" *ngIf="data.sourceType === 'EMAIL'">
//           <div class="form-group">
//             <mat-form-field appearance="outline" class="full-width">
//               <mat-label>From Date</mat-label>
//               <input
//                 matInput
//                 [matDatepicker]="fromPicker"
//                 [(ngModel)]="dateFrom"
//                 [max]="dateTo"
//                 placeholder="Select from date"
//                 required
//               />
//               <mat-datepicker-toggle matSuffix [for]="fromPicker"></mat-datepicker-toggle>
//               <mat-datepicker #fromPicker></mat-datepicker>
//             </mat-form-field>
//           </div>

//           <div class="form-group">
//             <mat-form-field appearance="outline" class="full-width">
//               <mat-label>To Date</mat-label>
//               <input
//                 matInput
//                 [matDatepicker]="toPicker"
//                 [(ngModel)]="dateTo"
//                 [min]="dateFrom"
//                 placeholder="Select to date"
//                 required
//               />
//               <mat-datepicker-toggle matSuffix [for]="toPicker"></mat-datepicker-toggle>
//               <mat-datepicker #toPicker></mat-datepicker>
//             </mat-form-field>
//           </div>
//         </div>
//       </div>

//       <div class="dialog-actions">
//         <button mat-button (click)="onCancel()">
//           {{ data.cancelText }}
//         </button>
//         <button
//           mat-raised-button
//           color="accent"
//           (click)="onConfirmFile()"
//           [disabled]="!isDateValid()"
//         >
//           {{ data.fileButtonText || 'Move File' }}
//         </button>
//         <button
//           mat-raised-button
//           color="primary"
//           (click)="onConfirmFolder()"
//           [disabled]="!isDateValid()"
//         >
//           {{ data.confirmText }}
//         </button>
//       </div>
//     </div>
//   `,
//   styles: [
//     `
//       .dialog-container {
//         padding: 24px;
//         min-width: 450px;
//       }

//       .dialog-title {
//         font-size: 20px;
//         font-weight: 600;
//         color: #2A5CAA;
//         margin: 0 0 16px 0;
//       }

//       .dialog-content {
//         margin-bottom: 24px;
//       }

//       .dialog-message {
//         color: #4b5563;
//         margin-bottom: 16px;
//       }

//       .date-inputs {
//         display: flex;
//         flex-direction: column;
//         gap: 16px;
//         margin-top: 16px;
//       }

//       .form-group {
//         width: 100%;
//       }

//       .full-width {
//         width: 100%;
//       }

//       .dialog-actions {
//         display: flex;
//         justify-content: flex-end;
//         gap: 12px;
// //       }
// //     `,
// //   ],
// // })
// // export class MoveFilesDialogComponent {

  
// //   selectedDate: Date = new Date();
// //   dateFrom: Date = new Date();
// //   dateTo: Date = new Date();

// //   constructor(
// //     public dialogRef: MatDialogRef<MoveFilesDialogComponent>,
// //     @Inject(MAT_DIALOG_DATA) public data: any
// //   ) {}

//   isDateValid(): boolean {
//     if (this.data.sourceType === "EMAIL") {
//       return !!(this.dateFrom && this.dateTo);
//     } else {
//       return !!this.selectedDate;
//     }
//   }

//   onCancel(): void {
//     this.dialogRef.close({ confirmed: false });
//   }

//   onConfirmFolder(): void {
//     this.dialogRef.close({
//       confirmed: true,
//       dateFrom: this.data.sourceType === "EMAIL" 
//         ? this.formatDate(this.dateFrom) 
//         : this.formatDate(this.selectedDate),
//       dateTo: this.data.sourceType === "EMAIL" 
//         ? this.formatDate(this.dateTo) 
//         : null,
//       moveType: "folder",
//     });
//   }

//   onConfirmFile(): void {
//     this.dialogRef.close({
//       confirmed: true,
//       dateFrom: this.data.sourceType === "EMAIL" 
//         ? this.formatDate(this.dateFrom) 
//         : this.formatDate(this.selectedDate),
//       dateTo: this.data.sourceType === "EMAIL" 
//         ? this.formatDate(this.dateTo) 
//         : null,
//       moveType: "file",
//     });
//   }

//   private formatDate(date: Date): string {
//     if (!date) return '';
//     const year = date.getFullYear();
//     const month = String(date.getMonth() + 1).padStart(2, '0');
//     const day = String(date.getDate()).padStart(2, '0');
//     return `${year}-${month}-${day}`;
//   }
// }
// Progress Dialog Component
@Component({
  selector: "app-progress-dialog",
  template: `
    <div class="progress-container">
      <h2 class="progress-title">Downloading Files</h2>
      <div class="progress-content">
        <p class="progress-status">{{ progressData.status || 'IN_PROGRESS' }}</p>
        <div class="progress-bar-container">
          <div class="progress-bar" [style.width.%]="progressData.progress || 0"></div>
        </div>
        <p class="progress-text">{{ progressData.progress || 0 }}%</p>
        <p *ngIf="progressData.totalFiles" class="progress-details">
          {{ progressData.processedFiles || 0 }} / {{ progressData.totalFiles }} files
        </p>
        <p *ngIf="progressData.message" class="progress-message">
          {{ progressData.message }}
        </p>
      </div>
    </div>
  `,
  styles: [
    `
      .progress-container {
        padding: 24px;
        min-width: 350px;
      }
      .progress-title {
        font-size: 18px;
        font-weight: 600;
        color: #2A5CAA;
        margin: 0 0 20px 0;
      }
      .progress-content {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .progress-status {
        font-weight: 500;
        color: #374151;
      }
      .progress-bar-container {
        width: 100%;
        height: 24px;
        background-color: #e5e7eb;
        border-radius: 12px;
        overflow: hidden;
      }
      .progress-bar {
        height: 100%;
        background-color: #2A5CAA;
        transition: width 0.3s ease;
      }
      .progress-text {
        text-align: center;
        font-weight: 600;
        color: #2A5CAA;
      }
      .progress-details {
        text-align: center;
        color: #6b7280;
        font-size: 14px;
      }
      .progress-message {
        color: #4b5563;
        font-size: 13px;
        font-style: italic;
      }
    `,
  ],
})
export class ProgressDialogComponent {
  progressData: any = {
    status: "IN_PROGRESS",
    progress: 0,
    totalFiles: 0,
    processedFiles: 0,
    message: "",
  };

  constructor(
    public dialogRef: MatDialogRef<ProgressDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  updateProgress(progress: any): void {
    this.progressData = progress;
  }
}