// ─────────────────────────────────────────────────────────────────────────────
// Audit Trail — Reconciliation System
// ─────────────────────────────────────────────────────────────────────────────

export enum AuditCategory {
  RECONCILIATION = 'RECONCILIATION',
  SETTLEMENT     = 'SETTLEMENT',
  SECURITY       = 'SECURITY',
  REPORTING      = 'REPORTING',
  CONFIGURATION  = 'CONFIGURATION',
}

export enum AuditSeverity {
  INFO     = 'INFO',
  WARNING  = 'WARNING',
  ERROR    = 'ERROR',
  CRITICAL = 'CRITICAL',
}

export enum AuditStatus {
  SUCCESS = 'SUCCESS',
  FAILURE = 'FAILURE',
  BLOCKED = 'BLOCKED',
  PENDING = 'PENDING',
}

export interface AuditFieldChange {
  field:  string;
  before: any;
  after:  any;
}

export interface AuditData {
  id:           string;
  timestamp:    Date | string;
  category:     AuditCategory;
  severity:     AuditSeverity;
  status:       AuditStatus;
  eventType:    string;   // action label e.g. "RECON_MATCHED"
  activity:     string;   // human-readable summary
  userEmail:    string;
  actorRole?:   string;
  moduleType?:  string;
  resource?:    string;
  resourceId?:  string;
  resourceName?: string;
  ipAddress?:   string;
  deviceId?:    string;   // user-agent / device string
  changes?:     AuditFieldChange[];
  metadata?:    Record<string, any>;
}

export type DateRange = '1h' | '24h' | '7d' | '30d' | '90d' | 'all';
