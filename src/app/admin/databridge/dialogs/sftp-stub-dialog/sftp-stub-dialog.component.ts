import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import { DatabridgeService, SftpStub } from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

@Component({
  standalone: false,
  selector: "app-sftp-stub-dialog",
  templateUrl: "./sftp-stub-dialog.component.html",
  styleUrls: ["./sftp-stub-dialog.component.scss"],
})
export class SftpStubDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: "add" | "edit";
  isTesting = false;
  connectionTestResult: {
    success: boolean;
    message: string;
    durationMs?: number;
  } | null = null;

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { stub: SftpStub | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<SftpStubDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
    private toast: NotificationToastService,
  ) {
    this.mode = data.mode;
    const s = data.stub as any;
    this.form = this.fb.group({
      // Identity
      name: [s?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [s?.description ?? ""],
      // Server
      host: [s?.host ?? "", Validators.required],
      port: [s?.port ?? 22, [Validators.required, Validators.min(1)]],
      remotePath: [s?.remotePath ?? "/", Validators.required],
      localDestinationPath: [
        s?.localDestinationPath ?? "",
        Validators.required,
      ],
      filePattern: [s?.filePattern ?? "*.csv", Validators.required],
      connectionTimeout: [s?.connectionTimeout ?? 30],
      // Auth
      authMode: [s?.authMode ?? "PASSWORD", Validators.required],
      username: [s?.username ?? "", Validators.required],
      password: [""],
      privateKeyPath: [s?.privateKeyPath ?? ""],
      privateKeyPassphrase: [""],
      // Security
      strictHostKeyChecking: [s?.strictHostKeyChecking ?? true],
      hostKeyFingerprint: [s?.hostKeyFingerprint ?? ""],
      // File handling
      postDownloadAction: [
        s?.postDownloadAction ?? "LEAVE",
        Validators.required,
      ],
      archivePath: [s?.archivePath ?? ""],
      validateChecksum: [s?.validateChecksum ?? false],
      checksumAlgorithm: [s?.checksumAlgorithm ?? "SHA256"],
      checksumFileSuffix: [s?.checksumFileSuffix ?? ".sha256"],
    });
  }

  ngOnInit(): void {}
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get showPasswordField(): boolean {
    return this.form.get("authMode")?.value === "PASSWORD";
  }
  get showKeyField(): boolean {
    return this.form.get("authMode")?.value === "PRIVATE_KEY";
  }
  get showArchivePath(): boolean {
    return this.form.get("postDownloadAction")?.value === "ARCHIVE";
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
    this.dialogRef.close({ ...this.form.value, stubType: "SFTP" });
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }
}
