import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { Notification, NotificationPage } from '../models/notification.model';
import { TokenStorageService } from './token-storage.service';

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {

  // Persistent metric connection — stays alive as long as user is logged in
  private metricClient: Client;
  // Panel connection — only active while panel is open
  private panelClient: Client;

  private notifications$ = new BehaviorSubject<Notification[]>([]);
  private historyLoaded = false;
  private currentPage = 0;
  private readonly pageSize = 5;

  readonly notifications = this.notifications$.asObservable();
  hasMore = false;
  isLoading = false;
  totalElements = 0;

  constructor(private http: HttpClient, private tokenStorage: TokenStorageService) {}

  // ── Read tracking (localStorage, per user) ──────────────────────────────────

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
    const updated = this.notifications$.getValue().map(n => ({ ...n, readByThisUser: true }));
    this.notifications$.next(updated);
  }

  markRead(id: number): void {
    const ids = this.getReadIds();
    ids.add(id);
    this.saveReadIds(ids);
    const updated = this.notifications$.getValue().map(n =>
      n.id === id ? { ...n, readByThisUser: true } : n
    );
    this.notifications$.next(updated);
  }

  get unreadCount(): number {
    return this.notifications$.getValue().filter(n => !n.readByThisUser).length;
  }

  // ── Initial load (called on app start for badge count) ──────────────────────

  loadInitial(): void {
    if (this.historyLoaded) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    this.loadHistory(user.email, 0);
    this.historyLoaded = true;
    this.connectMetric();
  }

  // ── Metric WebSocket — persistent, only updates badge via prepend ────────────

  private connectMetric(): void {
    if (this.metricClient?.active) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    const userId = user.id ? String(user.id) : '';

    this.metricClient = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      reconnectDelay: 5000,
      connectHeaders: { 'X-User-Id': userId },
      onConnect: () => {
        this.metricClient.subscribe(`/topic/notifications/${user.email}`, msg => {
          this.prepend(JSON.parse(msg.body));
        });
        const roleName = user.roles?.name;
        if (roleName) {
          this.metricClient.subscribe(`/topic/notifications/role/${roleName}`, msg => {
            this.prepend(JSON.parse(msg.body));
          });
        }
      }
    });
    this.metricClient.activate();
  }

  disconnectMetric(): void {
    if (this.metricClient?.active) this.metricClient.deactivate();
  }

  // ── Panel WebSocket — active only while panel is open ───────────────────────
  // Subscribes to same topics but also reloads history to catch missed items

  connect(): void {
    if (this.panelClient?.active) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    const userId = user.id ? String(user.id) : '';

    // Reload from page 0 to catch anything missed while panel was closed
    this.loadHistory(user.email, 0);

    this.panelClient = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      reconnectDelay: 0,
      connectHeaders: { 'X-User-Id': userId },
      onConnect: () => {
        this.panelClient.subscribe(`/topic/notifications/${user.email}`, msg => {
          this.prepend(JSON.parse(msg.body));
        });
        const roleName = user.roles?.name;
        if (roleName) {
          this.panelClient.subscribe(`/topic/notifications/role/${roleName}`, msg => {
            this.prepend(JSON.parse(msg.body));
          });
        }
      }
    });
    this.panelClient.activate();
  }

  disconnect(): void {
    if (this.panelClient?.active) this.panelClient.deactivate();
  }

  // ── REST ────────────────────────────────────────────────────────────────────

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
    const read = this.getReadIds();
    const n = { ...notification, readByThisUser: read.has(notification.id) };
    this.notifications$.next([n, ...this.notifications$.getValue()]);
    this.totalElements++;
  }

  ngOnDestroy(): void {
    this.disconnect();
    this.disconnectMetric();
  }
}
