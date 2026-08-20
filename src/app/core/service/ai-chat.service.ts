import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { Observable } from 'rxjs';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { TokenStorageService } from './token-storage.service';

/**
 * A single frame sent from the server over the WebSocket.
 *
 * The chat exchange is a sequence of these frames on a session-scoped topic:
 *   SOURCES → CHUNK × N → DONE
 *   SOURCES → NO_CONTEXT     (nothing relevant found, LLM not called)
 *   ERROR                    (something went wrong server-side)
 */
export interface AiResponseChunk {
  type: 'SOURCES' | 'CHUNK' | 'DONE' | 'NO_CONTEXT' | 'ERROR';
  sessionId: string;
  /** Token text — present on CHUNK frames only. Append to the current message. */
  content?: string;
  /** Source chunk references — present on SOURCES frames only. */
  sources?: { docId: string; section: string; module: string; feature: string }[];
  /** Error detail — present on ERROR frames only. */
  message?: string;
}

/**
 * Manages the AI chat WebSocket connection and request/response lifecycle.
 *
 * <h3>Why a separate STOMP client?</h3>
 * {@code NotificationService} already maintains a STOMP connection, but AI chat
 * is a distinct concern — different topic namespace, different session lifecycle,
 * different failure behaviour. Keeping them separate means one can reconnect or
 * error without affecting the other. The overhead of a second WebSocket is negligible.
 *
 * <h3>Observable contract</h3>
 * {@link ask} returns an Observable that:
 * <ul>
 *   <li>emits each {@link AiResponseChunk} as it arrives from the server</li>
 *   <li>completes automatically when a DONE, NO_CONTEXT, or ERROR frame is received</li>
 *   <li>cleans up the STOMP subscription if the caller unsubscribes early</li>
 * </ul>
 */
@Injectable({ providedIn: 'root' })
export class AiChatService implements OnDestroy {

  private client!: Client;

  /** Callbacks queued while the connection is being established. */
  private pendingCallbacks: (() => void)[] = [];
  private connecting = false;

  constructor(
    private tokenStorage: TokenStorageService,
    private zone: NgZone,
  ) {}

  /**
   * Sends {@code question} to the RAG pipeline and returns a stream of response frames.
   *
   * <p>The caller subscribes once per question. The Observable completes when the
   * server sends DONE, NO_CONTEXT, or ERROR — the STOMP subscription is
   * cleaned up automatically at that point.
   *
   * @param question the user's natural-language question
   * @returns Observable of {@link AiResponseChunk} frames, in arrival order
   */
  ask(question: string, mode: 'assistant' | 'agent' = 'assistant'): Observable<AiResponseChunk> {
    return new Observable(observer => {
      const sessionId = crypto.randomUUID();
      const topic = `/topic/ai.response.${sessionId}`;

      // stompSub is set asynchronously after connection; teardownCalled guards
      // against the race where the observer unsubscribes before we connect.
      let stompSub: { unsubscribe(): void } | null = null;
      let teardownCalled = false;

      const doSend = () => {
        if (teardownCalled) return;

        stompSub = this.client.subscribe(topic, (msg: IMessage) => {
          this.zone.run(() => {
            const chunk: AiResponseChunk = JSON.parse(msg.body);
            observer.next(chunk);

            if (chunk.type === 'DONE' || chunk.type === 'NO_CONTEXT' || chunk.type === 'ERROR') {
              stompSub?.unsubscribe();
              observer.complete();
            }
          });
        });

        this.client.publish({
          destination: '/app/ai.chat',
          body: JSON.stringify({ question, sessionId, mode }),
        });
      };

      if (this.client?.connected) {
        doSend();
      } else {
        this.ensureConnected(doSend);
      }

      // Teardown: called when the Angular subscription is unsubscribed manually.
      return () => {
        teardownCalled = true;
        stompSub?.unsubscribe();
      };
    });
  }

  /**
   * Creates and activates the STOMP client if not already connecting.
   * Queues {@code callback} to run once the connection is established.
   *
   * @param callback action to run after successful connection
   */
  private ensureConnected(callback: () => void): void {
    this.pendingCallbacks.push(callback);
    if (this.connecting) return;

    this.connecting = true;
    const user = this.tokenStorage.getUser();
    const userId = user?.id ? String(user.id) : '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      connectHeaders: { 'X-User-Id': userId },
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      reconnectDelay: 0,
      onConnect: () => {
        this.connecting = false;
        const cbs = [...this.pendingCallbacks];
        this.pendingCallbacks = [];
        cbs.forEach(cb => cb());
      },
      onWebSocketClose: () => {
        this.connecting = false;
      },
    });

    this.client.activate();
  }

  ngOnDestroy(): void {
    if (this.client?.active) this.client.deactivate();
  }
}
