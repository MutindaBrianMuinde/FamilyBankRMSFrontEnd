import { Injectable } from "@angular/core";
import { Observable, of, delay } from "rxjs";

// ─── Enums ────────────────────────────────────────────────────────────────────

export type StubType = "DATABASE" | "SFTP" | "EMAIL" | "API";
export type DbEngine = "POSTGRESQL" | "MYSQL" | "MSSQL" | "ORACLE" | "MONGODB";
export type OutputFormat = "CSV" | "TXT" | "XLSX";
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

// ─── Stub Interfaces ──────────────────────────────────────────────────────────

export interface StubBase {
  id: string;
  name: string;
  stubType: StubType;
  description?: string;
  glMaintenanceId?: number;
  glName?: string;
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
  password?: string; // never returned in GET; write-only
  schema?: string;
  connectionTimeout: number; // seconds
  queryTimeout: number; // seconds
  useSSL: boolean;
  hostedQueryId?: string; // linked query
}

export type PostDownloadAction = "LEAVE" | "DELETE" | "ARCHIVE";

export type FtpProtocol = "SFTP" | "FTP" | "FTPS_EXPLICIT" | "FTPS_IMPLICIT";
export type FtpTransferMode = "PASSIVE" | "ACTIVE";
export type TlsVerifyMode = "NONE" | "PEER" | "PEER_AND_HOST";

export interface SftpStub extends StubBase {
  stubType: "SFTP";
  // Protocol
  protocol: FtpProtocol; // SFTP | FTP | FTPS_EXPLICIT | FTPS_IMPLICIT
  // Server
  host: string;
  port: number;
  connectionTimeout: number;
  // FTP/FTPS-specific
  transferMode?: FtpTransferMode; // PASSIVE (default) | ACTIVE -- FTP/FTPS only
  tlsVerify?: TlsVerifyMode; // FTPS only
  encoding?: string; // FTP only, e.g. UTF-8
  // Auth
  username: string;
  authMode: "PASSWORD" | "PRIVATE_KEY";
  password?: string;
  privateKeyPath?: string; // SFTP only
  privateKeyPassphrase?: string; // SFTP only
  // Paths
  remotePath: string;
  localDestinationPath: string;
  filePattern: string;
  // Security (SFTP only)
  strictHostKeyChecking: boolean;
  hostKeyFingerprint?: string;
  // File handling
  postDownloadAction: PostDownloadAction;
  archivePath?: string;
  validateChecksum: boolean;
  checksumAlgorithm?: "MD5" | "SHA256";
  checksumFileSuffix?: string;
}

export interface EmailStub extends StubBase {
  stubType: "EMAIL";
  // Protocol
  protocol: EmailProtocol;
  // Server (not used for Graph API / Gmail API)
  host?: string;
  port?: number;
  encryption?: EmailEncryption;
  connectionTimeout?: number;
  // Auth
  authMode: EmailAuthMode;
  username: string; // email address / UPN
  password?: string; // PASSWORD / APP_PASSWORD
  // OAuth2 -- Microsoft (Graph API / Exchange EWS)
  tenantId?: string;
  clientId?: string;
  clientSecret?: string;
  // OAuth2 -- Gmail (service account JSON key path or inline)
  serviceAccountKeyPath?: string;
  impersonatedEmail?: string; // mailbox to impersonate via domain-wide delegation
  refreshToken?: string; // stored refresh token for personal Gmail OAuth2
  // Mailbox / filters (IMAP / EWS / Graph)
  mailbox: string;
  subjectFilter?: string;
  senderFilter?: string;
  attachmentPattern?: string;
  onlyUnread: boolean;
  receivedAfterDays?: number; // only fetch emails from last N days
  noAttachmentAction: "SKIP" | "PROCESS"; // what to do with emails that have no attachments
  // File destination
  localDestinationPath: string;
  // Post-process
  postAction: EmailPostAction;
  targetFolder?: string; // used when postAction === MOVE
}

export type ApiKeyLocation = "HEADER" | "QUERY_PARAM";

export interface KeyValuePair {
  key: string;
  value: string;
}

