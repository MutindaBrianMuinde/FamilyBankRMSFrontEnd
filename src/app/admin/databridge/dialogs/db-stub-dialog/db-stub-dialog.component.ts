import { Component, Inject, OnInit, OnDestroy } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { MAT_DIALOG_DATA, MatDialogRef } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import { DatabridgeService, DbStub, DbEngine } from "../../databridge.service";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

export type SslMode = "DISABLE" | "REQUIRE" | "VERIFY_CA";
export type OracleConnType = "SID" | "SERVICE_NAME";

@Component({
  standalone: false,
  selector: "app-db-stub-dialog",
  templateUrl: "./db-stub-dialog.component.html",
  styleUrls: ["./db-stub-dialog.component.scss"],
})
export class DbStubDialogComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  form: FormGroup;
  mode: "add" | "edit";
  isLoading = false;
  isTesting = false;
  connectionTestResult: {
    success: boolean;
    message: string;
    durationMs?: number;
  } | null = null;

  dbEngines: { value: DbEngine; label: string; defaultPort: number }[] = [
    { value: "POSTGRESQL", label: "PostgreSQL", defaultPort: 5432 },
    { value: "MYSQL", label: "MySQL", defaultPort: 3306 },
    { value: "MSSQL", label: "Microsoft SQL Server", defaultPort: 1433 },
    { value: "ORACLE", label: "Oracle", defaultPort: 1521 },
    { value: "MONGODB", label: "MongoDB", defaultPort: 27017 },
  ];

  sslModes: { value: SslMode; label: string; hint: string }[] = [
    {
      value: "DISABLE",
      label: "Disable",
      hint: "No encryption -- do not use in production",
    },
    {
      value: "REQUIRE",
      label: "Require",
      hint: "Encrypt but do not verify server certificate",
    },
    {
      value: "VERIFY_CA",
      label: "Verify CA",
      hint: "Encrypt and verify CA -- recommended",
    },
  ];

  constructor(
    @Inject(MAT_DIALOG_DATA)
    public data: { stub: DbStub | null; mode: "add" | "edit" },
    private dialogRef: MatDialogRef<DbStubDialogComponent>,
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
      // Engine & connection
      dbEngine: [s?.dbEngine ?? "POSTGRESQL", Validators.required],
      host: [s?.host ?? "", Validators.required],
      port: [
        s?.port ?? 5432,
        [Validators.required, Validators.min(1), Validators.max(65535)],
      ],
      databaseName: [s?.databaseName ?? "", Validators.required],
      schema: [s?.schema ?? ""],
      // Oracle-specific
      oracleConnType: [s?.oracleConnType ?? "SERVICE_NAME"], // SID | SERVICE_NAME
      // MSSQL-specific
      instanceName: [s?.instanceName ?? ""],
      // MongoDB-specific
      replicaSetName: [s?.replicaSetName ?? ""],
      authSource: [s?.authSource ?? "admin"],
      // Credentials
      username: [s?.username ?? "", Validators.required],
      password: [""],
      // Advanced
      sslMode: [s?.sslMode ?? "REQUIRE"],
      connectionTimeout: [
        s?.connectionTimeout ?? 30,
        [Validators.required, Validators.min(5)],
      ],
      queryTimeout: [
        s?.queryTimeout ?? 120,
        [Validators.required, Validators.min(5)],
      ],
      extraParams: [s?.extraParams ?? ""],
    });
  }

  ngOnInit(): void {
    // Auto-update port when engine changes (add mode only)
    this.form
      .get("dbEngine")
      ?.valueChanges.pipe(takeUntil(this.destroy$))
      .subscribe((engine: DbEngine) => {
        if (!this.data.stub) {
          const found = this.dbEngines.find((e) => e.value === engine);
          if (found) this.form.patchValue({ port: found.defaultPort });
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Engine-conditional getters ───────────────────────────────────────────

  get engine(): DbEngine {
    return this.form.get("dbEngine")?.value;
  }
  get isOracle(): boolean {
    return this.engine === "ORACLE";
  }
  get isMSSQL(): boolean {
    return this.engine === "MSSQL";
  }
  get isMongo(): boolean {
    return this.engine === "MONGODB";
  }
  get isMysql(): boolean {
    return this.engine === "MYSQL";
  }
  get showSchema(): boolean {
    return !this.isMysql && !this.isMongo;
  }

  onTestConnection(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.isTesting = true;
    this.connectionTestResult = null;
    this.svc
      .testConnection(this.data.stub?.id ?? "new")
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
    const result: any = { ...this.form.value, stubType: "DATABASE" };
    if (this.mode === "edit" && !result.password) delete result.password;
    this.dialogRef.close(result);
  }

  onCancel(): void {
    this.dialogRef.close(null);
  }

  isInvalid(field: string): boolean {
    const ctrl = this.form.get(field);
    return !!(ctrl?.invalid && ctrl?.touched);
  }
}
