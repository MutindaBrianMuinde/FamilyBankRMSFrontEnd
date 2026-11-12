import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { TokenStorageService } from './token-storage.service';
import { DashboardSpec } from 'src/app/data/types/dashboard-spec.types';

/**
 * A single frame sent from the server over the WebSocket.
 *
 * The chat exchange is a sequence of these frames on a session-scoped topic:
 *   SOURCES → CHUNK × N → DONE
 *   SOURCES → NO_CONTEXT     (nothing relevant found, LLM not called)
 *   ERROR                    (something went wrong server-side)
 */
export interface AiPlanStep {
  tool: string;
  parameters?: Record<string, any>;
  why?: string;
}

export interface AiToolPlan {
  summary?: string;
  steps?: AiPlanStep[];
  missing_info?: string[];
}

export interface AiPlanCandidate {
  toolId: string;
  toolType?: string;
  name?: string;
  description?: string;
  score?: number;
}

/** Server-side handle for an uploaded attachment, returned by the upload endpoint. */
export interface AttachmentHandle {
  attachmentId: string;
  name: string;
  type: string;
  size: number;
}

export interface AiResponseChunk {
  type: 'SOURCES' | 'CHUNK' | 'DONE' | 'NO_CONTEXT' | 'ERROR' | 'PLAN' | 'CLARIFY'
      | 'EXEC_START' | 'STEP_START' | 'STEP_RESULT' | 'EXEC_DONE' | 'STEP_CONFIRM'
      | 'VISUALIZE';
  sessionId: string;
  /** Token text — present on CHUNK frames only. Append to the current message. */
  content?: string;
  /** Source chunk references — present on SOURCES frames only. */
  sources?: { docId: string; section: string; module: string; feature: string }[];
  /** Error detail — present on ERROR frames; clarifying question — present on CLARIFY frames;
   *  step/summary message — present on STEP_RESULT / EXEC_START / EXEC_DONE frames. */
  message?: string;
  /** Proposed tool plan — present on PLAN frames only (Phase 5). Render as a confirmation card. */
  plan?: AiToolPlan;
  /** Tool candidates the planner considered — present on PLAN frames (transparency). */
  candidates?: AiPlanCandidate[];

  // ── Phase 6 execution fields ──────────────────────────────────────────────
  /** 1-based index of the step — present on STEP_START/STEP_RESULT. */
  stepIndex?: number;
  /** Total steps in the executing plan — present on EXEC_START/STEP_* frames. */
  stepCount?: number;
  /** Plain-language step label — present on STEP_START/STEP_RESULT. */
  stepLabel?: string;
  /** Whether the step succeeded — present on STEP_RESULT. */
  stepSuccess?: boolean;
  /** Succeeded/failed tallies — present on EXEC_DONE. */
  succeededCount?: number;
  failedCount?: number;

  /** Present on STEP_CONFIRM frames — the paused step's proposed/inferred/missing inputs (Phase 4). */
  pendingConfirmation?: AiPendingConfirmation;

  // ── VISUALIZE fields ──────────────────────────────────────────────────────
  /**
   * Present on VISUALIZE frames. The full DashboardSpec produced by the Brain
   * LLM — layout, data bindings (tool references + params), and widget specs
   * with dataMapping paths derived from the tools' captured sample responses.
   * The frontend renders a confirmation card; on user confirmation it navigates
   * to the landing dashboard and executes the bindings with live data.
   */
  dashboardSpec?: DashboardSpec;
}

/** A paused composite step awaiting the user's confirmation (Phase 4). */
export interface AiPendingConfirmation {
  compositeToolId?: string;
  pendingNodeId?: string;
  pendingNodeLabel?: string;
  proposedInputs?: { [key: string]: any };
  inferredParams?: string[];
  missingParams?: string[];
  accumulatedOutputs?: { [key: string]: any };
  depth?: number;
  prompt?: string;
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

  /** Stable conversation key for the current chat; regenerated when a new conversation starts. */
  private conversationId: string = crypto.randomUUID();

  /** Callbacks queued while the connection is being established. */
  private pendingCallbacks: (() => void)[] = [];
  private connecting = false;

  constructor(
    private tokenStorage: TokenStorageService,
    private zone: NgZone,
    private http: HttpClient,
  ) {}

  /**
   * Upload staged files over HTTP (multipart) and return their server-side handles. Files go over
   * HTTP — not the STOMP chat socket, which is 64 KB-capped — and the returned attachmentIds are
   * then passed to {@link ask}. withCredentials sends the auth cookie; the JwtInterceptor adds X-User-Id.
   */
  uploadAttachments(files: File[]): Observable<AttachmentHandle[]> {
    const form = new FormData();
    files.forEach(f => form.append('files', f, f.name));
    form.append('conversationId', this.getConversationId());
    return this.http
      .post<{ attachments: AttachmentHandle[] }>(
        `${environment.apiUrl}/api/v1/ai/attachments`,
        form,
        { withCredentials: true },
      )
      .pipe(map(res => res?.attachments ?? []));
  }

  /** The stable conversation id for the current chat (created lazily, reused across turns). */
  getConversationId(): string {
    if (!this.conversationId) {
      this.conversationId = crypto.randomUUID();
    }
    return this.conversationId;
  }

  /** Start a fresh conversation — subsequent asks() will carry a new conversationId. */
  resetConversation(): void {
    this.conversationId = crypto.randomUUID();
  }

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
  ask(question: string, mode: 'assistant' | 'agent' = 'assistant', attachmentIds: string[] = []): Observable<AiResponseChunk> {
    return new Observable(observer => {
      // sessionId is per-request — it only routes this turn's response frames back to us.
      const sessionId = crypto.randomUUID();
      // conversationId is stable across the whole conversation — the server uses it to load/append
      // durable history and to auto-compact. This is what makes follow-up turns context-aware.
      const conversationId = this.getConversationId();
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
          body: JSON.stringify({ question, sessionId, conversationId, mode, attachmentIds }),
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
