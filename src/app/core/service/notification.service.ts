import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import {
  Notification,
  NotificationPage,
  notificationLabel,
  notificationStatusLine,
} from '../models/notification.model';
import { TokenStorageService } from './token-storage.service';
import { NotificationToastService } from '../../data/services/notification-toast.service';
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';
import { ResyncAccessService } from './resync-access/resync-access.service';

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {

  private client: Client;

  private notifications$ = new BehaviorSubject<Notification[]>([]);
  private historyLoaded = false;
  private currentPage = 0;
  private readonly pageSize = 5;

  readonly notifications = this.notifications$.asObservable();
  hasMore = false;
  isLoading = false;
  totalElements = 0;

  // ── Reconnect backoff state (new) ───────────────────────────
  private reconnectAttempt = 0;
  private reconnectTimer: any = null;
  private readonly baseDelay = 1000;             // start at 1s
  private readonly maxDelay = 5 * 60 * 1000;      // cap each wait at 5 min
  private readonly giveUpAfter = 60 * 60 * 1000;  // stop entirely after 1 hour total
  private firstFailureAt: number | null = null;
  private hasGivenUp = false;

  constructor(
    private http: HttpClient,
    private tokenStorage: TokenStorageService,
    private zone: NgZone,
    private toast: NotificationToastService,
    private accessPolicyService: AccessPolicy,
    private resyncAccessService: ResyncAccessService
  ) {}

  // ── Read tracking ───────────────────────────────────────────── (unchanged)

  private readKey(): string {
    return `notif_read_${this.tokenStorage.getUser()?.id ?? 'anon'}`;
  }

  private getReadIds(): Set<number> {
    try {
      const raw = localStorage.getItem(this.readKey());
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch { return new Set(); }
  }

  private saveReadIds(ids: Set<number>): void {
    localStorage.setItem(this.readKey(), JSON.stringify([...ids]));
  }

  private applyReadState(notifications: Notification[]): Notification[] {
    const read = this.getReadIds();
    return notifications.map(n => ({ ...n, readByThisUser: read.has(n.id) }));
  }

  markAllRead(): void {
    const ids = new Set(this.notifications$.getValue().map(n => n.id));
    this.saveReadIds(ids);
    this.notifications$.next(
      this.notifications$.getValue().map(n => ({ ...n, readByThisUser: true }))
    );
  }

  markRead(id: number): void {
    const ids = this.getReadIds();
    ids.add(id);
    this.saveReadIds(ids);
    this.notifications$.next(
      this.notifications$.getValue().map(n =>
        n.id === id ? { ...n, readByThisUser: true } : n
      )
    );
  }

  get unreadCount(): number {
    return this.notifications$.getValue().filter(n => !n.readByThisUser).length;
  }

  // ── Init ────────────────────────────────────────────────────── (unchanged)

  loadInitial(): void {
    if (this.historyLoaded) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    this.loadHistory(user.email, 0);
    this.historyLoaded = true;
    this.connect();
  }

  // ── Single persistent WebSocket ────────────────────────────── (upgraded)

  connect(): void {
    if (this.client?.active) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    const userId = user.id ? String(user.id) : '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      connectHeaders: { 'X-User-Id': userId },

      // Heartbeats: actively check the connection is alive rather than
      // waiting to be told it died. This is what actually detects a
      // killed backend — without this, a dead connection can go unnoticed.
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,

      // Reconnects handled manually below (exponential backoff, capped, gives up after 1hr)
      reconnectDelay: 0,

      onConnect: () => {
        // Successful connection — reset all backoff state
        this.reconnectAttempt = 0;
        this.firstFailureAt = null;
        this.hasGivenUp = false;
        clearTimeout(this.reconnectTimer);

        this.client.subscribe(`/topic/notifications/${user.email}`, msg => {
          this.zone.run(() => this.prepend(JSON.parse(msg.body)));
        });

        const roleNames = Array.isArray(user.roles)
          ? user.roles.map((role: any) => role?.name).filter(Boolean)
          : user.roles?.name ? [user.roles.name] : [];

        roleNames.forEach((roleName: string) => {
          this.client.subscribe(`/topic/notifications/role/${roleName}`, msg => {
            this.zone.run(() => this.prepend(JSON.parse(msg.body)));
          });
        });

        const roleId = Array.isArray(user.roles) ? user.roles[0]?.id : user.roles?.id;
        if (roleId) {
          this.client.subscribe(`/topic/role-updates/${roleId}`, msg => {
            this.zone.run(() => {
              this.resyncAccessService.applyUpdate(JSON.parse(msg.body));
            });
          });
        }

        // Personal permission push — private queue, this user only
        // (matches backend's convertAndSendToUser(username, "/queue/profile-updates", ...))
        this.client.subscribe(`/user/queue/profile-updates`, msg => {
          this.zone.run(() => {
            this.accessPolicyService.storeRolePolicies(JSON.parse(msg.body));
          });
        });
      },

      onWebSocketClose: () => this.scheduleReconnect(),
      onStompError: () => this.scheduleReconnect(),
    });

    this.client.activate();
  }

  // ── Reconnect backoff (new) ─────────────────────────────────

  private scheduleReconnect(): void {
    if (this.hasGivenUp) return;

    if (this.firstFailureAt === null) {
      this.firstFailureAt = Date.now();
    }

    const elapsed = Date.now() - this.firstFailureAt;
    if (elapsed >= this.giveUpAfter) {
      this.hasGivenUp = true;
      console.warn('WebSocket: giving up after 1 hour of failed reconnects. Live updates paused — REST calls still work as usual. Refresh or re-login to retry.');
      return;
    }

    const delay = Math.min(this.baseDelay * Math.pow(2, this.reconnectAttempt), this.maxDelay);
    this.reconnectAttempt++;

    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => {
      if (!this.client?.active) {
        this.client.activate();
      }
    }, delay);
  }

  disconnect(): void {
    clearTimeout(this.reconnectTimer);
    if (this.client?.active) this.client.deactivate();
  }

  // ── REST ────────────────────────────────────────────────────── (unchanged)

  loadMore(): void {
    const user = this.tokenStorage.getUser();
    if (!user?.email || this.isLoading || !this.hasMore) return;
    this.loadHistory(user.email, this.currentPage + 1);
  }

  getById(id: number) {
    return this.http.get<Notification>(
      `${environment.apiUrl}/api/v1/notifications/get-notification-by-id`,
      { params: { notificationId: id } }
    );
  }

  private loadHistory(email: string, page: number): void {
    this.isLoading = true;
    this.http.get<NotificationPage>(
      `${environment.apiUrl}/api/v1/notifications/searcn-notification-by-email`,
      { params: { email, pageNumber: page, pageSize: this.pageSize } }
    ).subscribe({
      next: data => {
        this.currentPage = data.number;
        this.hasMore = !data.last;
        this.totalElements = data.totalElements;
        const incoming = this.applyReadState(data.content);
        const merged = page === 0
          ? incoming
          : [...this.notifications$.getValue(), ...incoming];
        this.notifications$.next(merged);
        this.isLoading = false;
      },
      error: () => { this.isLoading = false; }
    });
  }

  private prepend(notification: Notification): void {
    const existing = this.notifications$.getValue();
    const alreadyReceived = existing.some(item => item.id === notification.id);
    const read = this.getReadIds();
    const n = { ...notification, readByThisUser: read.has(notification.id) };
    this.notifications$.next([
      n,
      ...existing.filter(item => item.id !== notification.id),
    ]);

    // A notification may be delivered through both the user's and role topic.
    // Update the stored item, but alert the user only once.
    if (alreadyReceived) return;

    this.totalElements++;

    // Minimal single-line toast (no title). The entityName sits inline within the
    // body but carries the bold "title" styling, e.g.
    //   "ALL_CONFIG_POLICY has been approved".
    // The full deconstructed breakdown is shown in the notification detail modal.
    const subject = notification.entityName || notificationLabel(notification);
    const status = notificationStatusLine(notification);

    // Alert only for messages that arrive through the WebSocket. The structured
    // payload is bound and escaped by AppToastComponent's template.
    this.toast.showNotification({ subject, status }, 3000);
    this.toast.playSound();
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}