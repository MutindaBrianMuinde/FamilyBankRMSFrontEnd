import { Component, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormControl, FormGroup, Validators } from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { of, Subject } from "rxjs";
import { takeUntil, finalize, switchMap } from "rxjs/operators";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatchingConfigurationsService } from "../../../matching-configurations.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { MatDialog } from "@angular/material/dialog";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { MatSelectChange } from '@angular/material/select';

export enum FileType {
  CORE = "CORE",
  THIRD_PARTY = "THIRDPARTY",
  FLOAT = "FLOAT",
  BRIDGE = "BRIDGE",
  CHARGES = "CHARGES",
  SETTLEMENT = "SETTLEMENT"

}

export enum SourceType {
  SOURCE = "SOURCE",
  DESTINATION = "DESTINATION",
  SETTLEMENT = "SETTLEMENT",
  OTHER = "OTHER",
  BRIDGE = "BRIDGE",
  COMMISSION = "COMMISSION",
  SUMMARY = "SUMMARY",
  SWEEPING_SUMMARY="SWEEPING_SUMMARY",
  CUSTOM_REPORT="CUSTOM_REPORT",
  REVENUE_COLLECTION="REVENUE_COLLECTION",
  TAX_CODES="TAX_CODES",
  PRN_BREAKDOWN="PRN_BREAKDOWN"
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
  multipleBalances: boolean;
  fileHasDate: boolean;
  fileDateFormat: string;
  status: boolean;
  sessionId?: number | null;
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
    "dd.MM.yy"
  ];
  filteredDateFormats: string[] = [...this.dateFormats];
  readonly fileDateFormatFilterCtrl = new FormControl("");

  loading = false;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;
  currentUploadStep = 1;
  showBulkUpload = false;

  page: number = 0
  size: number = 1000
  sortBy: string = 'glName'
  direction: string = 'asc'

  gls: any[] = [];
  filteredGLs: any[] = []
  selectedGLIds: Set<string> = new Set();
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
    private configservice: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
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
    this.searchGLs();
    this.listenToGLChanges();
    this.setupFileDateFormatValidation();
    this.setupDateFormatSearch();
  }

  //Reactive listeners 

  private listenToGLChanges(): void {
    this.configForm
      .get("glMaintenanceId")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((glId: number | null) => {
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
          fileDateFormatControl?.setValue("");
        }
        fileDateFormatControl?.updateValueAndValidity();
      });
  }

  private setupDateFormatSearch(): void {
    this.fileDateFormatFilterCtrl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((searchTerm) => {
        const term = String(searchTerm || "").trim().toLowerCase();
        this.filteredDateFormats = term
          ? this.dateFormats.filter((format) => format.toLowerCase().includes(term))
          : [...this.dateFormats];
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
          this.sessions = [];
          this.hasSessions = false;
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
            // Patch without re-triggering the valueChanges listener
            this.configForm
              .get("sessionId")
              ?.setValue(sessionId ?? null, { emitEvent: false });
          } else {
            this.sessions = [];
            this.hasSessions = false;
          }
        },
        error: () => {
          this.sessions = [];
          this.hasSessions = false;
        },
      });
  }


  private setupRouteParams(): void {
    this.route.queryParamMap
      .pipe(takeUntil(this.destroy$))
      .subscribe((params) => {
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
              data.sessionId ?? null,
            );
          }

          if (this.mode === "view") {
            this.configForm.disable();
          } else if (this.mode === "edit") {
            this.configForm.enable();
          }
        },
        error: () => {
          this.snackbar.alertError("Failed to load File Configuration");
          this.router.navigate(["/admin/configurations/file-configs"]);
        },
      });
  }

  searchGLs(searchTerm?: string) {
    let params = {
      page: this.page,
      size: this.size,
      sortBy: this.sortBy,
      direction: this.direction,
      searchValue: searchTerm ?? ''
    };
  
    this.loadingGLAccounts = true;
    of(params).pipe(
      switchMap(p => this.configservice.searchAllGlmaintenance(p)),
      finalize(() => this.loadingGLAccounts = false)
    ).subscribe({
      next: (response: any) => {
        console.log("Response", response)
        this.gls = response?.data ?? [];
        this.filteredGLs = this.gls.filter(gl => gl.approvalStatus === 'APPROVED' && gl.status === true);
      }
    });
  }

  onGLSelectionChange(event: MatSelectChange) {
    const values: string[] = event.value;
    this.selectedGLIds = new Set(values);
    this.configForm.get('glMaintenanceId')?.setValue(values);
  }

  private createForm(): FormGroup {
    return this.fb.group({
      fileName: ["", [Validators.required, Validators.maxLength(100)]],
      fileExtension: [""],
      fileType: ["", Validators.required],
      sourceType: ["", Validators.required],
      glMaintenanceId: [null, Validators.required],
      fileHasDate: [true],
      multipleBalances: [true],
      fileDateFormat: ["", Validators.required],
      status: [true],
      sessionId: [null],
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
        multipleBalances: fileConfig.multipleBalances ?? true,
        fileDateFormat: fileConfig.fileDateFormat,
        status: fileConfig.status ?? true,
        sessionId: fileConfig.sessionId ?? null,
      },
      { emitEvent: false },
    );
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
          this.snackbar.showNotification(
            "Template downloaded successfully",
            "snackbar-success",
          );
        },
        error: (error) => {
          console.error("Failed to download template:", error);
          this.downloadingTemplate = false;
          this.snackbar.alertError("Failed to download template");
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
        this.snackbar.showNotification(
          `File selected: ${file.name}`,
          "snackbar-success",
        );
      } else {
        this.snackbar.alertError(
          "Please select a valid Excel file (.xls or .xlsx)",
        );
        event.target.value = "";
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.snackbar.alertError("Please select a file first");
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
          this.snackbar.showNotification(
            res.message || "File configurations uploaded successfully",
            "snackbar-success",
          );
          this.router.navigate(["/admin/configurations/file-configs"]);
        },
        error: (error: any) => {
          console.error("Bulk upload failed:", error);
          this.uploadingFile = false;
          const errorMessage =
            error?.error?.message || error?.message || "Bulk upload failed";
          this.snackbar.alertError(errorMessage);
        },
      });
  }

  onSubmit(): void {
    if (this.mode === "view") return;
    if (!this.configForm.valid) {
      this.configForm.markAllAsTouched();
      this.snackbar.alertError("Please complete all required fields");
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
      multipleBalances: this.configForm.value.multipleBalances ?? true,
      fileDateFormat: this.configForm.value.fileHasDate
        ? (this.configForm.value.fileDateFormat ?? "")
        : "",
      status: this.configForm.value.status ?? true,
      sessionId: this.hasSessions
        ? (this.configForm.value.sessionId ?? null)
        : null,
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
        this.snackbar.showNotification(successMessage, "snackbar-success");
        this.router.navigate(["/admin/configurations/file-configs"]);
      },
      error: (error: any) => {
        this.loading = false;
        console.error("Failed to save File Configuration:", error);
        const errorMessage =
          error.error?.message ||
          error.message ||
          "Failed to save File Configuration";
        this.snackbar.alertError(errorMessage);
      },
    });
  }

  // Navigation
  onCancel(): void {
    if (this.configForm.dirty) {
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
          this.router.navigate(["/admin/configurations/file-configs"]);
        }
      });
    } else {
      this.router.navigate(["/admin/configurations/file-configs"]);
    }
  }

  //Utilities

  trackByIndex(index: number): number {
    return index;
  }

  getStatusText(status: boolean): string {
    return status ? "Active" : "Inactive";
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
