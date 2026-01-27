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
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";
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
}


export const EmailServerMap: Record<EmailAccountType, string> = {
  [EmailAccountType.IMAP]: "imap.custom.com", 
  [EmailAccountType.POP3]: "pop3.custom.com", 
  [EmailAccountType.OUTLOOK]: "outlook.office365.com",
  [EmailAccountType.GMAIL]: "imap.gmail.com",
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
  currentStep = 1;
  totalSteps = 1;
  isEditMode = false;
  isViewMode = false;
  fileSourceId: number | null = null;
  mode: "add" | "edit" | "view" = "add";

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

  // Configuration sub-steps
  configStep = 1; 

  // Field configurations for each source type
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
      {
        name: "reconFileConfigId",
        label: "Recon File Config",
        type: "select",
        required: true,
        options: [],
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
      { name: "password", label: "Password", type: "password", required: true },
      {
        name: "reconFileConfigId",
        label: "Recon File",
        type: "select",
        required: true,
        options: [],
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
  { name: "reconFileConfigId",label: "Recon File Config",type: "select", required: true, options: [],},
],
  };

  private destroy$ = new Subject<void>();

  constructor(
    private fb: UntypedFormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService,
    private configService: ConfigshandlerService,
    private snackBar: MatSnackBar,
    private http: HttpClient,
    private cd: ChangeDetectorRef,
    private dialog: MatDialog,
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
      // Auth fields
      apiKey: [""],
      apiKeyHeader: ["X-API-Key"],
      bearerToken: [""],
      basicUsername: [""],
      basicPassword: [""],
      jwtToken: [""],
      oauth2Token: [""],
      // Request data
      params: this.fb.array([]),
      headers: this.fb.array([this.createKeyValuePair()]),
      bodyType: ["JSON"],
      bodyJson: [""],
      bodyXml: [""],
      bodyFormData: [this.fb.group({})], // can be empty FormGroup
      bodyRaw: [""],
    });
  }

  private createApiConfigForm(): FormGroup {
    return this.fb.group({
      localPath: ["", Validators.required],
      remotePath: ["", Validators.required],
      hostname: ["", Validators.required],
      port: ["", Validators.required], // Added port field with default
      protocol: ["https", Validators.required], // Added protocol field
      method: ["POST", Validators.required],
      username: [""],
      password: [""],
      authType: [AuthType.NONE, Validators.required],
      // Auth fields
      apiKey: [""],
      apiKeyHeader: [""],
      bearerToken: [""],
      basicUsername: [""],
      basicPassword: [""],
      jwtToken: [""],
      oauth2Token: [""],
      oauth2ClientId: [""],
      oauth2ClientSecret: [""],
      // Body
      bodyType: ["JSON", Validators.required],
      bodyJson: [""],
      bodyXml: [""],
      bodyFormData: [""],
      bodyRaw: [""],
      // Headers
      configHeaders: this.fb.array([this.createKeyValuePair()]),
      // API Attributes
      apiAttributes: this.fb.array([]),
      reconFileConfigId: ["", Validators.required],
    });
  }



