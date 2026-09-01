import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import { DatabridgeService, EmailStub } from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

interface ProtocolOption {
  value: string;
  label: string;
  defaultPort: number;
  supportsImap: boolean; // has mailbox / folder concepts
  supportsPassword: boolean;
  hint: string;
}

@Component({
  standalone: false,
  selector: "app-email-stub-dialog",
  templateUrl: "./email-stub-dialog.component.html",
  styleUrls: ["./email-stub-dialog.component.scss"],
})
export class EmailStubDialogComponent implements OnInit, OnDestroy {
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
      value: "IMAP",
      label: "IMAP",
      defaultPort: 993,
      supportsImap: true,
      supportsPassword: true,
      hint: "Standard mailbox protocol -- supports folders, mark as read, move",
    },
    {
      value: "POP3",
      label: "POP3",
      defaultPort: 995,
      supportsImap: false,
      supportsPassword: true,
      hint: "Download-and-remove -- no folder concepts, deletes on read by default",
    },
    {
      value: "EXCHANGE_EWS",
      label: "Exchange EWS",
      defaultPort: 443,
      supportsImap: true,
      supportsPassword: true,
      hint: "On-prem Exchange / Outlook via Exchange Web Services",
    },
    {
      value: "GRAPH_API",
      label: "Microsoft Graph",
      defaultPort: 443,
      supportsImap: true,
      supportsPassword: false,
      hint: "O365 / Exchange Online -- OAuth2 app-only (client credentials), no IMAP",
    },
    {
      value: "GMAIL_API",
      label: "Gmail API",
      defaultPort: 443,
      supportsImap: true,
      supportsPassword: false,
      hint: "Gmail via Google API -- service account or OAuth2, no raw IMAP",
    },
  ];

  authModes: {
    value: string;
    label: string;
    hint: string;
    protocols: string[];
  }[] = [
    {
      value: "PASSWORD",
      label: "Password",
      hint: "Basic auth -- works for on-prem, legacy servers",
      protocols: ["IMAP", "POP3", "EXCHANGE_EWS"],
    },
    {
      value: "APP_PASSWORD",
      label: "App Password",
      hint: "Google / Microsoft 16-char app password, simpler than OAuth2",
      protocols: ["IMAP", "POP3"],
    },
    {
      value: "OAUTH2_MICROSOFT",
      label: "OAuth2 -- Microsoft (Client Credentials)",
      hint: "App-only auth for O365 / Exchange Online -- tenant ID + client ID + secret",
      protocols: ["GRAPH_API", "EXCHANGE_EWS"],
    },
    {
      value: "OAUTH2_GMAIL",
      label: "OAuth2 -- Gmail (Refresh Token)",
      hint: "Personal Gmail or Workspace with stored refresh token",
      protocols: ["GMAIL_API", "IMAP"],
    },
    {
      value: "OAUTH2_GMAIL_SA",
      label: "OAuth2 -- Gmail (Service Account)",
      hint: "Workspace domain-wide delegation -- fully unattended",
      protocols: ["GMAIL_API"],
    },
  ];

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { stub: EmailStub | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<EmailStubDialogComponent>,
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
      // Protocol
      protocol: [s?.protocol ?? "IMAP", Validators.required],
      // Server (not needed for Graph/Gmail API)
      host: [s?.host ?? ""],
      port: [s?.port ?? 993],
      encryption: [s?.encryption ?? "SSL"],
      connectionTimeout: [s?.connectionTimeout ?? 30],
      // Auth
      authMode: [s?.authMode ?? "PASSWORD", Validators.required],
      username: [s?.username ?? "", Validators.required],
      password: [""],
      // OAuth2 Microsoft
      tenantId: [s?.tenantId ?? ""],
      clientId: [s?.clientId ?? ""],
      clientSecret: [""],
      // OAuth2 Gmail SA
      serviceAccountKeyPath: [s?.serviceAccountKeyPath ?? ""],
      impersonatedEmail: [s?.impersonatedEmail ?? ""],
      // OAuth2 Gmail refresh
      refreshToken: [""],
      // Mailbox / filters
      mailbox: [s?.mailbox ?? "INBOX"],
      subjectFilter: [s?.subjectFilter ?? ""],
      senderFilter: [s?.senderFilter ?? ""],
      attachmentPattern: [s?.attachmentPattern ?? "*.xlsx"],
      onlyUnread: [s?.onlyUnread ?? true],
      receivedAfterDays: [s?.receivedAfterDays ?? 7],
      noAttachmentAction: [s?.noAttachmentAction ?? "SKIP"],
      // Destination
      localDestinationPath: [
        s?.localDestinationPath ?? "",
        Validators.required,
      ],
      // Post-action
      postAction: [s?.postAction ?? "MARK_READ", Validators.required],
      targetFolder: [s?.targetFolder ?? "Processed"],
    });
  }

  ngOnInit(): void {
    // Auto-update port and filter auth modes when protocol changes
    this.form
      .get("protocol")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((proto: string) => {
        if (!this.data.stub) {
          const found = this.protocols.find((p) => p.value === proto);
          if (found) this.form.patchValue({ port: found.defaultPort });
        }
        // Reset auth to first compatible mode
        const firstCompat = this.compatibleAuthModes[0]?.value ?? "PASSWORD";
        if (
          !this.compatibleAuthModes.find(
            (m) => m.value === this.form.get("authMode")?.value,
          )
        ) {
          this.form.patchValue({ authMode: firstCompat });
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  get protocol(): string {
    return this.form.get("protocol")?.value ?? "IMAP";
  }
  get authMode(): string {
    return this.form.get("authMode")?.value ?? "PASSWORD";
  }

  get selectedProtocol(): ProtocolOption | undefined {
    return this.protocols.find((p) => p.value === this.protocol);
  }

  get isApiProtocol(): boolean {
    return this.protocol === "GRAPH_API" || this.protocol === "GMAIL_API";
  }

  get supportsMailbox(): boolean {
    return this.selectedProtocol?.supportsImap ?? true;
  }

  get compatibleAuthModes() {
    return this.authModes.filter((m) => m.protocols.includes(this.protocol));
  }

  get showPassword(): boolean {
    return this.authMode === "PASSWORD" || this.authMode === "APP_PASSWORD";
  }
  get showMicrosoftOAuth(): boolean {
    return this.authMode === "OAUTH2_MICROSOFT";
  }
  get showGmailRefresh(): boolean {
    return this.authMode === "OAUTH2_GMAIL";
  }
  get showGmailSA(): boolean {
    return this.authMode === "OAUTH2_GMAIL_SA";
  }
  get showMoveFolder(): boolean {
    return this.form.get("postAction")?.value === "MOVE";
  }

  get passwordPlaceholder(): string {
    if (this.authMode === "APP_PASSWORD") return "16-character app password";
    return this.mode === "edit" ? "••••••••" : "Enter password";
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
    this.dialogRef.close({ ...this.form.value, stubType: "EMAIL" });
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }
}
