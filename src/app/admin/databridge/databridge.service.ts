import { Injectable } from "@angular/core";
import { Observable, of, delay } from "rxjs";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type StubType = "DATABASE" | "SFTP" | "EMAIL" | "API";
export type DbEngine = "POSTGRESQL" | "MYSQL" | "MSSQL" | "ORACLE" | "MONGODB";
export type OutputFormat = "CSV" | "TXT" | "XLSX" | "JSON";
export type SourceType = "SOURCE" | "DESTINATION" | "BRIDGE";
export type StubStatus = "ACTIVE" | "INACTIVE" | "DRAFT";
export type ScheduleStatus =
  | "RUNNING"
  | "PENDING"
  | "SUCCESS"
  | "FAILED"
  | "PAUSED";
export type TriggerMode = "CRON" | "INTERVAL";
export type BackoffPolicy = "FIXED" | "LINEAR" | "EXPONENTIAL";
export type MisfireInstruction = "FIRE_NOW" | "DO_NOTHING" | "FIRE_AND_PROCEED";
export type IntervalUnit = "SECONDS" | "MINUTES" | "HOURS";
export type EscalationTrigger = "FIRST_FAILURE" | "RETRIES_EXHAUSTED";
export type NotificationChannel = "EMAIL" | "WEBHOOK";
export type AuthType = "API_KEY" | "OAUTH2" | "BASIC" | "BEARER" | "MUTUAL_TLS";
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
export type EmailProtocol =
  | "IMAP"
  | "POP3"
  | "EXCHANGE_EWS"
  | "GMAIL_API"
  | "GRAPH_API";
export type EmailAuthMode =
  | "PASSWORD"
  | "APP_PASSWORD"
  | "OAUTH2_MICROSOFT"
  | "OAUTH2_GMAIL"
  | "OAUTH2_GMAIL_SA";
export type EmailEncryption = "SSL" | "STARTTLS" | "NONE";
export type EmailPostAction = "LEAVE" | "MARK_READ" | "MOVE" | "DELETE";
export type ProfileType = "SQL_QUERY" | "FILE_PULL" | "API_CALL" | "EMAIL_PULL";

// ─── Stub Interfaces ──────────────────────────────────────────────────────────

export interface StubBase {
  id: string;
  name: string;
  stubType: StubType;
  description?: string;
  fileConfigId?: number;
  fileConfigName?: string;
  sourceType?: SourceType;
  outputFormat: OutputFormat;
  status: StubStatus;
  createdAt: string;
  updatedAt?: string;
  createdBy?: string;
}

export interface DbStub extends StubBase {
  stubType: "DATABASE";
  dbEngine: DbEngine;
  host: string;
  port: number;
  databaseName: string;
  username: string;
  password?: string;
  schema?: string;
  connectionTimeout: number;
  queryTimeout: number;
  useSSL: boolean;
  hostedQueryId?: string;
}

export type PostDownloadAction = "LEAVE" | "DELETE" | "ARCHIVE";
export type FtpProtocol = "SFTP" | "FTP" | "FTPS_EXPLICIT" | "FTPS_IMPLICIT";
export type FtpTransferMode = "PASSIVE" | "ACTIVE";
export type TlsVerifyMode = "NONE" | "PEER" | "PEER_AND_HOST";

export interface SftpStub extends StubBase {
  stubType: "SFTP";
  protocol: FtpProtocol;
  host: string;
  port: number;
  connectionTimeout: number;
  transferMode?: FtpTransferMode;
  tlsVerify?: TlsVerifyMode;
  encoding?: string;
  username: string;
  authMode: "PASSWORD" | "PRIVATE_KEY";
  password?: string;
  privateKeyPath?: string;
  privateKeyPassphrase?: string;
  remotePath: string;
  localDestinationPath: string;
  filePattern: string;
  strictHostKeyChecking: boolean;
  hostKeyFingerprint?: string;
  postDownloadAction: PostDownloadAction;
  archivePath?: string;
  validateChecksum: boolean;
  checksumAlgorithm?: "MD5" | "SHA256";
  checksumFileSuffix?: string;
}

export interface EmailStub extends StubBase {
  stubType: "EMAIL";
  protocol: EmailProtocol;
  host?: string;
  port?: number;
  encryption?: EmailEncryption;
  connectionTimeout?: number;
  authMode: EmailAuthMode;
  username: string;
  password?: string;
  tenantId?: string;
  clientId?: string;
  clientSecret?: string;
  serviceAccountKeyPath?: string;
  impersonatedEmail?: string;
  refreshToken?: string;
  mailbox: string;
  subjectFilter?: string;
  senderFilter?: string;
  attachmentPattern?: string;
  onlyUnread: boolean;
  receivedAfterDays?: number;
  noAttachmentAction: "SKIP" | "PROCESS";
  localDestinationPath: string;
  postAction: EmailPostAction;
  targetFolder?: string;
}

export type ApiKeyLocation = "HEADER" | "QUERY_PARAM";

export interface KeyValuePair {
  key: string;
  value: string;
}

export interface ApiStub extends StubBase {
  stubType: "API";
  baseUrl: string;
  endpoint: string;
  httpMethod: HttpMethod;
  contentType?: string;
  connectionTimeout?: number;
  authType: AuthType;
  apiKey?: string;
  apiKeyName?: string;
  apiKeyLocation?: ApiKeyLocation;
  bearerToken?: string;
  clientId?: string;
  clientSecret?: string;
  tokenUrl?: string;
  scope?: string;
  audience?: string;
  basicUsername?: string;
  basicPassword?: string;
  clientCertPath?: string;
  clientKeyPath?: string;
  clientKeyPassphrase?: string;
  caCertPath?: string;
  staticHeaders?: KeyValuePair[];
  staticQueryParams?: KeyValuePair[];
  requestBodyTemplate?: string;
  responseRootPath?: string;
  paginationType?: "NONE" | "PAGE_NUMBER" | "OFFSET" | "CURSOR";
  pageParamName?: string;
  pageSizeParamName?: string;
  pageSize?: number;
  startPage?: number;
  offsetParamName?: string;
  limitParamName?: string;
  cursorParamName?: string;
  nextCursorResponsePath?: string;
  stopConditionField?: string;
  stopConditionValue?: string;
  rateLimitPerMinute?: number;
  honorRetryAfterHeader?: boolean;
  maxRetries?: number;
  retryOnStatusCodes?: string;
  verifySsl?: boolean;
  dateParamName?: string;
  dateFormat?: string;
}

