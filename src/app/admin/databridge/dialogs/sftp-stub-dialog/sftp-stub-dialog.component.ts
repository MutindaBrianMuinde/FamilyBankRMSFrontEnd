import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import { DatabridgeService, SftpStub } from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

interface ProtocolOption {
  value: string;
  label: string;
  defaultPort: number;
  hint: string;
}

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

  protocols: ProtocolOption[] = [
    {
      value: "SFTP",
      label: "SFTP",
      defaultPort: 22,
      hint: "SSH File Transfer Protocol -- encrypted, single connection",
    },
    {
      value: "FTP",
      label: "FTP",
      defaultPort: 21,
      hint: "Plain FTP -- unencrypted, legacy servers only",
    },
    {
      value: "FTPS_EXPLICIT",
      label: "FTPS (Explicit)",
      defaultPort: 21,
      hint: "FTP with TLS -- connects on 21, upgrades to TLS (STARTTLS)",
    },
    {
      value: "FTPS_IMPLICIT",
      label: "FTPS (Implicit)",
      defaultPort: 990,
      hint: "FTP with TLS -- connects directly on 990 already encrypted",
    },
  ];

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
      // Protocol + server
      protocol: [s?.protocol ?? "SFTP", Validators.required],
      host: [s?.host ?? "", Validators.required],
      port: [s?.port ?? 22, [Validators.required, Validators.min(1)]],
      connectionTimeout: [s?.connectionTimeout ?? 30],
      // FTP/FTPS-specific
      transferMode: [s?.transferMode ?? "PASSIVE"],
      tlsVerify: [s?.tlsVerify ?? "PEER"],
      encoding: [s?.encoding ?? "UTF-8"],
      // Auth
      authMode: [s?.authMode ?? "PASSWORD", Validators.required],
      username: [s?.username ?? "", Validators.required],
      password: [""],
      privateKeyPath: [s?.privateKeyPath ?? ""],
      privateKeyPassphrase: [""],
      // Paths
      remotePath: [s?.remotePath ?? "/", Validators.required],
      localDestinationPath: [
        s?.localDestinationPath ?? "",
        Validators.required,
      ],
      filePattern: [s?.filePattern ?? "*.csv", Validators.required],
      // Security (SFTP)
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

  ngOnInit(): void {
    // Auto-update port when protocol changes
    this.form
      .get("protocol")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((proto: string) => {
        if (!this.data.stub) {
          const found = this.protocols.find((p) => p.value === proto);
          if (found) this.form.patchValue({ port: found.defaultPort });
        }
        // Reset auth mode to PASSWORD for FTP (no key auth)
        if (proto === "FTP" || proto.startsWith("FTPS")) {
          this.form.patchValue({ authMode: "PASSWORD" });
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get protocol(): string {
    return this.form.get("protocol")?.value ?? "SFTP";
  }
  get isSFTP(): boolean {
    return this.protocol === "SFTP";
  }
  get isFTP(): boolean {
    return this.protocol === "FTP";
  }
  get isFTPS(): boolean {
    return this.protocol.startsWith("FTPS");
  }
  get isFTPorFTPS(): boolean {
    return this.isFTP || this.isFTPS;
  }

  get showPasswordField(): boolean {
    return this.form.get("authMode")?.value === "PASSWORD";
  }
  get showKeyField(): boolean {
    return this.form.get("authMode")?.value === "PRIVATE_KEY" && this.isSFTP;
  }
  get showArchivePath(): boolean {
    return this.form.get("postDownloadAction")?.value === "ARCHIVE";
  }

  get protocolHint(): string {
    return this.protocols.find((p) => p.value === this.protocol)?.hint ?? "";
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
