import {
  Component, OnInit, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef
} from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import { NotificationService } from 'src/app/core/service/notification.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { NotificationPreferencesService } from '../../data/notification-preferences.service';
import {
  Notification, notificationLabel
} from 'src/app/core/models/notification.model';

export type RightPanelTab = 'inspector' | 'settings';
export type FilterTab = 'all' | 'unread' | 'approvals' | 'system';

@Component({
  selector: 'app-notification-center',
  templateUrl: './notification-center.component.html',
  styleUrls: ['./notification-center.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class NotificationCenterComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  notifications: Notification[] = [];
  filtered: Notification[] = [];

  activeTab: FilterTab = 'all';
  searchQuery = '';
  unreadCount = 0;

  selectedNotification: Notification | null = null;
  rightPanelTab: RightPanelTab = 'inspector';

  // Today / earlier grouping
  todayNotifs: Notification[] = [];
  earlierNotifs: Notification[] = [];

  constructor(
    public notificationService: NotificationService,
    public notificationToast: NotificationToastService,
    public prefsService: NotificationPreferencesService,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) { }

  ngOnInit(): void {
    this.notificationService.loadInitial();

    this.notificationService.notifications
      .pipe(takeUntil(this.destroy$))
      .subscribe(list => {
        this.notifications = list;
        this.unreadCount = this.notificationService.unreadCount;
        this.applyFilter();
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // ── Filtering ──────────────────────────────────────────────────────────────

  setTab(tab: FilterTab): void {
    this.activeTab = tab;
    this.applyFilter();
  }

  onSearch(q: string): void {
    this.searchQuery = q;
    this.applyFilter();
  }

  private applyFilter(): void {
    let list = [...this.notifications];

    // Tab filter
    switch (this.activeTab) {
      case 'unread':
        list = list.filter(n => !n.readByThisUser);
        break;
      case 'approvals':
        list = list.filter(n =>
          n.notificationType === 'CHECKER' || n.notificationType === 'MAKER'
        );
        break;
      case 'system':
        list = list.filter(n =>
          n.notificationType === 'SFTP_FAILURE' ||
          n.notificationType === 'RECONCILIATION' ||
          n.notificationType === 'DATARETRIEVAL'
        );
        break;
    }

    // Search filter
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(n =>
        (n.message || '').toLowerCase().includes(q) ||
        (n.entityName || '').toLowerCase().includes(q) ||
        (n.initiatedBy || '').toLowerCase().includes(q) ||
        notificationLabel(n).toLowerCase().includes(q)
      );
    }

    this.filtered = list;
    this.groupByDate();
  }

  private groupByDate(): void {
    const todayStr = new Date().toDateString();
    this.todayNotifs = this.filtered.filter(
      n => new Date(n.notificationTime).toDateString() === todayStr
    );
    this.earlierNotifs = this.filtered.filter(
      n => new Date(n.notificationTime).toDateString() !== todayStr
    );
  }

  // ── Selection ──────────────────────────────────────────────────────────────

  openDetail(n: Notification): void {
    this.notificationService.markRead(n.id);
    this.notificationService.getById(n.id).subscribe({
      next: detail => {
        this.selectedNotification = detail;
        this.rightPanelTab = 'inspector';
        this.cdr.markForCheck();
      },
      error: () => {
        this.selectedNotification = n;
        this.rightPanelTab = 'inspector';
        this.cdr.markForCheck();
      }
    });
  }

  closeDetail(): void {
    this.selectedNotification = null;
    // stay on the Details tab, showing the empty state,
    // rather than bouncing the user into Preferences
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  markAllRead(): void {
    this.notificationService.markAllRead();
  }

  loadMore(): void {
    this.notificationService.loadMore();
  }

  resolveRoute(n: Notification | null): string | null {
    if (!n?.navigation) return null;
    const nav = n.navigation.toUpperCase();
    const id = n.entityId;
    if (nav.includes('USER')) return id ? `/admin/user-accounts/view-account/${id}` : '/admin/user-accounts/all';
    if (nav.includes('ROLE')) return id ? `/admin/roles/view-role/${id}` : '/admin/roles/view';
    if (nav.includes('POLICY')) return id ? `/admin/access-policies/view/${id}` : '/admin/access-policies';
    if (nav.includes('ROLLBACK')) return '/users/rollback';
    if (nav.includes('MANUAL_MATCH')) return '/users/manual-triggers';
    if (nav.includes('GL_MAINTENANCE')) return '/admin/configurations/gl-maintenance';
    if (nav.includes('STATUS_CLASS')) return '/admin/configurations/recon-status/status-classification';
    if (nav.includes('RECONCILIATION')) return '/users/reconciliation-dashboard';
    return null;
  }

  navigateTo(route: string): void {
    this.router.navigate([route]);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  getLabel(n: Notification): string {
    return notificationLabel(n);
  }

  tabCount(tab: FilterTab): number {
    switch (tab) {
      case 'all': return this.notifications.length;
      case 'unread': return this.unreadCount;
      case 'approvals':
        return this.notifications.filter(n =>
          n.notificationType === 'CHECKER' || n.notificationType === 'MAKER'
        ).length;
      case 'system':
        return this.notifications.filter(n =>
          n.notificationType === 'SFTP_FAILURE' ||
          n.notificationType === 'RECONCILIATION' ||
          n.notificationType === 'DATARETRIEVAL'
        ).length;
    }
  }

  iconFor(n: Notification): string {
    switch (n.notificationType) {
      case 'CHECKER': return 'check-circle';
      case 'MAKER': return 'user-check';
      case 'SFTP_FAILURE': return 'alert-triangle';
      case 'RECONCILIATION': return 'git-merge';
      case 'ROLLBACK': return 'rotate-ccw';
      case 'REPORTS': return 'file-text';
      case 'DATARETRIEVAL': return 'download-cloud';
      default: return 'bell';
    }
  }

  iconBgFor(n: Notification): string {
    switch (n.notificationType) {
      case 'CHECKER': return '#dbeafe';
      case 'MAKER': return '#dcfce7';
      case 'SFTP_FAILURE': return '#fef3c7';
      case 'RECONCILIATION': return '#e0f2fe';
      case 'ROLLBACK': return '#fee2e2';
      case 'REPORTS': return '#f1f5f9';
      default: return '#f3f4f6';
    }
  }

  iconColorFor(n: Notification): string {
    switch (n.notificationType) {
      case 'CHECKER': return 'var(--dark-blue)';
      case 'MAKER': return '#16a34a';
      case 'SFTP_FAILURE': return '#d97706';
      case 'RECONCILIATION': return '#0369a1';
      case 'ROLLBACK': return '#dc2626';
      case 'REPORTS': return '#64748b';
      default: return '#6b7280';
    }
  }
}