export type DataStub = DbStub | SftpStub | EmailStub | ApiStub;

// ─── Ingestion Profile ────────────────────────────────────────────────────────
// Replaces "Hosted Query" — covers all 4 stub types

export interface ProfileParameter {
  name: string;
  type: "DATE" | "DATE_RANGE" | "STRING" | "NUMBER" | "GL_CODE";
  label: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface IngestionProfile {
  id: string;
  name: string;
  description?: string;
  stubId: string;
  stubName: string;
  stubType: StubType;
  profileType: ProfileType; // SQL_QUERY | FILE_PULL | API_CALL | EMAIL_PULL
  sourceType: SourceType;
  outputFormat: OutputFormat;

  // ── DATABASE: SQL_QUERY ────────────────────────────────────────────────
  queryText?: string;
  parameters?: ProfileParameter[];

  // ── SFTP: FILE_PULL ────────────────────────────────────────────────────
  remotePathOverride?: string; // override stub's remotePath for this profile
  filePatternOverride?: string; // override stub's filePattern
  expectedFileCount?: number;
  postDownloadActionOverride?: PostDownloadAction;

  // ── API: API_CALL ──────────────────────────────────────────────────────
  endpointOverride?: string; // override stub endpoint for this profile
  httpMethodOverride?: HttpMethod;
  queryParams?: KeyValuePair[]; // runtime query params (non-auth)
  requestBodyTemplate?: string;
  responseDataPath?: string; // JSONPath to extract records
  dateRangeParamName?: string; // param name for from-date filter
  dateRangeEndParamName?: string;
  dateFormat?: string;

  // ── EMAIL: EMAIL_PULL ──────────────────────────────────────────────────
  subjectFilterOverride?: string; // override stub's subjectFilter
  senderFilterOverride?: string;
  attachmentPatternOverride?: string;
  folderOverride?: string; // specific IMAP folder to read

  // ── Run metadata (read-only) ───────────────────────────────────────────
  lastRunAt?: string;
  lastRunStatus?: "SUCCESS" | "FAILED" | "RUNNING";
  lastRunRowCount?: number;
  lastRunDurationMs?: number;

  // ── Meta ───────────────────────────────────────────────────────────────
  status: StubStatus;
  createdAt: string;
  createdBy?: string;
}

// ─── Query Run Result (kept for SQL preview) ──────────────────────────────────

export interface QueryRunResult {
  columns: string[];
  rows: Record<string, any>[];
  rowCount: number;
  durationMs: number;
  executedAt: string;
  truncated: boolean;
}

// ─── GL Source Mapping ────────────────────────────────────────────────────────

export interface GlSourceMapping {
  id: string;
  glMaintenanceId: number;
  glName: string;
  glNumber: string;
  fileConfigId?: number;
  fileConfigName?: string;
  sourceType: SourceType;
  stubId: string;
  stubName: string;
  stubType: StubType;
  profileId?: string; // FK → IngestionProfile
  profileName?: string;
  profileType?: ProfileType;
  status: StubStatus;
  createdAt: string;
}

// ─── Scheduler ────────────────────────────────────────────────────────────────

export interface SchedulerConfig {
  id: string;
  name: string;
  description?: string;

  // What to schedule — a GL Source Mapping (carries stub + profile)
  sourceMappingId: string;
  sourceMappingName: string; // GL name — e.g. "Mobile Money Clearing"
  glName?: string;
  glNumber?: string;
  stubId: string;
  stubName: string;
  stubType: StubType;
  profileId?: string;
  profileName?: string;
  profileType?: ProfileType;

  // Trigger
  triggerMode: TriggerMode;
  cronExpression?: string;
  intervalValue?: number;
  intervalUnit?: IntervalUnit;
  repeatCount?: number | null;
  timeZone?: string;
  startDate?: string;
  endDate?: string;
  misfireInstruction?: MisfireInstruction;

  // Concurrency & execution
  allowConcurrentExecution?: boolean;
  jobTimeoutSeconds?: number;

  // Output
  stagingPath: string;
  fileNamingPattern?: string;
  outputFormat: OutputFormat;

  // Retry
  enabled: boolean;
  maxRetries: number;
  backoffPolicy: BackoffPolicy;
  backoffDelaySeconds: number;
  maxBackoffDelaySeconds?: number;

  // Escalation
  escalationEmails: string[];
  escalationTrigger?: EscalationTrigger;
  notifyOnSuccess?: boolean;

  // Meta
  status: ScheduleStatus;
  lastRunAt?: string;
  nextRunAt?: string;
  createdAt: string;

