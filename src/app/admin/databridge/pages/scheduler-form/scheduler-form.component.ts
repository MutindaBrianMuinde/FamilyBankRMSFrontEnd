import {
  Component,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewInit,
} from "@angular/core";
import {
  FormBuilder,
  FormGroup,
  FormArray,
  Validators,
  AbstractControl,
} from "@angular/forms";
import { ActivatedRoute, Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import {
  DatabridgeService,
  SchedulerConfig,
  GlSourceMapping,
  BackoffPolicy,
  OutputFormat,
  MisfireInstruction,
  IntervalUnit,
  EscalationTrigger,
} from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

@Component({
  standalone: false,
  selector: "app-scheduler-form",
  templateUrl: "./scheduler-form.component.html",
  styleUrls: ["./scheduler-form.component.scss"],
})
export class SchedulerFormComponent
  implements OnInit, OnDestroy, AfterViewInit
{
  private destroy$ = new Subject<void>();

  @ViewChild("scrollContainer") scrollContainerRef!: ElementRef<HTMLElement>;

  activeSection = "sec-identity";
  readonly sections = [
    "sec-identity",
    "sec-trigger",
    "sec-concurrency",
    "sec-output",
    "sec-retry",
    "sec-escalation",
  ];

  form!: FormGroup;
  mode: "add" | "edit" = "add";
  schedulerId: string | null = null;
  saving = false;
  loadingScheduler = false;
  sourceMappings: GlSourceMapping[] = [];
  loadingMappings = false;

  // ── Static options ────────────────────────────────────────────────────────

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

  cronPreview: string[] = [];
  cronPreviewError = "";

  // ── Lifecycle ─────────────────────────────────────────────────────────────

  constructor(
    private fb: FormBuilder,
    private route: ActivatedRoute,
    private router: Router,
    private svc: DatabridgeService,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.schedulerId = this.route.snapshot.paramMap.get("id");
    this.mode = this.schedulerId ? "edit" : "add";
    this.buildForm(null);
    this.loadMappings();
    if (this.mode === "edit") this.loadScheduler();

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

  ngAfterViewInit(): void {
    // Delay to ensure *ngIf sections are in DOM before attaching listener
    setTimeout(() => this.setupScrollListener(), 200);
  }

  private setupScrollListener(): void {
    const container = this.scrollContainerRef?.nativeElement;
    if (!container) return;
    container.addEventListener("scroll", () => this.onContainerScroll(), {
      passive: true,
    });
  }

  private onContainerScroll(): void {
    const container = this.scrollContainerRef?.nativeElement;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    let current = this.sections[0];
    for (const id of this.sections) {
      const el = document.getElementById(id);
      if (!el) continue;
      const elTop = el.getBoundingClientRect().top - containerTop;
      if (elTop <= 40) {
        current = id;
      }
    }
    if (this.activeSection !== current) {
      this.activeSection = current;
    }
  }

  // ── Form builder ──────────────────────────────────────────────────────────

  buildForm(s: SchedulerConfig | null): void {
    this.form = this.fb.group({
      name: [s?.name ?? "", [Validators.required, Validators.minLength(3)]],
      description: [s?.description ?? ""],
      sourceMappingId: [s?.sourceMappingId ?? "", Validators.required],
      enabled: [s?.enabled ?? true],

      triggerMode: [s?.triggerMode ?? "CRON", Validators.required],
      cronExpression: [s?.cronExpression ?? "0 30 23 * * ?"],
      intervalValue: [s?.intervalValue ?? 15, [Validators.min(1)]],
      intervalUnit: [s?.intervalUnit ?? "MINUTES"],
      repeatCount: [s?.repeatCount ?? null],
      timeZone: [s?.timeZone ?? "Africa/Nairobi"],
      startDate: [s?.startDate ?? ""],
      endDate: [s?.endDate ?? ""],
      misfireInstruction: [
        s?.misfireInstruction ?? "DO_NOTHING",
        Validators.required,
      ],

      allowConcurrentExecution: [s?.allowConcurrentExecution ?? false],
      jobTimeoutSeconds: [s?.jobTimeoutSeconds ?? 300, [Validators.min(30)]],

      stagingPath: [s?.stagingPath ?? "/data/staging/", Validators.required],
      fileNamingPattern: [
        s?.fileNamingPattern ?? "{stub_name}_{yyyyMMdd_HHmmss}",
      ],
      outputFormat: [s?.outputFormat ?? "CSV", Validators.required],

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

      escalationTrigger: [s?.escalationTrigger ?? "RETRIES_EXHAUSTED"],
      notifyOnSuccess: [s?.notifyOnSuccess ?? false],
      escalationEmails: this.fb.array(
        (s?.escalationEmails?.length ? s.escalationEmails : [""]).map((e) =>
          this.fb.control(e, Validators.email),
        ),
      ),
    });
  }

  // ── Data loading ──────────────────────────────────────────────────────────

  loadMappings(): void {
    this.loadingMappings = true;
    this.svc
      .getMappings()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (m) => {
          this.sourceMappings = m.filter((x) => x.status !== "INACTIVE");
          this.loadingMappings = false;
        },
        error: () => {
          this.loadingMappings = false;
        },
      });
  }

  loadScheduler(): void {
    this.loadingScheduler = true;
    this.svc
      .getSchedulers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (list) => {
          const s = list.find((x) => x.id === this.schedulerId);
          if (s) this.buildForm(s);
          this.loadingScheduler = false;
          this.updateCronPreview();
        },
        error: () => {
          this.toast.alertError("Failed to load scheduler");
          this.loadingScheduler = false;
        },
      });
  }

  // ── Computed ──────────────────────────────────────────────────────────────

  get isCron(): boolean {
    return this.form.get("triggerMode")?.value === "CRON";
  }
  get isInterval(): boolean {
    return this.form.get("triggerMode")?.value === "INTERVAL";
  }

  get escalationEmails(): FormArray {
    return this.form.get("escalationEmails") as FormArray;
  }

  ctrl(f: string): AbstractControl {
    return this.form.get(f)!;
  }

  isInvalid(f: string): boolean {
    const c = this.form.get(f);
    return !!(c?.invalid && c?.touched);
  }

  get intervalSummary(): string {
    const val = this.form.get("intervalValue")?.value;
    const unit =
      (this.form.get("intervalUnit")?.value as IntervalUnit) ?? "MINUTES";
    if (!val || val < 1) return "—";
    const perDay =
      unit === "SECONDS"
        ? Math.round(86400 / val)
        : unit === "MINUTES"
          ? Math.round(1440 / val)
          : Math.round(24 / val);
    return `Every ${val} ${unit.toLowerCase()} · ${perDay}× per day`;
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
      delays.push(Math.min(d, max));
    }
    return delays
      .map((d) => (d >= 60 ? `${Math.round(d / 60)}m` : `${d}s`))
      .join(" → ");
  }

  get selectedMapping(): GlSourceMapping | undefined {
    return this.sourceMappings.find(
      (m) => m.id === this.form.get("sourceMappingId")?.value,
    );
  }

  getMappingIcon(m: GlSourceMapping): string {
    const map: Record<string, string> = {
      DATABASE: "storage",
      SFTP: "folder_open",
      EMAIL: "mail_outline",
      API: "api",
    };
    return map[m.stubType] ?? "device_hub";
  }

  getProfileTypeLabel(t: string): string {
    const map: Record<string, string> = {
      SQL_QUERY: "SQL",
      FILE_PULL: "File Pull",
      API_CALL: "API",
      EMAIL_PULL: "Email",
    };
    return map[t] ?? t;
  }

  // ── Cron preview ──────────────────────────────────────────────────────────

  updateCronPreview(): void {
    const expr = this.form?.get("cronExpression")?.value?.trim();
    if (!expr) {
      this.cronPreview = [];
      return;
    }
    this.cronPreview = this.mockCronNextRuns(expr);
    this.cronPreviewError =
      this.cronPreview.length === 0 ? "Unable to parse expression" : "";
  }

  private mockCronNextRuns(expr: string): string[] {
    const now = new Date();
    const results: string[] = [];
    try {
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
        for (let i = 0; i < 6; i++) {
          const d = new Date(now);
          d.setDate(d.getDate() + i);
          d.setHours(hr, isNaN(min) ? 0 : min, sec, 0);
          if (d > now) {
            results.push(this.fmtDate(d));
            if (results.length === 5) break;
          }
        }
      } else if (minP.includes("/")) {
        const step = parseInt(minP.split("/")[1]);
        const d = new Date(now);
        d.setSeconds(0, 0);
        for (let i = 0; i < 5; i++) {
          d.setMinutes(d.getMinutes() + step);
          results.push(this.fmtDate(new Date(d)));
        }
      } else if (hrP === "*") {
        const d = new Date(now);
        d.setMinutes(isNaN(min) ? 0 : min, sec, 0);
        for (let i = 0; i < 5; i++) {
          d.setHours(d.getHours() + 1);
          results.push(this.fmtDate(new Date(d)));
        }
      }
    } catch {
      return [];
    }
    return results.slice(0, 5);
  }

  private fmtDate(d: Date): string {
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
  setCron(v: string): void {
    this.form.patchValue({ cronExpression: v });
  }

  // ── Submit / Cancel ───────────────────────────────────────────────────────

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving = true;
    const mapping = this.selectedMapping;
    const payload = {
      ...this.form.value,
      sourceMappingName: mapping?.glName,
      glName: mapping?.glName,
      glNumber: mapping?.glNumber,
      stubId: mapping?.stubId,
      stubName: mapping?.stubName,
      stubType: mapping?.stubType,
      profileId: mapping?.profileId,
      profileName: mapping?.profileName,
      profileType: mapping?.profileType,
      escalationEmails: (this.escalationEmails.value as string[]).filter((e) =>
        e?.trim(),
      ),
    };

    const call$ =
      this.mode === "edit"
        ? this.svc.updateScheduler(this.schedulerId!, payload)
        : this.svc.createScheduler(payload);

    call$.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.toast.alertSuccess(
          this.mode === "edit" ? "Scheduler updated" : "Scheduler created",
        );
        this.router.navigate(["/admin/databridge/scheduler"]);
      },
      error: () => {
        this.toast.alertError("Failed to save scheduler");
        this.saving = false;
      },
    });
  }

  scrollTo(id: string): void {
    this.activeSection = id;
    const container = this.scrollContainerRef?.nativeElement;
    const el = document.getElementById(id);
    if (!container || !el) return;
    const containerTop = container.getBoundingClientRect().top;
    const elTop = el.getBoundingClientRect().top;
    const offset = elTop - containerTop + container.scrollTop - 16;
    container.scrollTo({ top: offset, behavior: "smooth" });
  }

  onCancel(): void {
    this.router.navigate(["/admin/databridge/scheduler"]);
  }
}
