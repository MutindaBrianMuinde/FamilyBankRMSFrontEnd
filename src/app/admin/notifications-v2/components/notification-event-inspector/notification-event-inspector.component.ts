import {
  Component, Input, Output, EventEmitter, ChangeDetectionStrategy
} from '@angular/core';
import { Notification, notificationLabel } from 'src/app/core/models/notification.model';

@Component({
  selector: 'app-notification-event-inspector',
  templateUrl: './notification-event-inspector.component.html',
  styleUrls: ['./notification-event-inspector.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class NotificationEventInspectorComponent {
  @Input() notification!: Notification;
  @Input() route: string | null = null;
  @Output() close = new EventEmitter<void>();
  @Output() navigate = new EventEmitter<string>();

  getLabel(n: Notification): string {
    return notificationLabel(n);
  }

  iconFor(n: Notification): string {
    switch (n.notificationType) {
      case 'CHECKER':        return 'check-circle';
      case 'MAKER':          return 'user-check';
      case 'SFTP_FAILURE':   return 'alert-triangle';
      case 'RECONCILIATION': return 'git-merge';
      case 'ROLLBACK':       return 'rotate-ccw';
      case 'REPORTS':        return 'file-text';
      case 'DATARETRIEVAL':  return 'download-cloud';
      default:               return 'bell';
    }
  }

  iconBg(n: Notification): string {
    switch (n.notificationType) {
      case 'CHECKER':        return '#dbeafe';
      case 'MAKER':          return '#dcfce7';
      case 'SFTP_FAILURE':   return '#fef3c7';
      case 'RECONCILIATION': return '#e0f2fe';
      case 'ROLLBACK':       return '#fee2e2';
      case 'REPORTS':        return '#f1f5f9';
      case 'DATARETRIEVAL':  return '#ecfeff';
      default:               return '#f3f4f6';
    }
  }

  iconColor(n: Notification): string {
    switch (n.notificationType) {
      case 'CHECKER':        return 'var(--dark-blue)';
      case 'MAKER':          return '#16a34a';
      case 'SFTP_FAILURE':   return '#d97706';
      case 'RECONCILIATION': return '#0369a1';
      case 'ROLLBACK':       return '#dc2626';
      case 'REPORTS':        return '#64748b';
      case 'DATARETRIEVAL':  return '#0891b2';
      default:               return '#6b7280';
    }
  }

  outcomeClass(outcome: string | null): string {
    if (!outcome) return '';
    if (outcome === 'APPROVED') return 'badge-approved';
    if (outcome === 'REJECTED') return 'badge-rejected';
    return 'badge-pending';
  }

  onNavigate(): void {
    if (this.route) this.navigate.emit(this.route);
  }
}