  // Legacy compat
  intervalMinutes?: number;
}

export interface SchedulerRun {
  id: string;
  schedulerId: string;
  schedulerName: string;
  startedAt: string;
  completedAt?: string;
  status: ScheduleStatus;
  rowsPulled?: number;
  outputFile?: string;
  errorMessage?: string;
  attempt: number;
}

export type LogLevel = "INFO" | "WARN" | "ERROR" | "DEBUG";

export interface SchedulerLog {
  timestamp: string;
  level: LogLevel;
  message: string;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_STUBS: DataStub[] = [
  {
    id: "stub-001",
    name: "Core Banking DB - Oracle",
    stubType: "DATABASE",
    description: "Direct Oracle connection to core banking T24 database",
    fileConfigName: "CORE_MMONEY_FILE",
    fileConfigId: 10,
    sourceType: "SOURCE",
    outputFormat: "CSV",
    status: "ACTIVE",
    createdAt: "2026-01-10T09:00:00",
    createdBy: "admin",
    dbEngine: "ORACLE",
    host: "10.0.1.50",
    port: 1521,
    databaseName: "COREDB",
    username: "recon_reader",
    schema: "T24",
    connectionTimeout: 30,
    queryTimeout: 120,
    useSSL: true,
  } as DbStub,
  {
    id: "stub-002",
    name: "Pesalink PostgreSQL",
    stubType: "DATABASE",
    description: "PostgreSQL data warehouse — Pesalink settlement data",
    fileConfigName: "PESALINK_TXN_FILE",
    fileConfigId: 11,
    sourceType: "DESTINATION",
    outputFormat: "CSV",
    status: "ACTIVE",
    createdAt: "2026-01-15T11:00:00",
    createdBy: "admin",
    dbEngine: "POSTGRESQL",
    host: "10.0.1.80",
    port: 5432,
    databaseName: "pesalink_dw",
    username: "recon_svc",
    connectionTimeout: 30,
    queryTimeout: 180,
    useSSL: true,
  } as DbStub,
  {
    id: "stub-003",
    name: "Card Scheme SFTP - Visa",
    stubType: "SFTP",
    description: "SFTP pull from Visa card scheme settlement files",
    fileConfigName: "VISA_SETTLE_FILE",
    fileConfigId: 12,
    sourceType: "DESTINATION",
    outputFormat: "TXT",
    status: "ACTIVE",
    createdAt: "2026-01-20T08:00:00",
    createdBy: "admin",
    host: "sftp.visa-partner.com",
    port: 22,
    protocol: "SFTP" as any,
    username: "bank_recon",
    authMode: "PRIVATE_KEY",
    remotePath: "/outgoing/settlements/",
    filePattern: "SETTLE_{date}.txt",
    postDownloadAction: "ARCHIVE" as any,
    archivePath: "/data/archive/visa/",
    localDestinationPath: "/data/incoming/visa/",
    strictHostKeyChecking: true,
    hostKeyFingerprint: "SHA256:abc123xyz",
    validateChecksum: true,
    checksumAlgorithm: "SHA256" as any,
    checksumFileSuffix: ".sha256",
    connectionTimeout: 30,
  } as SftpStub,
  {
    id: "stub-004",
    name: "ATM Switch API - Intermac",
    stubType: "API",
    description:
      "REST API pull from Intermac ATM switch — transaction settlement",
    fileConfigName: "ATM_TXN_FILE",
    fileConfigId: 13,
    sourceType: "SOURCE",
    outputFormat: "CSV",
    status: "ACTIVE",
    createdAt: "2026-02-01T10:00:00",
    createdBy: "admin",
    baseUrl: "https://api.intermac-switch.com",
    endpoint: "/v2/transactions",
    httpMethod: "GET",
    authType: "OAUTH2",
    clientId: "bank_client_001",
    tokenUrl: "https://api.intermac-switch.com/oauth/token",
    paginationType: "PAGE_NUMBER",
    pageParamName: "page",
    pageSizeParamName: "size",
    pageSize: 500,
    rateLimitPerMinute: 60,
    dateParamName: "txn_date",
    dateFormat: "yyyy-MM-dd",
  } as ApiStub,
  {
    id: "stub-005",
    name: "Correspondent Bank Email",
    stubType: "EMAIL",
    description:
      "IMAP pull of NOSTRO statement attachments from correspondent bank",
    fileConfigName: "NOSTRO_STMT_FILE",
    fileConfigId: 14,
    sourceType: "SOURCE",
    outputFormat: "XLSX",
    status: "ACTIVE",
    createdAt: "2026-02-10T07:00:00",
    createdBy: "admin",
    host: "mail.bank.ke",
    port: 993,
    protocol: "IMAP" as any,
    encryption: "SSL" as any,
    authMode: "PASSWORD" as any,
    username: "recon.inbox@bank.ke",
    connectionTimeout: 30,
    mailbox: "INBOX",
    subjectFilter: "NOSTRO STATEMENT",
    senderFilter: "statements@correspondent.com",
    attachmentPattern: "*.xlsx",
    onlyUnread: true,
    receivedAfterDays: 7,
    noAttachmentAction: "SKIP" as any,
    localDestinationPath: "/data/incoming/nostro/",
    postAction: "MARK_READ" as any,
  } as EmailStub,
  {
    id: "stub-006",
    name: "M-Pesa C2B MySQL",
    stubType: "DATABASE",
    description: "MySQL pull from M-Pesa C2B integration middleware",
    fileConfigName: "MPESA_C2B_FILE",
    fileConfigId: 15,
    sourceType: "DESTINATION",
    outputFormat: "CSV",
    status: "DRAFT",
    createdAt: "2026-03-01T12:00:00",
    createdBy: "james.m",
    dbEngine: "MYSQL",
    host: "10.0.2.30",
    port: 3306,
    databaseName: "mpesa_integration",
    username: "recon_ro",
    connectionTimeout: 20,
    queryTimeout: 90,
    useSSL: false,
  } as DbStub,
];

const MOCK_PROFILES: IngestionProfile[] = [
  // ── DATABASE profiles ─────────────────────────────────────────────────────
  {
    id: "prof-001",
    name: "Core Banking Daily Transactions",
    description:
      "Pulls daily posted transactions from T24 for the configured GL account.",
    stubId: "stub-001",
    stubName: "Core Banking DB - Oracle",
    stubType: "DATABASE",
    profileType: "SQL_QUERY",
    sourceType: "SOURCE",
    outputFormat: "CSV",
    queryText: `SELECT
  t.transaction_id,
  t.transaction_date,
  t.value_date,
  t.amount,
  t.debit_credit,
  t.account_number,
  t.gl_account,
  t.narrative,
  t.reference_number,
  t.branch_code
FROM transactions t
WHERE t.transaction_date >= :start_date
  AND t.transaction_date < :end_date
  AND t.gl_account = :gl_code
  AND t.status = 'POSTED'
ORDER BY t.transaction_date ASC`,
    parameters: [
      { name: "start_date", type: "DATE", label: "Start Date", required: true },
      { name: "end_date", type: "DATE", label: "End Date", required: true },
      {
        name: "gl_code",
        type: "GL_CODE",
        label: "GL Account Code",
        required: true,
      },
    ],
    lastRunAt: "2026-08-26T23:00:00",
    lastRunStatus: "SUCCESS",
    lastRunRowCount: 12847,
    lastRunDurationMs: 3240,
    status: "ACTIVE",
    createdAt: "2026-01-10T09:30:00",
    createdBy: "admin",
  },
  {
    id: "prof-002",
    name: "Pesalink Settlement Query",
    stubId: "stub-002",
    stubName: "Pesalink PostgreSQL",
    stubType: "DATABASE",
    profileType: "SQL_QUERY",
    sourceType: "DESTINATION",
    outputFormat: "CSV",
    queryText: `SELECT
  s.settlement_id,
  s.settlement_date,
  s.bank_reference,
  s.amount,
  s.credit_debit,
  s.sending_bank,
  s.receiving_bank,
  s.account_number,
  s.currency,
  s.status
FROM pesalink_settlements s
WHERE s.settlement_date BETWEEN :start_date AND :end_date
  AND s.receiving_bank = :bank_code
ORDER BY s.settlement_date, s.settlement_id`,
    parameters: [
      { name: "start_date", type: "DATE", label: "Start Date", required: true },
      { name: "end_date", type: "DATE", label: "End Date", required: true },
      {
        name: "bank_code",
        type: "STRING",
        label: "Bank Code",
        required: true,
        defaultValue: "KE0013",
      },
    ],
    lastRunAt: "2026-08-26T22:45:00",
    lastRunStatus: "SUCCESS",
    lastRunRowCount: 3412,
    lastRunDurationMs: 1890,
    status: "ACTIVE",
    createdAt: "2026-01-15T11:30:00",
    createdBy: "admin",
  },
  {
    id: "prof-003",
    name: "M-Pesa C2B Float Query",
    description:
      "Draft query for M-Pesa C2B float reconciliation — pending stub activation.",
    stubId: "stub-006",
    stubName: "M-Pesa C2B MySQL",
    stubType: "DATABASE",
    profileType: "SQL_QUERY",
    sourceType: "DESTINATION",
    outputFormat: "CSV",
    queryText: `SELECT
  txn_id,
  txn_date,
  business_short_code,
  msisdn,
  amount,
  transaction_type,
  receipt_number,
  account_reference,
  transaction_desc
FROM mpesa_c2b_transactions
WHERE txn_date >= :start_date
  AND txn_date < :end_date
ORDER BY txn_date ASC`,
    parameters: [
      { name: "start_date", type: "DATE", label: "Start Date", required: true },
      { name: "end_date", type: "DATE", label: "End Date", required: true },
    ],
    status: "DRAFT",
    createdAt: "2026-03-01T12:30:00",
    createdBy: "james.m",
  },

  // ── SFTP profile ──────────────────────────────────────────────────────────
  {
    id: "prof-004",
    name: "Visa Daily Settlement Pull",
    description:
      "Pulls Visa end-of-day settlement DAT file. Overrides pattern to date-stamped filename.",
    stubId: "stub-003",
    stubName: "Card Scheme SFTP - Visa",
    stubType: "SFTP",
    profileType: "FILE_PULL",
    sourceType: "DESTINATION",
    outputFormat: "TXT",
    remotePathOverride: "/outgoing/settlements/daily/",
    filePatternOverride: "VISA_SETTLEMENT_{yyyyMMdd}.dat",
    expectedFileCount: 1,
    postDownloadActionOverride: "ARCHIVE",
    lastRunAt: "2026-08-27T06:00:00",
    lastRunStatus: "SUCCESS",
    lastRunRowCount: 4203,
    lastRunDurationMs: 135000,
    status: "ACTIVE",
    createdAt: "2026-01-20T09:00:00",
    createdBy: "admin",
  },

  // ── API profile ───────────────────────────────────────────────────────────
  {
    id: "prof-005",
    name: "ATM Transactions Daily Poll",
    description:
      "Fetches ATM transaction records from Intermac API. Date-filtered, paginated.",
    stubId: "stub-004",
    stubName: "ATM Switch API - Intermac",
    stubType: "API",
    profileType: "API_CALL",
    sourceType: "SOURCE",
    outputFormat: "CSV",
    endpointOverride: "/v2/transactions/settlement",
    httpMethodOverride: "GET",
    queryParams: [
      { key: "channel", value: "ATM" },
      { key: "status", value: "SETTLED" },
    ],
    responseDataPath: "$.data.transactions",
    dateRangeParamName: "from_date",
    dateRangeEndParamName: "to_date",
    dateFormat: "yyyy-MM-dd",
    lastRunAt: "2026-08-26T18:00:00",
    lastRunStatus: "SUCCESS",
    lastRunRowCount: 2341,
    lastRunDurationMs: 4200,
    status: "ACTIVE",
    createdAt: "2026-02-01T11:00:00",
    createdBy: "admin",
  },

  // ── EMAIL profile ─────────────────────────────────────────────────────────
  {
    id: "prof-006",
    name: "NOSTRO Statement Ingestion",
    description:
      "Fetches monthly NOSTRO statement Excel attachments from correspondent bank emails.",
    stubId: "stub-005",
    stubName: "Correspondent Bank Email",
    stubType: "EMAIL",
    profileType: "EMAIL_PULL",
    sourceType: "SOURCE",
    outputFormat: "XLSX",
    subjectFilterOverride: "NOSTRO STATEMENT",
    senderFilterOverride: "statements@correspondent.com",
    attachmentPatternOverride: "NOSTRO_STMT_*.xlsx",
    folderOverride: "INBOX/STATEMENTS",
    lastRunAt: "2026-08-01T07:30:00",
    lastRunStatus: "SUCCESS",
    lastRunRowCount: 892,
    lastRunDurationMs: 8100,
    status: "ACTIVE",
    createdAt: "2026-02-10T08:00:00",
    createdBy: "admin",
  },
];

const MOCK_MAPPINGS: GlSourceMapping[] = [
  {
    id: "map-001",
    glMaintenanceId: 1,
    glName: "Mobile Money Clearing",
    glNumber: "GL-1001",
    fileConfigId: 10,
    fileConfigName: "CORE_MMONEY_FILE",
    sourceType: "SOURCE",
    stubId: "stub-001",
    stubName: "Core Banking DB - Oracle",
    stubType: "DATABASE",
    profileId: "prof-001",
    profileName: "Core Banking Daily Transactions",
    profileType: "SQL_QUERY",
    status: "ACTIVE",
    createdAt: "2026-01-10T10:00:00",
  },
  {
    id: "map-002",
    glMaintenanceId: 2,
    glName: "Pesalink Settlement GL",
    glNumber: "GL-2001",
    fileConfigId: 11,
    fileConfigName: "PESALINK_TXN_FILE",
    sourceType: "DESTINATION",
    stubId: "stub-002",
    stubName: "Pesalink PostgreSQL",
    stubType: "DATABASE",
    profileId: "prof-002",
    profileName: "Pesalink Settlement Query",
    profileType: "SQL_QUERY",
    status: "ACTIVE",
    createdAt: "2026-01-15T12:00:00",
  },
  {
    id: "map-003",
    glMaintenanceId: 3,
    glName: "Visa Cards Clearing",
    glNumber: "GL-3001",
    fileConfigId: 12,
    fileConfigName: "VISA_SETTLE_FILE",
    sourceType: "DESTINATION",
    stubId: "stub-003",
    stubName: "Card Scheme SFTP - Visa",
    stubType: "SFTP",
    profileId: "prof-004",
    profileName: "Visa Daily Settlement Pull",
    profileType: "FILE_PULL",
    status: "ACTIVE",
    createdAt: "2026-01-20T09:00:00",
  },
  {
    id: "map-004",
    glMaintenanceId: 4,
    glName: "ATM Settlement GL",
    glNumber: "GL-4001",
    fileConfigId: 13,
    fileConfigName: "ATM_TXN_FILE",
    sourceType: "SOURCE",
    stubId: "stub-004",
    stubName: "ATM Switch API - Intermac",
    stubType: "API",
    profileId: "prof-005",
    profileName: "ATM Transactions Daily Poll",
    profileType: "API_CALL",
    status: "INACTIVE",
    createdAt: "2026-02-01T11:00:00",
  },
  {
    id: "map-005",
    glMaintenanceId: 5,
    glName: "NOSTRO Accounts GL",
    glNumber: "GL-5001",
    fileConfigId: 14,
    fileConfigName: "NOSTRO_STMT_FILE",
    sourceType: "SOURCE",
    stubId: "stub-005",
    stubName: "Correspondent Bank Email",
    stubType: "EMAIL",
    profileId: "prof-006",
    profileName: "NOSTRO Statement Ingestion",
    profileType: "EMAIL_PULL",
    status: "ACTIVE",
    createdAt: "2026-02-10T08:00:00",
  },
];

const MOCK_SCHEDULERS: SchedulerConfig[] = [
  {
    id: "sch-001",
    name: "Core Banking EOD Pull",
    sourceMappingId: "map-001",
    sourceMappingName: "Mobile Money Clearing",
    glName: "Mobile Money Clearing",
    glNumber: "GL-1001",
    stubId: "stub-001",
    stubName: "Core Banking DB - Oracle",
    stubType: "DATABASE",
    profileId: "prof-001",
    profileName: "Core Banking Daily Transactions",
    profileType: "SQL_QUERY",
    triggerMode: "CRON",
    cronExpression: "0 30 23 * * ?",
    timeZone: "Africa/Nairobi",
    stagingPath: "/data/staging/core-banking/mmoney/",
    outputFormat: "CSV",
    enabled: true,
    maxRetries: 3,
    backoffPolicy: "EXPONENTIAL",
    backoffDelaySeconds: 60,
    escalationEmails: ["recon-ops@bank.ke", "it-support@bank.ke"],
    escalationTrigger: "RETRIES_EXHAUSTED",
    status: "SUCCESS",
    lastRunAt: "2026-08-26T23:30:00",
    nextRunAt: "2026-08-27T23:30:00",
    createdAt: "2026-01-10T10:00:00",
  },
  {
    id: "sch-002",
    name: "Pesalink Near-Realtime",
    sourceMappingId: "map-002",
    sourceMappingName: "Pesalink Settlement GL",
    glName: "Pesalink Settlement GL",
    glNumber: "GL-2001",
    stubId: "stub-002",
    stubName: "Pesalink PostgreSQL",
    stubType: "DATABASE",
    profileId: "prof-002",
    profileName: "Pesalink Settlement Query",
    profileType: "SQL_QUERY",
    triggerMode: "INTERVAL",
    intervalValue: 5,
    intervalUnit: "MINUTES",
    intervalMinutes: 5,
    timeZone: "Africa/Nairobi",
    stagingPath: "/data/staging/pesalink/",
    outputFormat: "CSV",
    enabled: true,
    maxRetries: 5,
    backoffPolicy: "LINEAR",
    backoffDelaySeconds: 30,
    escalationEmails: ["recon-ops@bank.ke"],
    status: "RUNNING",
    lastRunAt: "2026-08-27T14:55:00",
    nextRunAt: "2026-08-27T15:00:00",
    createdAt: "2026-01-15T12:00:00",
  },
  {
    id: "sch-003",
    name: "Visa SFTP Daily Pull",
    sourceMappingId: "map-003",
    sourceMappingName: "Visa Cards Clearing",
    glName: "Visa Cards Clearing",
    glNumber: "GL-3001",
    stubId: "stub-003",
    stubName: "Card Scheme SFTP - Visa",
    stubType: "SFTP",
    profileId: "prof-004",
    profileName: "Visa Daily Settlement Pull",
    profileType: "FILE_PULL",
    triggerMode: "CRON",
    cronExpression: "0 0 6 * * ?",
    timeZone: "Africa/Nairobi",
    stagingPath: "/data/staging/visa/",
    outputFormat: "TXT",
    enabled: true,
    maxRetries: 3,
    backoffPolicy: "EXPONENTIAL",
    backoffDelaySeconds: 120,
    escalationEmails: ["cards-recon@bank.ke", "recon-ops@bank.ke"],
    status: "SUCCESS",
    lastRunAt: "2026-08-27T06:00:00",
    nextRunAt: "2026-08-28T06:00:00",
    createdAt: "2026-01-20T09:00:00",
  },
  {
    id: "sch-004",
    name: "ATM API Polling",
    sourceMappingId: "map-004",
    sourceMappingName: "ATM Settlement GL",
    glName: "ATM Settlement GL",
    glNumber: "GL-4001",
    stubId: "stub-004",
    stubName: "ATM Switch API - Intermac",
    stubType: "API",
    profileId: "prof-005",
    profileName: "ATM Transactions Daily Poll",
    profileType: "API_CALL",
    triggerMode: "INTERVAL",
    intervalValue: 15,
    intervalUnit: "MINUTES",
    intervalMinutes: 15,
    timeZone: "Africa/Nairobi",
    stagingPath: "/data/staging/atm/",
    outputFormat: "CSV",
    enabled: false,
    maxRetries: 3,
    backoffPolicy: "FIXED",
    backoffDelaySeconds: 60,
    escalationEmails: ["atm-ops@bank.ke"],
    status: "PAUSED",
    lastRunAt: "2026-08-26T18:00:00",
    createdAt: "2026-02-01T11:00:00",
  },
];

const MOCK_RUNS = [
  {
    id: "run_cb_20260826_233000_a3f2c8",
    schedulerId: "sch-001",
    schedulerName: "Core Banking EOD Pull",
    startedAt: "2026-08-26T23:30:00",
    completedAt: "2026-08-26T23:30:52",
    status: "SUCCESS" as ScheduleStatus,
    rowsPulled: 12847,
    outputFile: "/data/staging/core-banking/mmoney/20260826.csv",
    attempt: 1,
  },
  {
    id: "run_cb_20260825_233000_b7d4e1",
    schedulerId: "sch-001",
    schedulerName: "Core Banking EOD Pull",
    startedAt: "2026-08-25T23:30:00",
    completedAt: "2026-08-25T23:31:10",
    status: "SUCCESS" as ScheduleStatus,
    rowsPulled: 11203,
    outputFile: "/data/staging/core-banking/mmoney/20260825.csv",
    attempt: 1,
  },
  {
    id: "run_pl_20260827_145500_c8e2f1",
    schedulerId: "sch-002",
    schedulerName: "Pesalink Near-Realtime",
    startedAt: "2026-08-27T14:55:00",
    status: "RUNNING" as ScheduleStatus,
    attempt: 1,
  },
  {
    id: "run_vs_20260827_060000_d9f3a2",
    schedulerId: "sch-003",
    schedulerName: "Visa SFTP Daily Pull",
    startedAt: "2026-08-27T06:00:00",
    completedAt: "2026-08-27T06:02:15",
    status: "SUCCESS" as ScheduleStatus,
    rowsPulled: 4203,
    outputFile: "/data/staging/visa/20260827.txt",
    attempt: 3,
  },
  {
    id: "run_cb_20260824_233000_e1a4b3",
    schedulerId: "sch-001",
    schedulerName: "Core Banking EOD Pull",
    startedAt: "2026-08-24T23:30:00",
    completedAt: "2026-08-24T23:32:00",
    status: "FAILED" as ScheduleStatus,
    errorMessage: "ORA-12541: TNS:no listener — database unreachable",
    attempt: 3,
  },
];

const MOCK_QUERY_RESULT: QueryRunResult = {
  columns: [
    "transaction_id",
    "transaction_date",
    "value_date",
    "amount",
    "debit_credit",
    "account_number",
    "gl_account",
    "narrative",
    "reference_number",
    "branch_code",
  ],
  rows: Array.from({ length: 25 }, (_, i) => ({
    transaction_id: `TXN-2026-${String(100001 + i).padStart(6, "0")}`,
    transaction_date: `2026-08-26`,
    value_date: `2026-08-26`,
    amount: +(Math.random() * 50000 + 100).toFixed(2),
    debit_credit: i % 3 === 0 ? "D" : "C",
    account_number: `100${String(20000 + i).padStart(5, "0")}`,
    gl_account: "1001-MMONEY-CLEAR",
    narrative: `MPESA SETTLEMENT REF ${i + 1}`,
    reference_number: `RF${String(900000 + i)}`,
    branch_code: ["NRB", "MSA", "KSM", "ELD"][i % 4],
  })),
  rowCount: 12847,
  durationMs: 3240,
  executedAt: new Date().toISOString(),
  truncated: true,
};

const MOCK_LOGS: Record<string, SchedulerLog[]> = {
  "sch-001": [
    {
      timestamp: "2026-08-26 23:30:00.001",
      level: "INFO",
      message: "Scheduler triggered: Core Banking EOD Pull",
    },
    {
      timestamp: "2026-08-26 23:30:00.045",
      level: "INFO",
      message: "Connecting to Oracle database 10.0.1.50:1521",
    },
    {
      timestamp: "2026-08-26 23:30:01.230",
      level: "INFO",
      message: "Connection established (pool: 1/10)",
    },
    {
      timestamp: "2026-08-26 23:30:01.450",
      level: "DEBUG",
      message: "Executing profile: Core Banking Daily Transactions",
    },
    {
      timestamp: "2026-08-26 23:30:02.100",
      level: "INFO",
      message: "Query executed: 12,847 rows returned in 650ms",
    },
    {
      timestamp: "2026-08-26 23:30:16.450",
      level: "INFO",
      message: "Writing to /data/staging/core-banking/mmoney/20260826.csv",
    },
    {
      timestamp: "2026-08-26 23:30:18.200",
      level: "WARN",
      message:
        "Row 4,592: missing reference number, using fallback TXN-20260826-4592",
    },
    {
      timestamp: "2026-08-26 23:30:24.800",
      level: "INFO",
      message: "Staging write complete: 12,847 rows",
    },
    {
      timestamp: "2026-08-26 23:30:25.100",
      level: "INFO",
      message: "Triggering downstream: reconciliation_engine",
    },
    {
      timestamp: "2026-08-26 23:30:26.000",
      level: "INFO",
      message: "✓ Job completed successfully in 52s",
    },
  ],
  "sch-002": [
    {
      timestamp: "2026-08-27 14:55:00.001",
      level: "INFO",
      message: "Poll cycle #18,492 started",
    },
    {
      timestamp: "2026-08-27 14:55:00.050",
      level: "INFO",
      message: "Executing profile: Pesalink Settlement Query",
    },
    {
      timestamp: "2026-08-27 14:55:00.420",
      level: "INFO",
      message: "PostgreSQL query returned 847 rows in 370ms",
    },
    {
      timestamp: "2026-08-27 14:55:00.680",
      level: "INFO",
      message: "Deduplication check: 0 duplicates found",
    },
    {
      timestamp: "2026-08-27 14:55:01.150",
      level: "INFO",
      message: "Poll cycle completed in 1.15s",
    },
    {
      timestamp: "2026-08-27 14:50:00.300",
      level: "ERROR",
      message: "Connection timeout after 5000ms — retry 1/5",
    },
    {
      timestamp: "2026-08-27 14:50:05.400",
      level: "INFO",
      message: "Retry 1/5 succeeded (5.1s)",
    },
  ],
  "sch-003": [
    {
      timestamp: "2026-08-27 06:00:00.001",
      level: "INFO",
      message: "Scheduler triggered: Visa SFTP Daily Pull",
    },
    {
      timestamp: "2026-08-27 06:00:02.400",
      level: "INFO",
      message: "SFTP connection established (TLS 1.3)",
    },
    {
      timestamp: "2026-08-27 06:00:04.200",
      level: "INFO",
      message: "Executing profile: Visa Daily Settlement Pull",
    },
    {
      timestamp: "2026-08-27 06:00:04.300",
      level: "INFO",
      message: "Pattern match: VISA_SETTLEMENT_20260826.dat (89.4 MB)",
    },
    {
      timestamp: "2026-08-27 06:02:15.800",
      level: "INFO",
      message: "Download complete: 93,741,056 bytes (2m 11s)",
    },
    {
      timestamp: "2026-08-27 06:02:38.900",
      level: "INFO",
      message: "Checksum verified (SHA-256)",
    },
    {
      timestamp: "2026-08-27 06:05:21.000",
      level: "INFO",
      message: "✓ Job completed successfully in 5m 21s",
    },
  ],
  "sch-004": [
    {
      timestamp: "2026-08-26 18:00:00.001",
      level: "INFO",
      message: "Poll cycle #9,201 started",
    },
    {
      timestamp: "2026-08-26 18:00:00.050",
      level: "INFO",
      message: "Executing profile: ATM Transactions Daily Poll",
    },
    {
      timestamp: "2026-08-26 18:00:00.380",
      level: "INFO",
      message: "GET /v2/transactions/settlement → 200 OK (330ms)",
    },
    {
      timestamp: "2026-08-26 18:00:00.500",
      level: "INFO",
      message: "234 ATM transactions received",
    },
    {
      timestamp: "2026-08-26 17:30:00.100",
      level: "WARN",
      message: "429 Too Many Requests — rate limit reached",
    },
    {
      timestamp: "2026-08-26 17:30:00.150",
      level: "INFO",
      message: "Backoff: waiting 30s before retry",
    },
    {
      timestamp: "2026-08-26 17:30:30.200",
      level: "INFO",
      message: "Retry successful: 156 events received",
    },
  ],
};

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable({ providedIn: "root" })
export class DatabridgeService {
  // ── Stubs ─────────────────────────────────────────────────────────────────