export interface ApiStub extends StubBase {
  stubType: "API";
  // Endpoint
  baseUrl: string;
  endpoint: string;
  httpMethod: HttpMethod;
  contentType?: string; // application/json | application/xml | application/x-www-form-urlencoded
  connectionTimeout?: number;
  // Auth
  authType: AuthType;
  // API_KEY
  apiKey?: string;
  apiKeyName?: string; // e.g. X-API-Key, apikey
  apiKeyLocation?: ApiKeyLocation; // HEADER | QUERY_PARAM
  // BEARER
  bearerToken?: string;
  // OAUTH2 (Client Credentials)
  clientId?: string;
  clientSecret?: string;
  tokenUrl?: string;
  scope?: string;
  audience?: string;
  // BASIC
  basicUsername?: string;
  basicPassword?: string;
  // MUTUAL_TLS
  clientCertPath?: string;
  clientKeyPath?: string;
  clientKeyPassphrase?: string;
  caCertPath?: string;
  // Static headers & params
  staticHeaders?: KeyValuePair[];
  staticQueryParams?: KeyValuePair[];
  // Request body (POST/PUT/PATCH)
  requestBodyTemplate?: string;
  // Response
  responseRootPath?: string; // JSONPath to records array, e.g. data.items
  // Pagination
  paginationType?: "NONE" | "PAGE_NUMBER" | "OFFSET" | "CURSOR";
  // PAGE_NUMBER
  pageParamName?: string;
  pageSizeParamName?: string;
  pageSize?: number;
  startPage?: number; // 0 or 1
  // OFFSET
  offsetParamName?: string;
  limitParamName?: string;
  // CURSOR
  cursorParamName?: string;
  nextCursorResponsePath?: string; // JSONPath where next cursor lives in response
  // Stop condition
  stopConditionField?: string; // e.g. has_more or meta.next
  stopConditionValue?: string; // e.g. false or null
  // Rate limiting & retry
  rateLimitPerMinute?: number;
  honorRetryAfterHeader?: boolean;
  maxRetries?: number;
  retryOnStatusCodes?: string; // comma-separated e.g. 429,502,503
  // SSL
  verifySsl?: boolean;
  // Incremental / date filter
  dateParamName?: string;
  dateFormat?: string;
}

export type DataStub = DbStub | SftpStub | EmailStub | ApiStub;

// ─── Hosted Query ─────────────────────────────────────────────────────────────

export interface HostedQuery {
  id: string;
  name: string;
  stubId: string;
  stubName: string;
  glMaintenanceId: number;
  glName: string;
  fileConfigId?: number;
  fileConfigName?: string;
  sourceType: SourceType;
  queryText: string;
  parameters: QueryParameter[];
  lastRunAt?: string;
  lastRunStatus?: "SUCCESS" | "FAILED" | "RUNNING";
  lastRunRowCount?: number;
  lastRunDurationMs?: number;
  description?: string;
  createdAt: string;
  createdBy?: string;
  status: StubStatus;
}

