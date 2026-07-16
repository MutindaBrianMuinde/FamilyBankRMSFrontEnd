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

  private client: Client;
  private notifications$ = new BehaviorSubject<Notification[]>([]);
  private historyLoaded = false;
  private currentPage = 0;
  private readonly pageSize = 5;

  readonly notifications = this.notifications$.asObservable();
  hasMore = false;
  isLoading = false;
  totalElements = 0;

  constructor(private http: HttpClient, private tokenStorage: TokenStorageService) {}

  // Called on app load (ngOnInit of header) — loads badge count without opening WS
  loadInitial(): void {
    if (this.historyLoaded) return;
    const user = this.tokenStorage.getUser();
    if (!user?.email) return;
    this.loadHistory(user.email, 0);
    this.historyLoaded = true;
  }

  connect(): void {
    if (this.client?.active) return;

    const user = this.tokenStorage.getUser();
    if (!user?.email) return;

    // history already loaded by loadInitial(), skip
    if (!this.historyLoaded) {
      this.loadHistory(user.email, 0);
      this.historyLoaded = true;
    }

    const userId = user.id ? String(user.id) : '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      reconnectDelay: 0,
      connectHeaders: { 'X-User-Id': userId },
      onConnect: () => {
        this.client.subscribe(`/topic/notifications/${user.email}`, msg => {
          this.prepend(JSON.parse(msg.body));
        });
        const roleName = user.roles?.name;
        if (roleName) {
          this.client.subscribe(`/topic/notifications/role/${roleName}`, msg => {
            this.prepend(JSON.parse(msg.body));
          });
        }
      }
    });

    this.client.activate();
  }

  disconnect(): void {
    if (this.client?.active) {
      this.client.deactivate();
    }
  }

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

  markAllRead(): void {
    const updated = this.notifications$.getValue().map(n => ({ ...n, readByThisUser: true }));
    this.notifications$.next(updated);
  }

  get unreadCount(): number {
    return this.notifications$.getValue().filter(n => !n.readByThisUser).length;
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
        const merged = page === 0
          ? data.content
          : [...this.notifications$.getValue(), ...data.content];
        this.notifications$.next(merged);
        this.isLoading = false;
      },
      error: () => { this.isLoading = false; }
    });
  }

  private prepend(notification: Notification): void {
    this.notifications$.next([notification, ...this.notifications$.getValue()]);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