  getStubs(): Observable<DataStub[]> {
    return of([...MOCK_STUBS]).pipe(delay(400));
  }

  getStubById(id: string): Observable<DataStub | undefined> {
    return of(MOCK_STUBS.find((s) => s.id === id)).pipe(delay(200));
  }

  createStub(stub: Partial<DataStub>): Observable<DataStub> {
    const newStub = {
      ...stub,
      id: `stub-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "DRAFT",
    } as DataStub;
    MOCK_STUBS.push(newStub);
    return of(newStub).pipe(delay(500));
  }

  updateStub(id: string, stub: Partial<DataStub>): Observable<DataStub> {
    const idx = MOCK_STUBS.findIndex((s) => s.id === id);
    if (idx > -1)
      MOCK_STUBS[idx] = {
        ...MOCK_STUBS[idx],
        ...stub,
        updatedAt: new Date().toISOString(),
      } as DataStub;
    return of(MOCK_STUBS[idx]).pipe(delay(500));
  }

  deleteStub(id: string): Observable<void> {
    const idx = MOCK_STUBS.findIndex((s) => s.id === id);
    if (idx > -1) MOCK_STUBS.splice(idx, 1);
    return of(undefined).pipe(delay(300));
  }

  testConnection(
    stubId: string,
  ): Observable<{ success: boolean; message: string; durationMs: number }> {
    return of({
      success: true,
      message: "Connection successful",
      durationMs: 142,
    }).pipe(delay(1200));
  }

  // ── Ingestion Profiles ────────────────────────────────────────────────────

  getProfiles(): Observable<IngestionProfile[]> {
    return of([...MOCK_PROFILES]).pipe(delay(400));
  }

  getProfileById(id: string): Observable<IngestionProfile | undefined> {
    return of(MOCK_PROFILES.find((p) => p.id === id)).pipe(delay(200));
  }

  getProfilesByStub(stubId: string): Observable<IngestionProfile[]> {
    return of(MOCK_PROFILES.filter((p) => p.stubId === stubId)).pipe(
      delay(200),
    );
  }

  createProfile(
    profile: Partial<IngestionProfile>,
  ): Observable<IngestionProfile> {
    const newP = {
      ...profile,
      id: `prof-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "DRAFT",
    } as IngestionProfile;
    MOCK_PROFILES.push(newP);
    return of(newP).pipe(delay(500));
  }

