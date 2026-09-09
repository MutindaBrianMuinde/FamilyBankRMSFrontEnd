import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  GlSourceMapping,
  DataStub,
  IngestionProfile,
  SourceType,
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";

@Component({
  standalone: false,
  selector: "app-add-gl-mapping-dialog",
  templateUrl: "./add-gl-mapping-dialog.component.html",
  styleUrls: ["./add-gl-mapping-dialog.component.scss"],
})
export class AddGlMappingDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: "add" | "edit";

  gls: any[] = [];
  fileConfigs: any[] = [];
  stubs: DataStub[] = [];
  profiles: IngestionProfile[] = [];
  filteredProfiles: IngestionProfile[] = [];

  loadingGLs = false;
  loadingFiles = false;
  loadingStubs = false;
  loadingProfiles = false;

  sourceTypes: SourceType[] = ["SOURCE", "DESTINATION", "BRIDGE"];

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { mapping: GlSourceMapping | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<AddGlMappingDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private configSvc: ConfigshandlerService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const m = data.mapping;
    this.form = this.fb.group({
      glMaintenanceId: [m?.glMaintenanceId ?? null, Validators.required],
      fileConfigId: [m?.fileConfigId ?? null],
      sourceType: [m?.sourceType ?? "SOURCE", Validators.required],
      stubId: [m?.stubId ?? "", Validators.required],
      profileId: [m?.profileId ?? null],
    });
  }

  ngOnInit(): void {
    this.loadGLs();
    this.loadFileConfigs();
    this.loadStubs();
    this.loadProfiles();

    // Filter profiles when stub changes
    this.form
      .get("stubId")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((stubId) => {
        this.filteredProfiles = this.profiles.filter(
          (p) => p.stubId === stubId,
        );
        this.form.patchValue({ profileId: null });
      });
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

  loadStubs(): void {
    this.loadingStubs = true;
    this.svc
      .getStubs()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (stubs) => {
          this.stubs = stubs.filter((s) => s.status !== "INACTIVE");
          this.loadingStubs = false;
        },
        error: () => (this.loadingStubs = false),
      });
  }

  loadProfiles(): void {
    this.loadingProfiles = true;
    this.svc
      .getProfiles()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (ps) => {
          this.profiles = ps;
          const stubId = this.form.get("stubId")?.value;
          this.filteredProfiles = stubId
            ? ps.filter((p) => p.stubId === stubId)
            : [];
          this.loadingProfiles = false;
        },
        error: () => (this.loadingProfiles = false),
      });
  }

  getStubIcon(type: string): string {
    const map: Record<string, string> = {
      DATABASE: "storage",
      SFTP: "folder_open",
      EMAIL: "mail_outline",
      API: "api",
    };
    return map[type] ?? "device_hub";
  }

  getProfileTypeIcon(type: string): string {
    const map: Record<string, string> = {
      SQL_QUERY: "terminal",
      FILE_PULL: "folder_open",
      API_CALL: "api",
      EMAIL_PULL: "mail_outline",
    };
    return map[type] ?? "cloud_download";
  }

  get selectedStub(): DataStub | undefined {
    return this.stubs.find((s) => s.id === this.form.get("stubId")?.value);
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const gl = this.gls.find((g) => g.id === this.form.value.glMaintenanceId);
    const fileConf = this.fileConfigs.find(
      (f) => f.id === this.form.value.fileConfigId,
    );
    const stub = this.stubs.find((s) => s.id === this.form.value.stubId);
    const profile = this.profiles.find(
      (p) => p.id === this.form.value.profileId,
    );

    this.dialogRef.close({
      ...this.form.value,
      glName: gl?.glName,
      glNumber: gl?.glNumber,
      fileConfigName: fileConf?.fileName,
      stubName: stub?.name,
      stubType: stub?.stubType,
      profileName: profile?.name,
      profileType: profile?.profileType,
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
