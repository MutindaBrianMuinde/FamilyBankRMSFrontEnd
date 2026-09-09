import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import {
  FormBuilder,
  FormGroup,
  FormArray,
  Validators,
  AbstractControl,
} from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  SchedulerConfig,
  DataStub,
  TriggerMode,
  BackoffPolicy,
  OutputFormat,
  MisfireInstruction,
  IntervalUnit,
  EscalationTrigger,
} from "../../databridge.service";

@Component({
  standalone: false,
  selector: "app-add-scheduler-dialog",
  templateUrl: "./add-scheduler-dialog.component.html",
  styleUrls: ["./add-scheduler-dialog.component.scss"],
})
export class AddSchedulerDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: "add" | "edit";
  stubs: DataStub[] = [];
  loadingStubs = false;

  // ── Static option arrays ──────────────────────────────────────────────────

  outputFormats: OutputFormat[] = ["CSV", "TXT", "XLSX"];
  backoffPolicies: BackoffPolicy[] = ["FIXED", "LINEAR", "EXPONENTIAL"];

  intervalUnits: { value: IntervalUnit; label: string }[] = [
    { value: "SECONDS", label: "Seconds" },
    { value: "MINUTES", label: "Minutes" },
    { value: "HOURS", label: "Hours" },
  ];

  misfireOptions: { value: MisfireInstruction; label: string; hint: string }[] =
    [
      {
        value: "FIRE_NOW",
        label: "Fire immediately",
        hint: "Catch up — run as soon as scheduler recovers",
      },
      {
        value: "DO_NOTHING",
        label: "Skip missed run",
        hint: "Ignore the missed trigger, wait for next",
      },
      {
        value: "FIRE_AND_PROCEED",
        label: "Fire once & reset",
        hint: "Run once then resume normal schedule",
      },
    ];

  escalationTriggers: { value: EscalationTrigger; label: string }[] = [
    { value: "FIRST_FAILURE", label: "On first failure" },
    { value: "RETRIES_EXHAUSTED", label: "After retries exhausted" },
  ];

  commonCrons = [
    { label: "Every day at 11:30 PM", value: "0 30 23 * * ?" },
    { label: "Every day at midnight", value: "0 0 0 * * ?" },
    { label: "Every day at 6 AM", value: "0 0 6 * * ?" },
    { label: "Every hour", value: "0 0 * * * ?" },
    { label: "Every 30 minutes", value: "0 0/30 * * * ?" },
    { label: "Mon–Fri at 8 AM", value: "0 0 8 ? * MON-FRI" },
  ];

  // IANA timezone list — common ones first, then full list
  timeZones: string[] = [
    "Africa/Nairobi",
    "Africa/Lagos",
    "Africa/Johannesburg",
    "Africa/Cairo",
    "UTC",
    "Europe/London",
    "Europe/Paris",
    "America/New_York",
    "America/Chicago",
    "America/Los_Angeles",
    "Asia/Dubai",
    "Asia/Kolkata",
    "Asia/Singapore",
    "Australia/Sydney",
  ];

  // Cron preview — next N computed run times
  cronPreview: string[] = [];
  cronPreviewError = "";

  // ── Constructor / form init ───────────────────────────────────────────────

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { scheduler: SchedulerConfig | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<AddSchedulerDialogComponent>,
    private fb: FormBuilder,
    private svc: DatabridgeService,
  ) {
    this.mode = data.mode;
    const s = data.scheduler;

    this.form = this.fb.group({
      // Identity
      name: [s?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [s?.description ?? ""],
      stubId: [s?.stubId ?? "", Validators.required],
      enabled: [s?.enabled ?? true],

      // Trigger
      triggerMode: [s?.triggerMode ?? "CRON", Validators.required],
      cronExpression: [s?.cronExpression ?? "0 30 23 * * ?"],
      intervalValue: [s?.intervalValue ?? 15, [Validators.min(1)]],
      intervalUnit: [s?.intervalUnit ?? "MINUTES"],
      repeatCount: [s?.repeatCount ?? null], // null = infinite
      timeZone: [s?.timeZone ?? "Africa/Nairobi"],
      startDate: [s?.startDate ?? ""],
      endDate: [s?.endDate ?? ""],
      misfireInstruction: [
        s?.misfireInstruction ?? "DO_NOTHING",
        Validators.required,
      ],

      // Concurrency & execution
      allowConcurrentExecution: [s?.allowConcurrentExecution ?? false],
      jobTimeoutSeconds: [s?.jobTimeoutSeconds ?? 300, [Validators.min(30)]],

      // Output
      stagingPath: [s?.stagingPath ?? "/data/staging/", Validators.required],
      fileNamingPattern: [
        s?.fileNamingPattern ?? "{stub_name}_{yyyyMMdd_HHmmss}",
      ],
      outputFormat: [s?.outputFormat ?? "CSV", Validators.required],

      // Retry & backoff
      maxRetries: [
        s?.maxRetries ?? 3,
        [Validators.required, Validators.min(0)],
      ],
      backoffPolicy: [s?.backoffPolicy ?? "EXPONENTIAL", Validators.required],
      backoffDelaySeconds: [
        s?.backoffDelaySeconds ?? 60,
        [Validators.required, Validators.min(5)],
      ],
      maxBackoffDelaySeconds: [
        s?.maxBackoffDelaySeconds ?? 600,
        [Validators.min(5)],
      ],

      // Escalation
      escalationTrigger: [s?.escalationTrigger ?? "RETRIES_EXHAUSTED"],
      notifyOnSuccess: [s?.notifyOnSuccess ?? false],
      escalationEmails: this.fb.array(
        (s?.escalationEmails?.length ? s.escalationEmails : [""]).map((e) =>
          this.fb.control(e, Validators.email),
        ),
      ),
    });
  }

  ngOnInit(): void {
    this.loadStubs();
    // Recompute cron preview whenever expression changes
    this.form
      .get("cronExpression")!
      .valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe(() => this.updateCronPreview());
    this.updateCronPreview();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Stubs ─────────────────────────────────────────────────────────────────

  loadStubs(): void {
    this.loadingStubs = true;
    this.svc
      .getStubs()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (stubs) => {
          this.stubs = stubs;
          this.loadingStubs = false;
        },
        error: () => {
          this.loadingStubs = false;
        },
      });
  }

  getStubIcon(stub: DataStub): string {
    const map: Record<string, string> = {
      DATABASE: "storage",
      SFTP: "folder_open",
      EMAIL: "mail_outline",
      API: "api",
    };
    return map[stub.stubType] ?? "device_hub";
  }

  // ── Computed getters ──────────────────────────────────────────────────────

  get isCron(): boolean {
    return this.form.get("triggerMode")?.value === "CRON";
  }
  get isInterval(): boolean {
    return this.form.get("triggerMode")?.value === "INTERVAL";
  }

  get escalationEmails(): FormArray {
    return this.form.get("escalationEmails") as FormArray;
  }

  get intervalSummary(): string {
    const val = this.form.get("intervalValue")?.value;
    const unit =
      (this.form.get("intervalUnit")?.value as IntervalUnit) ?? "MINUTES";
    if (!val || val < 1) return "—";
    const unitLabel = unit.toLowerCase();
    const perDay =
      unit === "SECONDS"
        ? Math.round(86400 / val)
        : unit === "MINUTES"
          ? Math.round(1440 / val)
          : Math.round(24 / val);
    return `Every ${val} ${unitLabel} · ${perDay}× per day`;
  }

  get backoffPreview(): string {
    const policy = this.form.get("backoffPolicy")?.value as BackoffPolicy;
    const initial = this.form.get("backoffDelaySeconds")?.value ?? 60;
    const max = this.form.get("maxBackoffDelaySeconds")?.value ?? 600;
    const retries = Math.min(this.form.get("maxRetries")?.value ?? 3, 5);
    const delays: number[] = [];
    for (let i = 0; i < retries; i++) {
      let d =
        policy === "EXPONENTIAL"
          ? initial * Math.pow(2, i)
          : policy === "LINEAR"
            ? initial * (i + 1)
            : initial;
      d = Math.min(d, max);
      delays.push(d);
    }
    return delays
      .map((d) => (d >= 60 ? `${Math.round(d / 60)}m` : `${d}s`))
      .join(" → ");
  }

  // ── Cron preview ──────────────────────────────────────────────────────────

  updateCronPreview(): void {
    const expr = this.form.get("cronExpression")?.value?.trim();
    if (!expr) {
      this.cronPreview = [];
      return;
    }
    // Simple mock preview — in production wire this to a backend endpoint
    // For now generate plausible times based on common patterns
    this.cronPreview = this.mockCronNextRuns(expr);
    this.cronPreviewError =
      this.cronPreview.length === 0 ? "Unable to parse expression" : "";
  }

  private mockCronNextRuns(expr: string): string[] {
    const now = new Date();
    const results: string[] = [];
    try {
      // Extract hour/min from simple "0 MM HH * * ?" patterns
      const parts = expr.trim().split(/\s+/);
      if (parts.length < 6) return [];
      const sec = parseInt(parts[0]);
      const minP = parts[1];
      const hrP = parts[2];
      if (isNaN(sec)) return [];

      const min = minP.includes("/")
        ? parseInt(minP.split("/")[1])
        : parseInt(minP);
      const hr = parseInt(hrP);

      if (!isNaN(hr) && !isNaN(min) && hrP !== "*") {
        // Daily at fixed time — next 5 days
        for (let i = 0; i < 5; i++) {
          const d = new Date(now);
          d.setDate(d.getDate() + i);
          d.setHours(hr, isNaN(min) ? 0 : min, sec, 0);
          if (d > now) {
            results.push(this.formatPreviewDate(d));
            if (results.length === 5) break;
          }
        }
      } else if (minP.includes("/")) {
        // Every N minutes
        const step = parseInt(minP.split("/")[1]);
        const d = new Date(now);
        d.setSeconds(0, 0);
        for (let i = 0; i < 5; i++) {
          d.setMinutes(d.getMinutes() + step);
          results.push(this.formatPreviewDate(new Date(d)));
        }
      } else if (hrP === "*") {
        // Every hour
        const d = new Date(now);
        d.setMinutes(isNaN(min) ? 0 : min, sec, 0);
        for (let i = 0; i < 5; i++) {
          d.setHours(d.getHours() + 1);
          results.push(this.formatPreviewDate(new Date(d)));
        }
      }
    } catch {
      return [];
    }
    return results.slice(0, 5);
  }

  private formatPreviewDate(d: Date): string {
    return (
      d.toLocaleDateString("en-GB", {
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
      }) +
      " " +
      d.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
    );
  }

  // ── Escalation emails ─────────────────────────────────────────────────────

  addEmail(): void {
    this.escalationEmails.push(this.fb.control("", Validators.email));
  }

  removeEmail(i: number): void {
    this.escalationEmails.removeAt(i);
  }

  // ── Cron quick-pick ───────────────────────────────────────────────────────

  setCron(value: string): void {
    this.form.patchValue({ cronExpression: value });
  }

  // ── Validation helpers ────────────────────────────────────────────────────

  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }

  ctrl(f: string): AbstractControl {
    return this.form.get(f)!;
  }

  // ── Submit / Cancel ───────────────────────────────────────────────────────

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const stub = this.stubs.find((s) => s.id === this.form.value.stubId);
    this.dialogRef.close({
      ...this.form.value,
      stubName: stub?.name,
      stubType: stub?.stubType,
      escalationEmails: (this.escalationEmails.value as string[]).filter((e) =>
        e?.trim(),
      ),
    });
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }
}