  updateProfile(
    id: string,
    profile: Partial<IngestionProfile>,
  ): Observable<IngestionProfile> {
    const idx = MOCK_PROFILES.findIndex((p) => p.id === id);
    if (idx > -1) MOCK_PROFILES[idx] = { ...MOCK_PROFILES[idx], ...profile };
    return of(MOCK_PROFILES[idx]).pipe(delay(500));
  }

  deleteProfile(id: string): Observable<void> {
    const idx = MOCK_PROFILES.findIndex((p) => p.id === id);
    if (idx > -1) MOCK_PROFILES.splice(idx, 1);
    return of(undefined).pipe(delay(300));
  }

  runProfile(
    profileId: string,
    params: Record<string, any>,
  ): Observable<QueryRunResult> {
    const idx = MOCK_PROFILES.findIndex((p) => p.id === profileId);
    if (idx > -1) {
      MOCK_PROFILES[idx].lastRunAt = new Date().toISOString();
      MOCK_PROFILES[idx].lastRunStatus = "SUCCESS";
      MOCK_PROFILES[idx].lastRunRowCount = MOCK_QUERY_RESULT.rowCount;
      MOCK_PROFILES[idx].lastRunDurationMs = MOCK_QUERY_RESULT.durationMs;
    }
    return of({
      ...MOCK_QUERY_RESULT,
      executedAt: new Date().toISOString(),
    }).pipe(delay(2000));
  }

