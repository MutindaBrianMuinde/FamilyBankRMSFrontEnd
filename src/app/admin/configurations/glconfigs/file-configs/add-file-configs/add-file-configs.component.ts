import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import {
  takeUntil,
  debounceTime,
  distinctUntilChanged,
  finalize,
} from "rxjs/operators";
import { Observable } from "rxjs";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatSnackBar } from "@angular/material/snack-bar";
import { MatchingConfigurationsService } from "../../../matching-configurations.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

export enum FileType {
  CORE = "CORE",
  THIRD_PARTY = "THIRDPARTY",
  FLOAT = "FLOAT",
  BRIDGE = "BRIDGE",
}

export enum SourceType {
  source = "SOURCE",
  destination = "DESTINATION",
  bridge = "BRIDGE",
}

interface LookupItem {
  id: number;
  name: string;
  code?: string;
}

interface SessionItem {
  id: number;
  name: string;
}

interface FileConfigurationData {
  glMaintenanceId: number;
  fileType: FileType;
  sourceType: SourceType;
  fileName: string;
  fileExtension: string;
  fileHasDate: boolean;
  fileDateFormat: string;
  status: boolean;
  // sessionId?: number | null;
}

@Component({
  standalone: false,
  selector: "app-add-file-configs",
  templateUrl: "./add-file-configs.component.html",
  styleUrl: "./add-file-configs.component.scss",
})
export class AddFileConfigsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  configForm: FormGroup;
  SourceTypes: SourceType[] = Object.values(SourceType);
  fileTypes: FileType[] = Object.values(FileType);
  fileExtensions: string[] = [".xml", ".txt", ".pdf", ".xlsx", ".xls", ".csv"];
  dateFormats: string[] = [
    "yyyy-MM-dd",
    "dd-MM-yyyy",
    "MM-dd-yyyy",
    "yyyy/MM/dd",
    "dd/MM/yyyy",
    "MM/dd/yyyy",
    "yyyyMMdd",
    "ddMMyyyy",
    "MMddyyyy",
    "dd-MMM-yyyy",
    "MMM-dd-yyyy",
    "yyyy-MMM-dd",
    "dd/MMM/yyyy",
    "MMM/dd/yyyy",
    "yyyy/MMM/dd",
    "dd.MM.yyyy",
    "MM.dd.yyyy",
    "yyyy.MM.dd",
    "dd-MM-yy",
  ];
  loading = false;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;
  currentUploadStep = 1;
  showBulkUpload = false;
  glAccounts: LookupItem[] = [];
  loadingGLAccounts = false;

  sessions: SessionItem[] = [];
  loadingSessions = false;
  hasSessions = false;

  mode: "add" | "edit" | "view" = "add";
  fileConfigurationId?: number;
  selectedFile: File | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private snackBar: MatSnackBar,
  ) {
    this.configForm = this.createForm();
  }

  ngOnInit(): void {
    const path = this.route.snapshot.routeConfig?.path || "";
    if (path.includes("edit-config")) {
      this.mode = "edit";
    } else if (path.includes("view-config")) {
      this.mode = "view";
    } else {
      this.mode = "add";
    }

    this.setupRouteParams();
    this.loadGLAccounts();
    this.listenToGLChanges();
    this.setupFileDateFormatValidation();
  }

  private listenToGLChanges(): void {
    this.configForm
      .get("glMaintenanceId")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((glId: number | null) => {
        // Reset session state
        this.sessions = [];
        this.hasSessions = false;
        this.configForm.get("sessionId")?.setValue(null);

        if (glId) {
          this.fetchSessionsForGL(glId);
        }
      });
  }

  private setupFileDateFormatValidation(): void {
    this.configForm
      .get("fileHasDate")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((hasDate: boolean) => {
        const fileDateFormatControl = this.configForm.get("fileDateFormat");
        if (hasDate) {
          fileDateFormatControl?.setValidators([Validators.required]);
        } else {
          fileDateFormatControl?.clearValidators();
        }
        fileDateFormatControl?.updateValueAndValidity();
      });
  }

  private fetchSessionsForGL(glMaintenanceId: number): void {
    this.loadingSessions = true;
    this.configservice
      .getSessionsPergl(glMaintenanceId)
      .pipe(
        finalize(() => (this.loadingSessions = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response?.result || response;
          const sessionList = Array.isArray(data) ? data : [];
          if (sessionList.length > 0) {
            this.sessions = sessionList.map((s: any) => ({
              id: s.id,
              name: s.sessionName || s.name || `Session ${s.id}`,
            }));
            this.hasSessions = true;
          } else {
            this.sessions = [];
            this.hasSessions = false;
          }
        },
        error: () => {
          // If endpoint errors (e.g. no sessions), treat as no sessions
          this.sessions = [];
          this.hasSessions = false;
        },
      });
  }

  private setupRouteParams(): void {
    this.route.queryParamMap.subscribe((params) => {
      const id = params.get("id");
      const modeParam = params.get("mode");
      if (modeParam) this.mode = modeParam as "add" | "edit" | "view";
      if (id) {
        this.fileConfigurationId = +id;
        this.loadFileConfiguration(+id);
      }
    });
  }

  private loadFileConfiguration(id: number): void {
    this.configservice
      .getFileConfigurationById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const data = res.result || res;
          this.populateForm(data);

          if (data.glMaintenanceId) {
            this.fetchSessionsForGLThenPatch(
              data.glMaintenanceId,
              data.sessionId,
            );
          }

          if (this.mode === "view") {
            this.configForm.disable();
          } else if (this.mode === "edit") {
            this.configForm.enable();
          }
        },
        error: () => {
          this.snackBar.open("Failed to load File Configuration", "Close", {
            duration: 3000,
          });
          this.router.navigate(["/admin/configurations/file-configs"]);
        },
      });
  }

  private fetchSessionsForGLThenPatch(
    glMaintenanceId: number,
    sessionId: number | null,
  ): void {
    this.loadingSessions = true;
    this.configservice
      .getSessionsPergl(glMaintenanceId)
      .pipe(
        finalize(() => (this.loadingSessions = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response: any) => {
          const data = response?.result || response;
          const sessionList = Array.isArray(data) ? data : [];
          if (sessionList.length > 0) {
            this.sessions = sessionList.map((s: any) => ({
              id: s.id,
              name: s.sessionName || s.name || `Session ${s.id}`,
            }));
            this.hasSessions = true;
            // Patch the sessionId without triggering the valueChanges listener loop
            this.configForm
              .get("sessionId")
              ?.setValue(sessionId ?? null, { emitEvent: false });
          }
        },
        error: () => {
          this.sessions = [];
          this.hasSessions = false;
        },
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      fileName: ["", [Validators.required, Validators.maxLength(100)]],
      fileExtension: [""],
      // fileExtension: ["", [Validators.required, Validators.maxLength(20)]],
      fileType: ["", Validators.required],
      sourceType: ["", Validators.required],
      glMaintenanceId: [null, Validators.required],
      fileHasDate: [true],
      fileDateFormat: ["", Validators.required],
      status: [true],
      // sessionId: [null],
    });
  }

  private populateForm(fileConfig: any): void {
    this.configForm.patchValue(
      {
        fileName: fileConfig.fileName,
        fileExtension: fileConfig.fileExtension,
        fileType: fileConfig.fileType,
        sourceType: fileConfig.sourceType,
        glMaintenanceId: fileConfig.glMaintenanceId,
        fileHasDate: fileConfig.fileHasDate ?? true,
        fileDateFormat: fileConfig.fileDateFormat,
        status: fileConfig.status ?? true,
        // sessionId: fileConfig.sessionId ?? null,
      },
      { emitEvent: false },
    );
  }

  private loadGLAccounts(): void {
    this.loadingGLAccounts = true;
    this.matchingService
      .getAllGlMaintenances(0, 1000, "id", "asc")
      .pipe(
        finalize(() => (this.loadingGLAccounts = false)),
        takeUntil(this.destroy$),
      )
      .subscribe({
        next: (response) => {
          const data = response || [];
          this.glAccounts = Array.isArray(data)
            ? data
                .filter((item: any) => item.status === true)
                .map((item: any) => ({
                  id: item.id,
                  name: item.glName,
                  code: item.glNumber,
                }))
            : [];
        },
        error: (error) => {
          console.error("Error loading GL accounts:", error);
          this.snackBar.open("Failed to load GL accounts", "Close", {
            duration: 2000,
          });
        },
      });
  }

  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
    if (this.showBulkUpload) {
      this.currentUploadStep = 1;
      this.selectedFile = null;
      this.templateDownloaded = false;
    }
  }

  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.configservice
      .downloadFileConfigurationTemplate()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob) => {
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `File_Configuration_Template_${new Date().getTime()}.xlsx`;
          link.click();
          window.URL.revokeObjectURL(url);
          this.templateDownloaded = true;
          this.downloadingTemplate = false;
          this.currentUploadStep = 2;
          this.snackBar.open("Template downloaded successfully", "Close", {
            duration: 2000,
          });
        },
        error: (error) => {
          console.error("Failed to download template:", error);
          this.downloadingTemplate = false;
          this.snackBar.open("Failed to download template", "Close", {
            duration: 2000,
          });
        },
      });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = [
        "application/vnd.ms-excel",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      ];
      if (allowedTypes.includes(file.type)) {
        this.selectedFile = file;
        this.currentUploadStep = 3;
        this.snackBar.open(`File selected: ${file.name}`, "Close", {
          duration: 2000,
        });
      } else {
        this.snackBar.open(
          "Please select a valid Excel file (.xls or .xlsx)",
          "Close",
          { duration: 2000 },
        );
        event.target.value = "";
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.snackBar.open("Please select a file first", "Close", {
        duration: 2000,
      });
      return;
    }
    this.uploadingFile = true;
    const formData = new FormData();
    formData.append("file", this.selectedFile);
    this.configservice
      .uploadFileConfigurationsBulk(formData)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.uploadingFile = false;
          this.snackBar.open(
            res.message || "File configurations uploaded successfully",
            "Close",
            { duration: 5000 },
          );
          this.router.navigate(["/admin/configurations/file-configs"]);
        },
        error: (error: any) => {
          console.error("Bulk upload failed:", error);
          this.uploadingFile = false;
          const errorMessage =
            error?.error?.message || error?.message || "Bulk upload failed";
          this.snackBar.open(errorMessage, "Close", { duration: 5000 });
        },
      });
  }

  onSubmit(): void {
    if (this.mode === "view") return;
    if (!this.configForm.valid) {
      this.configForm.markAllAsTouched();
      this.snackBar.open("Please complete all required fields", "Close", {
        duration: 2000,
      });
      return;
    }
    this.loading = true;
    const fileConfigData: FileConfigurationData = {
      glMaintenanceId: this.configForm.value.glMaintenanceId!,
      fileType: this.configForm.value.fileType!,
      sourceType: this.configForm.value.sourceType!,
      fileName: this.configForm.value.fileName!,
      fileExtension: this.configForm.value.fileExtension!,
      fileHasDate: this.configForm.value.fileHasDate ?? true,
      fileDateFormat: this.configForm.value.fileHasDate
        ? (this.configForm.value.fileDateFormat ?? "")
        : "",
      status: this.configForm.value.status ?? true,
      // sessionId: this.hasSessions ? (this.configForm.value.sessionId ?? null) : null,
    };
    const apiCall =
      this.mode === "edit"
        ? this.configservice.updateFileConfiguration(
            this.fileConfigurationId,
            fileConfigData,
          )
        : this.configservice.createFileConfiguration(fileConfigData);
    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        const successMessage =
          this.mode === "edit"
            ? "File Configuration updated successfully!"
            : "File Configuration added successfully!";
        this.snackBar.open(successMessage, "Close", { duration: 2000 });
        this.router.navigate(["/admin/configurations/file-configs"]);
      },
      error: (error: any) => {
        this.loading = false;
        console.error("Failed to save File Configuration:", error);
        const errorMessage =
          error.error?.message ||
          error.message ||
          "Failed to save File Configuration";
        this.snackBar.open(errorMessage, "Close", { duration: 5000 });
      },
    });
  }

  onClose(): void {
    this.router.navigate(["/admin/configurations/file-configs"]);
  }

  onCancel(): void {
    this.router.navigate(["/admin/configurations/file-configs"]);
  }

  trackByIndex(index: number): number {
    return index;
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }
}