onEmailProviderChange(provider: EmailAccountType): void {
  if (provider) {
    // Optionally set default ports based on provider
    const defaultPorts: Record<EmailAccountType, number> = {
      [EmailAccountType.GMAIL]: 993,
      [EmailAccountType.OUTLOOK]: 993,
      [EmailAccountType.IMAP]: 993,
      [EmailAccountType.POP3]: 995,
    };
    
    this.mainForm.get('port')?.setValue(defaultPorts[provider]);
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

  // Getters for FormArrays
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

  // Array manipulation methods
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

  // Navigation methods
  changeApiStep(step: number): void {
    this.apiStep = step;
    if (step === 2) {
      this.configStep = 1; // Reset to first config step when switching to config
    }
  }

  changeConfigStep(step: number): void {
    this.configStep = step;
  }

  // sendApiRequest(): void {
  //   const method = this.apiTesterForm.value.method;
  //   let url = this.apiTesterForm.value.url;

  //   if (!url) {
  //     this.snackBar.open("Please enter a URL", "Close", { duration: 2000 });
  //     return;
  //   }

  //   // Build query params
  //   const params = this.testerParams.value.filter((p: any) => p.key);
  //   if (params.length > 0) {
  //     const queryString = params
  //       .map(
  //         (p: any) =>
  //           `${encodeURIComponent(p.key)}=${encodeURIComponent(p.value)}`
  //       )
  //       .join("&");
  //     url += (url.includes("?") ? "&" : "?") + queryString;
  //   }

  //   // Build headers
  //   let httpHeaders = new HttpHeaders();
  //   const headers = this.testerHeaders.value.filter((h: any) => h.key);
  //   headers.forEach((h: any) => {
  //     httpHeaders = httpHeaders.set(h.key, h.value);
  //   });

  //   // Add auth headers
  //   const authType = this.getTesterAuthType();
  //   httpHeaders = this.addAuthHeaders(
  //     httpHeaders,
  //     authType,
  //     this.apiTesterForm.value
  //   );

  //   this.apiLoading = true;
  //   this.apiResponse = null;
  //   this.statusCode = null;
  //   const startTime = Date.now();

  //   let request;
  //   const body = this.apiTesterForm.value.body;

  //   try {
  //     switch (method) {
  //       case "GET":
  //         request = this.http.get(url, {
  //           headers: httpHeaders,
  //           observe: "response",
  //         });
  //         break;
  //       case "POST":
  //         request = this.http.post(url, body ? JSON.parse(body) : {}, {
  //           headers: httpHeaders,
  //           observe: "response",
  //         });
  //         break;
  //       case "PUT":
  //         request = this.http.put(url, body ? JSON.parse(body) : {}, {
  //           headers: httpHeaders,
  //           observe: "response",
  //         });
  //         break;
  //       case "DELETE":
  //         request = this.http.delete(url, {
  //           headers: httpHeaders,
  //           observe: "response",
  //         });
  //         break;
  //       case "PATCH":
  //         request = this.http.patch(url, body ? JSON.parse(body) : {}, {
  //           headers: httpHeaders,
  //           observe: "response",
  //         });
  //         break;
  //       default:
  //         request = this.http.get(url, {
  //           headers: httpHeaders,
  //           observe: "response",
  //         });
  //     }

  //     request.pipe(takeUntil(this.destroy$)).subscribe({
  //       next: (response: any) => {
  //         this.responseTime = Date.now() - startTime;
  //         this.statusCode = response.status;
  //         this.apiResponse = response.body;
  //         this.apiLoading = false;
  //         this.snackBar.open(
  //           `Request successful - ${response.status}`,
  //           "Close",
  //           { duration: 2000 }
  //         );
  //       },
  //       error: (error: any) => {
  //         this.responseTime = Date.now() - startTime;
  //         this.statusCode = error.status || 0;
  //         this.apiResponse = error.error || { message: error.message };
  //         this.apiLoading = false;
  //         this.snackBar.open(
  //           `Request failed - ${error.status || "Network Error"}`,
  //           "Close",
  //           { duration: 3000 }
  //         );
  //       },
  //     });
  //   } catch (e) {
  //     this.apiLoading = false;
  //     this.snackBar.open("Invalid JSON in request body", "Close", {
  //       duration: 3000,
  //     });
  //   }
  // }

  sendApiRequest(): void {
    const method = this.apiTesterForm.value.method;
    let url = this.apiTesterForm.value.url;

    if (!url) {
      this.snackBar.open("Please enter a URL", "Close", { duration: 2000 });
      return;
    }

    // Build query params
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

    // Build headers
    let httpHeaders = new HttpHeaders();
    const headers = this.testerHeaders.value.filter((h: any) => h.key);
    headers.forEach((h: any) => {
      httpHeaders = httpHeaders.set(h.key, h.value);
    });

    // Add auth headers
    const authType = this.getTesterAuthType();
    httpHeaders = this.addAuthHeaders(
      httpHeaders,
      authType,
      this.apiTesterForm.value,
    );

    // Determine body based on bodyType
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
          { duration: 3000 },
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
          this.updateReconFileConfigOptions();
        },
        error: (error: any) => {
          console.error("Failed to load recon file configs:", error);
          this.snackBar.open("Failed to load recon file configs", "Close", {
            duration: 3000,
          });
        },
      });
  }

  private updateReconFileConfigOptions(): void {
    Object.keys(this.fieldConfigs).forEach((sourceType) => {
      const fields = this.fieldConfigs[sourceType];
      const reconField = fields.find((f) => f.name === "reconFileConfigId");
      if (reconField) {
        reconField.options = this.reconFileConfigs;
      }
    });
  }

  private createForm(): UntypedFormGroup {
    const formConfig: any = {
      sourceType: [SourceType.SFTP, Validators.required],
    };
    formConfig.status = [this.isEditMode ? true : false];
    formConfig.status = [this.isViewMode ? true : false];
    return this.fb.group(formConfig);
  }

  onSourceTypeChange(): void {
    const sourceType = this.mainForm.get("sourceType")?.value;
    if (!sourceType) return;

    this.showApiConfiguration = sourceType === SourceType.API;

    if (!this.showApiConfiguration) {
      Object.keys(this.mainForm.controls).forEach((key) => {
        if (key !== "sourceType" && key !== "status") {
          this.mainForm.removeControl(key);
        }
      });

      const fields = this.fieldConfigs[sourceType] || [];
      fields.forEach((field) => {
        const validators = field.required ? [Validators.required] : [];
        this.mainForm.addControl(field.name, this.fb.control("", validators));
      });

      this.calculateSteps();
      this.currentStep = 1;
    } else {
      this.apiStep = 1;
      this.configStep = 1;
    }
  }

  private calculateSteps(): void {
    const sourceType = this.mainForm.get("sourceType")?.value;
    if (!sourceType) {
      this.totalSteps = 1;
      return;
    }

    const fields = this.fieldConfigs[sourceType] || [];
    const totalFields = 1 + fields.length;
    this.totalSteps = Math.max(1, Math.ceil(totalFields / 6));
  }

  getCurrentStepFields(): FieldConfig[] {
    const sourceType = this.mainForm.get("sourceType")?.value;
    if (!sourceType) return [];

    const allFields = this.fieldConfigs[sourceType] || [];

    if (this.currentStep === 1) {
      return allFields.slice(0, 6);
    }

    const startIndex = 6 + (this.currentStep - 2) * 6;
    const endIndex = startIndex + 6;
    return allFields.slice(startIndex, endIndex);
  }

  getStepArray(): number[] {
    return Array.from({ length: this.totalSteps }, (_, i) => i + 1);
  }

  isCurrentStepValid(): boolean {
    if (this.isViewMode) return true;
    const currentFields = this.getCurrentStepFields();
    const sourceTypeValid = this.mainForm.get("sourceType")?.valid || false;

    if (this.currentStep === 1 && !sourceTypeValid) {
      return false;
    }

    return currentFields.every((field) => {
      const control = this.mainForm.get(field.name);
      return !control || control.valid;
    });
  }

  changeStep(direction: number): void {
    const newStep = this.currentStep + direction;
    if (newStep >= 1 && newStep <= this.totalSteps) {
      if (direction > 0 && !this.isCurrentStepValid()) {
        this.snackBar.open("Please complete all required fields", "Close", {
          duration: 2000,
        });
        return;
      }
      this.currentStep = newStep;
    }
  }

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
        formData.hostname = reverseMap[0]; // Set to the EmailAccountType key (e.g., "Gmail")
      }
    }


      console.log("Prepared form data for patching:", formData);
      this.mainForm.patchValue(formData);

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
            this.updateReconFileConfigOptions();
            patchForm();
          },
          error: () => patchForm(),
        });
    } else {
      patchForm();
    }
  }

  onSubmit(): void {
    if (this.showApiConfiguration) {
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
          this.mainForm.get(key)?.markAsTouched(),
        );
        return;
      }

      this.loading = true;
      const fileSourceData: FileSourceData = { ...this.mainForm.value };

       // Map hostname for EMAIL source type
    if (fileSourceData.sourceType === SourceType.EMAIL && fileSourceData.hostname) {
      const emailProvider = fileSourceData.hostname as unknown as EmailAccountType;
      fileSourceData.hostname = EmailServerMap[emailProvider];
    }

      if (!this.isEditMode) delete fileSourceData.status;

      const apiCall = this.isEditMode
        ? this.configService.updateFileSource(this.fileSourceId, fileSourceData)
        : this.configService.createFileSource(fileSourceData);

      apiCall.pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.loading = false;
          this.snackBar.open(
            this.isEditMode
              ? "File Source updated successfully!"
              : "File Source created successfully!",
            "Close",
            { duration: 2000 },
          );
          this.router.navigate(["/admin/configurations/src-location/view"]);
        },
        error: (error: any) => {
          this.loading = false;
          console.error("Failed to save File Source:", error);
          this.snackBar.open(
            error.error?.message || "Failed to save File Source",
            "Close",
            { duration: 5000 },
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

    // const fileSourceData: any = {
    //   sourceType: SourceType.API,
    //   ...this.apiConfigForm.value,
    //   apiAttributes: this.apiAttributes.value,
    //   configHeaders: this.configHeaders.value,
    // };
    const fileSourceData: any = {
      sourceType: SourceType.API,
      localPath: this.apiConfigForm.value.localPath,
      remotePath: this.apiConfigForm.value.remotePath,
      hostname: this.apiConfigForm.value.hostname,
      port: Number(this.apiConfigForm.value.port), // make numeric
      username: this.apiConfigForm.value.username,
      password: this.apiConfigForm.value.password,
      clientId: this.apiConfigForm.value.oauth2ClientId || "",
      clientSecret: this.apiConfigForm.value.oauth2ClientSecret || "",
      apiKey: this.apiConfigForm.value.apiKey || "",
      query: "", // optional, can fill if needed
      status: true,
      reconFileConfigId: Number(this.apiConfigForm.value.reconFileConfigId),
      databaseType: "",
      databaseName: "",
      collectionName: "",
      authDatabase: "",
      bodyType: this.apiConfigForm.value.bodyType || "JSON",
      httpMethod: this.apiConfigForm.value.method, // rename method -> httpMethod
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
          { duration: 5000 },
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

    // Headers
    this.testerHeaders.clear();
    (config.apiHeaders || []).forEach((h: any) => {
      this.testerHeaders.push(
        this.fb.group({ key: h.headerName, value: h.headerValue }),
      );
    });

    // Params from API attributes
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

    // this.apiAttributes.clear();
    // (this.apiConfigCache.apiAttributes || []).forEach((attr: any) => {
    //   const group = this.createApiAttribute();
    //   group.patchValue(attr);
    //   this.apiAttributes.push(group);
    // });
    this.apiAttributes.clear();
(this.apiConfigCache.apiAttributes || []).forEach((attr: any) => {
  const group = this.createApiAttribute();
  group.patchValue({
    attributeName: attr.attributeName,
    attributeValue: attr.attributeValue,
    type: attr.type || "PARAMS"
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

  trackByIndex(index: number): number {
    return index;
  }
}