  // ── Legacy: keep getQueries/runQuery for anything still referencing them ──

  getQueries(): Observable<IngestionProfile[]> {
    return this.getProfiles();
  }

  runQuery(
    queryId: string,
    params: Record<string, any>,
  ): Observable<QueryRunResult> {
    return this.runProfile(queryId, params);
  }

  // ── GL Source Mappings ────────────────────────────────────────────────────

  getMappings(): Observable<GlSourceMapping[]> {
    return of([...MOCK_MAPPINGS]).pipe(delay(400));
  }

  createMapping(
    mapping: Partial<GlSourceMapping>,
  ): Observable<GlSourceMapping> {
    const newM = {
      ...mapping,
      id: `map-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "ACTIVE",
    } as GlSourceMapping;
    MOCK_MAPPINGS.push(newM);
    return of(newM).pipe(delay(500));
  }

  updateMapping(
    id: string,
    mapping: Partial<GlSourceMapping>,
  ): Observable<GlSourceMapping> {
    const idx = MOCK_MAPPINGS.findIndex((m) => m.id === id);
    if (idx > -1) MOCK_MAPPINGS[idx] = { ...MOCK_MAPPINGS[idx], ...mapping };
    return of(MOCK_MAPPINGS[idx]).pipe(delay(500));
  }

  deleteMapping(id: string): Observable<void> {
    const idx = MOCK_MAPPINGS.findIndex((m) => m.id === id);
    if (idx > -1) MOCK_MAPPINGS.splice(idx, 1);
    return of(undefined).pipe(delay(300));
  }

  // ── Scheduler ─────────────────────────────────────────────────────────────

  getSchedulers(): Observable<SchedulerConfig[]> {
    return of([...MOCK_SCHEDULERS]).pipe(delay(400));
  }

  createScheduler(
    config: Partial<SchedulerConfig>,
  ): Observable<SchedulerConfig> {
    const newS = {
      ...config,
      id: `sch-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "PENDING",
    } as SchedulerConfig;
    MOCK_SCHEDULERS.push(newS);
    return of(newS).pipe(delay(500));
  }

