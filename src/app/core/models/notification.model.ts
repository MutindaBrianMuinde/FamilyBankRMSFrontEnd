export type NotificationType =
  | 'LOGIN_OTP' | 'PASSWORD' | 'PASSWORD_RESET' | 'PASSWORD_FORGOT_REQUEST'
  | 'SFTP_FAILURE' | 'CHECKER' | 'MAKER' | 'RECONCILIATION'
  | 'ROLLBACK' | 'REPORTS' | 'DATARETRIEVAL';

export type ActionType =
  | 'APPROVE_ROLLBACK' | 'APPROVE_ROLLBACK_UPDATE' | 'APPROVE_MANUAL_MATCH'
  | 'APPROVE_STATUS_CLASSIFICATION' | 'APPROVE_STATUS_CLASSIFICATION_UPDATE'
  | 'APPROVE_USER' | 'APPROVE_USER_UPDATE' | 'APPROVE_ROLE' | 'APPROVE_ROLE_UPDATE'
  | 'APPROVE_POLICY' | 'APPROVE_POLICY_UPDATE'
  | 'APPROVE_GL_MAINTENANCE' | 'APPROVE_GL_MAINTENANCE_UPDATE';

export interface Notification {
  id: number;
  actionType: ActionType | null;
  readByThisUser: boolean;
  notificationTime: string;
  notificationType: NotificationType;
  message: string;
  navigation: string | null;
  outcome: string | null;
  entityId: number | null;
  entityName: string | null;
  initiatedBy: string | null;
}

/**
 * The label shown as the notification headline, e.g. "POLICY UPDATE".
 * Prefers the business actionType, falling back to the notificationType.
 */
export function notificationLabel(
  n: Pick<Notification, 'actionType' | 'notificationType'>
): string {
  const raw = n.actionType || n.notificationType || 'Notification';
  return raw.replace(/_/g, ' ');
}

/**
 * The full headline including the entity, e.g. "POLICY UPDATE - ALL_CONFIG_POLICY".
 */
export function notificationHeadline(
  n: Pick<Notification, 'actionType' | 'notificationType' | 'entityName'>
): string {
  const label = notificationLabel(n);
  return n.entityName ? `${label} - ${n.entityName}` : label;
}

/**
 * The one-line status that follows the entity, e.g. "has been approved".
 * When there is no outcome (e.g. a CHECKER request awaiting review) the short
 * backend guidance message is used instead.
 */
export function notificationStatusLine(
  n: Pick<Notification, 'outcome' | 'message'>
): string {
  return n.outcome ? `has been ${n.outcome.toLowerCase()}` : (n.message ?? '');
}

export interface NotificationPage {
  content: Notification[];
  totalElements: number;
  totalPages: number;
  last: boolean;
  number: number;  // current page
}