export interface QueryParameter {
  name: string;
  type: "DATE" | "DATE_RANGE" | "STRING" | "NUMBER" | "GL_CODE";
  label: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface QueryRunResult {
  columns: string[];
  rows: Record<string, any>[];
  rowCount: number;
  durationMs: number;
  executedAt: string;
  truncated: boolean; // true if more rows exist beyond preview limit
}

// ─── Scheduler ────────────────────────────────────────────────────────────────

export interface SchedulerConfig {
  id: string;
  name: string;
  stubId: string;
  stubName: string;
  stubType: StubType;
  glName?: string;
  triggerMode: TriggerMode;
  cronExpression?: string; // for CRON mode
  intervalMinutes?: number; // for INTERVAL mode
  stagingPath: string;
  outputFormat: OutputFormat;
  enabled: boolean;
  maxRetries: number;
  backoffPolicy: BackoffPolicy;
  backoffDelaySeconds: number;
  escalationEmails: string[];
  status: ScheduleStatus;
  lastRunAt?: string;
  nextRunAt?: string;
  createdAt: string;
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

// ─── GL Source Mapping ────────────────────────────────────────────────────────

export interface GlSourceMapping {
  id: string;
  glMaintenanceId: number;
  glName: string;
  glNumber: string;
  fileConfigId: number;
  fileConfigName: string;
  sourceType: SourceType;
  stubId: string;
  stubName: string;
  stubType: StubType;
  hostedQueryId?: string;
  hostedQueryName?: string;
  status: StubStatus;
  createdAt: string;
}

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_STUBS: DataStub[] = [
  {
    id: "stub-001",
    name: "Core Banking DB - Oracle",
    stubType: "DATABASE",
    description: "Direct Oracle connection to core banking T24 database",
    glName: "Mobile Money Clearing",
    glMaintenanceId: 1,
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
    glName: "Pesalink Settlement GL",
    glMaintenanceId: 2,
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
    glName: "Visa Cards Clearing",
    glMaintenanceId: 3,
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
    filePattern: "SETTLE_date.txt",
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
    glName: "ATM Settlement GL",
    glMaintenanceId: 4,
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
    glName: "NOSTRO Account USD",
    glMaintenanceId: 5,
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
    glName: "Mobile Money Float",
    glMaintenanceId: 6,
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

const MOCK_QUERIES: HostedQuery[] = [
  {
    id: "qry-001",
    name: "Core Banking Daily Transactions",
    stubId: "stub-001",
    stubName: "Core Banking DB - Oracle",
    glMaintenanceId: 1,
    glName: "Mobile Money Clearing",
    fileConfigId: 10,
    fileConfigName: "CORE_MMONEY_FILE",
    sourceType: "SOURCE",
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
    description:
      "Pulls daily posted transactions from T24 for the configured GL account.",
    createdAt: "2026-01-10T09:30:00",
    createdBy: "admin",
    status: "ACTIVE",
  },
  {
    id: "qry-002",
    name: "Pesalink Settlement Query",
    stubId: "stub-002",
    stubName: "Pesalink PostgreSQL",
    glMaintenanceId: 2,
    glName: "Pesalink Settlement GL",
    fileConfigId: 11,
    fileConfigName: "PESALINK_TXN_FILE",
    sourceType: "DESTINATION",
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
    createdAt: "2026-01-15T11:30:00",
    createdBy: "admin",
    status: "ACTIVE",
  },
  {
    id: "qry-003",
    name: "M-Pesa C2B Float Query",
    stubId: "stub-006",
    stubName: "M-Pesa C2B MySQL",
    glMaintenanceId: 6,
    glName: "Mobile Money Float",
    fileConfigId: 15,
    fileConfigName: "MPESA_C2B_FILE",
    sourceType: "DESTINATION",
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
    lastRunAt: undefined,
    lastRunStatus: undefined,
    description:
      "Draft query for M-Pesa C2B float reconciliation - pending stub activation.",
    createdAt: "2026-03-01T12:30:00",
    createdBy: "james.m",
    status: "DRAFT",
  },
];

const MOCK_SCHEDULERS: SchedulerConfig[] = [
  {
    id: "sch-001",
    name: "Core Banking EOD Pull",
    stubId: "stub-001",
    stubName: "Core Banking DB - Oracle",
    stubType: "DATABASE",
    glName: "Mobile Money Clearing",
    triggerMode: "CRON",
    cronExpression: "0 30 23 * * ?",
    stagingPath: "/data/staging/core-banking/mmoney/",
    outputFormat: "CSV",
    enabled: true,
    maxRetries: 3,
    backoffPolicy: "EXPONENTIAL",
    backoffDelaySeconds: 60,
    escalationEmails: ["recon-ops@bank.ke", "it-support@bank.ke"],
    status: "SUCCESS",
    lastRunAt: "2026-08-26T23:30:00",
    nextRunAt: "2026-08-27T23:30:00",
    createdAt: "2026-01-10T10:00:00",
  },
  {
    id: "sch-002",
    name: "Pesalink Near-Realtime",
    stubId: "stub-002",
    stubName: "Pesalink PostgreSQL",
    stubType: "DATABASE",
    glName: "Pesalink Settlement GL",
    triggerMode: "INTERVAL",
    intervalMinutes: 5,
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
    stubId: "stub-003",
    stubName: "Card Scheme SFTP - Visa",
    stubType: "SFTP",
    glName: "Visa Cards Clearing",
    triggerMode: "CRON",
    cronExpression: "0 0 6 * * ?",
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
    stubId: "stub-004",
    stubName: "ATM Switch API - Intermac",
    stubType: "API",
    glName: "ATM Settlement GL",
    triggerMode: "INTERVAL",
    intervalMinutes: 15,
    stagingPath: "/data/staging/atm/",
    outputFormat: "CSV",
    enabled: false,
    maxRetries: 3,
    backoffPolicy: "FIXED",
    backoffDelaySeconds: 60,
    escalationEmails: ["atm-ops@bank.ke"],
    status: "PAUSED",
    lastRunAt: "2026-08-26T18:00:00",
    nextRunAt: undefined,
    createdAt: "2026-02-01T11:00:00",
  },
];

const MOCK_RUNS: SchedulerRun[] = [
  {
    id: "run-001",
    schedulerId: "sch-001",
    schedulerName: "Core Banking EOD Pull",
    startedAt: "2026-08-26T23:30:00",
    completedAt: "2026-08-26T23:30:52",
    status: "SUCCESS",
    rowsPulled: 12847,
    outputFile: "/data/staging/core-banking/mmoney/20260826.csv",
    attempt: 1,
  },
  {
    id: "run-002",
    schedulerId: "sch-001",
    schedulerName: "Core Banking EOD Pull",
    startedAt: "2026-08-25T23:30:00",
    completedAt: "2026-08-25T23:31:10",
    status: "SUCCESS",
    rowsPulled: 11203,
    outputFile: "/data/staging/core-banking/mmoney/20260825.csv",
    attempt: 1,
  },
  {
    id: "run-003",
    schedulerId: "sch-002",
    schedulerName: "Pesalink Near-Realtime",
    startedAt: "2026-08-27T14:55:00",
    completedAt: "2026-08-27T14:55:08",
    status: "RUNNING",
    rowsPulled: undefined,
    attempt: 1,
  },
  {
    id: "run-004",
    schedulerId: "sch-003",
    schedulerName: "Visa SFTP Daily Pull",
    startedAt: "2026-08-27T06:00:00",
    completedAt: "2026-08-27T06:02:15",
    status: "SUCCESS",
    rowsPulled: 4203,
    outputFile: "/data/staging/visa/20260827.txt",
    attempt: 1,
  },
  {
    id: "run-005",
    schedulerId: "sch-001",
    schedulerName: "Core Banking EOD Pull",
    startedAt: "2026-08-24T23:30:00",
    completedAt: "2026-08-24T23:32:00",
    status: "FAILED",
    errorMessage: "ORA-12541: TNS:no listener — database unreachable",
    attempt: 3,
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
    hostedQueryId: "qry-001",
    hostedQueryName: "Core Banking Daily Transactions",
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
    hostedQueryId: "qry-002",
    hostedQueryName: "Pesalink Settlement Query",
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
    status: "INACTIVE",
    createdAt: "2026-02-01T11:00:00",
  },
];

// ─── Mock Query Result ────────────────────────────────────────────────────────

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

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable({ providedIn: "root" })
export class DatabridgeService {
  // ── Stubs ────────────────────────────────────────────────────────────────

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

  // ── Hosted Queries ───────────────────────────────────────────────────────

  getQueries(): Observable<HostedQuery[]> {
    return of([...MOCK_QUERIES]).pipe(delay(400));
  }

  getQueryById(id: string): Observable<HostedQuery | undefined> {
    return of(MOCK_QUERIES.find((q) => q.id === id)).pipe(delay(200));
  }

  createQuery(query: Partial<HostedQuery>): Observable<HostedQuery> {
    const newQ = {
      ...query,
      id: `qry-${Date.now()}`,
      createdAt: new Date().toISOString(),
      status: "DRAFT",
    } as HostedQuery;
    MOCK_QUERIES.push(newQ);
    return of(newQ).pipe(delay(500));
  }

  updateQuery(
    id: string,
    query: Partial<HostedQuery>,
  ): Observable<HostedQuery> {
    const idx = MOCK_QUERIES.findIndex((q) => q.id === id);
    if (idx > -1) MOCK_QUERIES[idx] = { ...MOCK_QUERIES[idx], ...query };
    return of(MOCK_QUERIES[idx]).pipe(delay(500));
  }

  runQuery(
    queryId: string,
    params: Record<string, any>,
  ): Observable<QueryRunResult> {
    // Update last run metadata in mock
    const idx = MOCK_QUERIES.findIndex((q) => q.id === queryId);
    if (idx > -1) {
      MOCK_QUERIES[idx].lastRunAt = new Date().toISOString();
      MOCK_QUERIES[idx].lastRunStatus = "SUCCESS";
      MOCK_QUERIES[idx].lastRunRowCount = MOCK_QUERY_RESULT.rowCount;
      MOCK_QUERIES[idx].lastRunDurationMs = MOCK_QUERY_RESULT.durationMs;
    }
    return of({
      ...MOCK_QUERY_RESULT,
      executedAt: new Date().toISOString(),
    }).pipe(delay(2000));
  }

  // ── Scheduler ────────────────────────────────────────────────────────────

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

  getSchedulerRuns(schedulerId?: string): Observable<SchedulerRun[]> {
    const runs = schedulerId
      ? MOCK_RUNS.filter((r) => r.schedulerId === schedulerId)
      : MOCK_RUNS;
    return of([...runs]).pipe(delay(400));
  }

  // ── GL Source Mapping ────────────────────────────────────────────────────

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

  deleteMapping(id: string): Observable<void> {
    const idx = MOCK_MAPPINGS.findIndex((m) => m.id === id);
    if (idx > -1) MOCK_MAPPINGS.splice(idx, 1);
    return of(undefined).pipe(delay(300));
  }
}