  updateScheduler(
    id: string,
    config: Partial<SchedulerConfig>,
  ): Observable<SchedulerConfig> {
    const idx = MOCK_SCHEDULERS.findIndex((s) => s.id === id);
    if (idx > -1) MOCK_SCHEDULERS[idx] = { ...MOCK_SCHEDULERS[idx], ...config };
    return of(MOCK_SCHEDULERS[idx]).pipe(delay(500));
  }

  toggleScheduler(id: string): Observable<SchedulerConfig> {
    const idx = MOCK_SCHEDULERS.findIndex((s) => s.id === id);
    if (idx > -1) {
      MOCK_SCHEDULERS[idx].enabled = !MOCK_SCHEDULERS[idx].enabled;
      MOCK_SCHEDULERS[idx].status = MOCK_SCHEDULERS[idx].enabled
        ? "PENDING"
        : "PAUSED";
    }
    return of(MOCK_SCHEDULERS[idx]).pipe(delay(300));
  }

  // ── Scheduler Runs & Logs ─────────────────────────────────────────────────

  getSchedulerRuns(schedulerId?: string): Observable<SchedulerRun[]> {
    const runs = schedulerId
      ? MOCK_RUNS.filter((r) => r.schedulerId === schedulerId)
      : MOCK_RUNS;
    return of([...runs] as SchedulerRun[]).pipe(delay(400));
  }

  getLogs(schedulerId: string): Observable<SchedulerLog[]> {
    return of(MOCK_LOGS[schedulerId] ?? []).pipe(delay(300));
  }
}
