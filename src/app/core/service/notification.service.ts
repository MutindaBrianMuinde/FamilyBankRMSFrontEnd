import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { Notification, NotificationPage } from '../models/notification.model';
import { TokenStorageService } from './token-storage.service';
import { NotificationToastService } from '../../data/services/notification-toast.service';
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';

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

  constructor(
    private http: HttpClient,
    private tokenStorage: TokenStorageService,
    private zone: NgZone,
    private toast: NotificationToastService,
    private accessPolicyService: AccessPolicy
  ) {}

  // ── Read tracking ─────────────────────────────────────────────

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

  // ── Init ──────────────────────────────────────────────────────

  loadInitial(): void {
    if (this.historyLoaded) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    this.loadHistory(user.email, 0);
    this.historyLoaded = true;
    this.connect();
  }

  // ── Single persistent WebSocket ──────────────────────────────

  connect(): void {
    if (this.client?.active) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    const userId = user.id ? String(user.id) : '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      reconnectDelay: 500000,
      connectHeaders: { 'X-User-Id': userId },
      onConnect: () => {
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
              this.accessPolicyService.storeRolePolicies(JSON.parse(msg.body));
              // Most permission-aware views read session storage during init.
              // Reloading re-creates the active view so changed access takes
              // effect immediately without waiting for the user to navigate.
              // window.location.reload();
            });
          });
        }
      }
    });
    this.client.activate();
  }

  disconnect(): void {
    if (this.client?.active) this.client.deactivate();
  }

  // ── REST ──────────────────────────────────────────────────────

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

    const title = notification.notificationType?.split('_').join(' ') ?? 'New Notification';
    const body = notification.message ?? '';

    // Alert only for messages that arrive through the WebSocket.
    this.toast.showNotification(title, body, 3000);
    this.toast.playSound();
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
