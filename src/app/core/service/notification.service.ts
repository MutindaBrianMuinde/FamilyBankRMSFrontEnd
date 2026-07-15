import { Injectable, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject } from 'rxjs';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { Notification } from '../models/notification.model';
import { TokenStorageService } from './token-storage.service';

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {

  private client: Client;
  private notifications$ = new BehaviorSubject<Notification[]>([]);
  private historyLoaded = false;
  readonly notifications = this.notifications$.asObservable();

  constructor(private http: HttpClient, private tokenStorage: TokenStorageService) {}

  connect(): void {
    if (this.client?.active) return;  // already connected, don't reconnect

    const user = this.tokenStorage.getUser();
    if (!user?.email) return;

    // Load history once only
    if (!this.historyLoaded) {
      this.loadHistory(user.email);
      this.historyLoaded = true;
    }

    const userId = user.id ? String(user.id) : '';

    this.client = new Client({
      // Append X-User-Id as query param on the SockJS URL — this is the only
      // reliable way to pass it through the HTTP upgrade handshake since
      // browsers block custom headers on WebSocket connections
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      reconnectDelay: 0,  // no auto-reconnect — we control connect/disconnect manually
      connectHeaders: { 'X-User-Id': userId },  // also set at STOMP layer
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

  markAllRead(): void {
    const updated = this.notifications$.getValue().map(n => ({ ...n, readByThisUser: true }));
    this.notifications$.next(updated);
  }

  get unreadCount(): number {
    return this.notifications$.getValue().filter(n => !n.readByThisUser).length;
  }

  private loadHistory(email: string): void {
    this.http.get<Notification[]>(`${environment.apiUrl}/api/v1/notifications/${email}`)
      .subscribe({ next: data => this.notifications$.next(data), error: () => {} });
  }

  private prepend(notification: Notification): void {
    this.notifications$.next([notification, ...this.notifications$.getValue()]);
  }

  ngOnDestroy(): void {
    this.disconnect();
  }
}
