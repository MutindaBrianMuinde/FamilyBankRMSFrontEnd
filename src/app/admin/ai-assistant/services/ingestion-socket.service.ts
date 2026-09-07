import { Injectable, NgZone, OnDestroy } from "@angular/core";
import { Observable } from "rxjs";
import { Client, IMessage } from "@stomp/stompjs";
import SockJS from "sockjs-client";
import { environment } from "src/environments/environment";
import { TokenStorageService } from "src/app/core/service/token-storage.service";

/**
 * Live per-document progress for one file inside a bulk-upload job.
 * Mirrors the backend `DocIngestProgress`.
 */
export interface DocIngestProgress {
  fileName: string;
  source: string;
  docId?: string;
  docType?: string;
  /** QUEUED | PARSING | EMBEDDING | COMMITTED | FAILED | UNSUPPORTED */
  status: string;
  chunksTotal: number;
  chunksDone: number;
  message: string;
  percent: number;
}

/**
 * Full snapshot of a bulk-upload ingestion job. The backend pushes one of these on every
 * per-file transition (in-progress and done) and on overall completion, so the whole
 * progress picture — every document plus the overall roll-up — arrives in each frame.
 * Mirrors the backend `IngestionJob`.
 */
export interface IngestionJob {
  jobId: string;
  source: string;
  /** RUNNING | COMPLETED | COMPLETED_WITH_ERRORS | FAILED */
  status: string;
  documents: DocIngestProgress[];
  filesTotal: number;
  filesDone: number;
  chunksTotal: number;
  chunksDone: number;
  overallPercent: number;
}

/**
 * Progress update during the PLAN phase (analysis without embedding).
 * Mirrors the backend `IngestionPlanService.PlanProgress`.
 */
export interface PlanProgress {
  planId: string;
  /** ANALYZING | COMPLETE | ERROR */
  status: string;
  filesAnalyzed: number;
  filesTotal: number;
  message: string;
}

/**
 * Live snapshot of an index-profile rebuild (build-and-swap).
 * Mirrors the backend `RebuildProgress`.
 */
export interface RebuildProgress {
  profileId: string;
  profileName: string;
  /** STARTING | CLEARING | RE_EMBEDDING | VERIFYING | COMPLETED | FAILED */
  phase: string;
  message: string;
  percent: number;
  chunksTotal: number;
  chunksDone: number;
}

/**
 * Live snapshot of a RAG profile migration (embedding model/dimension change).
 * Mirrors the backend `MigrationProgress` DTO.
 */
export interface MigrationProgress {
  profileId: string;
  profileName: string;
  /** STARTED | STAGE_1 | STAGE_2 | STAGE_3 | STAGE_4 | STAGE_5 | COMPLETED | FAILED */
  status: string;
  stage: number;
  totalStages: number;
  percent: number;
  stageName: string;
  message: string;
  targetTable: string;
  docsTotal: number;
  docsProcessed: number;
  chunksEmbedded: number;
  elapsedMs: number;
  error?: string;
}

/**
 * Subscribes to server-pushed ingestion progress over the shared STOMP endpoint, replacing
 * the old REST polling loop. Kept separate from {@code AiChatService} / {@code NotificationService}
 * for the same reason they are separate from each other: distinct topic namespace and lifecycle.
 * 
 * Supports two topics:
 * - `/topic/ai.plan.{planId}` - Plan phase progress (analysis)
 * - `/topic/ai.ingestion.{jobId}` - Ingestion phase progress (embedding)
 */
@Injectable({ providedIn: "root" })
export class IngestionSocketService implements OnDestroy {
  private client!: Client;
  private pendingCallbacks: (() => void)[] = [];
  private connecting = false;

  constructor(private tokenStorage: TokenStorageService, private zone: NgZone) {}

  // ══════════════════════════════════════════════════════════════════════════
  // PLAN PHASE - Analysis Progress
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Streams {@link PlanProgress} updates for the PLAN phase. Completes when the plan
   * reaches a terminal status (COMPLETE / ERROR). The STOMP subscription is cleaned up
   * on completion or on unsubscribe.
   * 
   * @param planId The plan ID returned by the `/documents/plan` endpoint
   */
  watchPlan(planId: string): Observable<PlanProgress> {
    return new Observable<PlanProgress>((observer) => {
      const topic = `/topic/ai.plan.${planId}`;
      let sub: { unsubscribe(): void } | null = null;
      let torn = false;

      const subscribe = () => {
        if (torn) return;
        console.log(`[IngestionSocket] Subscribing to plan topic: ${topic}`);
        sub = this.client.subscribe(topic, (msg: IMessage) => {
          this.zone.run(() => {
            try {
              const progress: PlanProgress = JSON.parse(msg.body);
              console.log(`[IngestionSocket] Plan progress: ${progress.status} (${progress.filesAnalyzed}/${progress.filesTotal})`);
              observer.next(progress);
              if (progress.status === "COMPLETE" || progress.status === "ERROR") {
                console.log(`[IngestionSocket] Plan terminal status: ${progress.status}`);
                sub?.unsubscribe();
                observer.complete();
              }
            } catch (e) {
              console.error("[IngestionSocket] Failed to parse plan progress:", e);
            }
          });
        });
      };

      if (this.client?.connected) subscribe();
      else this.ensureConnected(subscribe);

      return () => {
        torn = true;
        sub?.unsubscribe();
        console.log(`[IngestionSocket] Unsubscribed from plan topic: ${topic}`);
      };
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // INGESTION PHASE - Embedding Progress
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Streams {@link IngestionJob} snapshots for {@code jobId}. Completes when the job reaches
   * a terminal status (COMPLETED / COMPLETED_WITH_ERRORS / FAILED). The STOMP subscription is
   * cleaned up on completion or on unsubscribe.
   */
  watch(jobId: string): Observable<IngestionJob> {
    return new Observable<IngestionJob>((observer) => {
      const topic = `/topic/ai.ingestion.${jobId}`;
      let sub: { unsubscribe(): void } | null = null;
      let torn = false;

      const subscribe = () => {
        if (torn) return;
        console.log(`[IngestionSocket] Subscribing to ingestion topic: ${topic}`);
        sub = this.client.subscribe(topic, (msg: IMessage) => {
          this.zone.run(() => {
            try {
              const job: IngestionJob = JSON.parse(msg.body);
              console.log(`[IngestionSocket] Job progress: ${job.status} (${job.filesDone}/${job.filesTotal})`);
              observer.next(job);
              if (job.status && job.status !== "RUNNING") {
                console.log(`[IngestionSocket] Job terminal status: ${job.status}`);
                sub?.unsubscribe();
                observer.complete();
              }
            } catch (e) {
              console.error("[IngestionSocket] Failed to parse job progress:", e);
            }
          });
        });
      };

      if (this.client?.connected) subscribe();
      else this.ensureConnected(subscribe);

      return () => {
        torn = true;
        sub?.unsubscribe();
        console.log(`[IngestionSocket] Unsubscribed from ingestion topic: ${topic}`);
      };
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // REBUILD PHASE - Index Profile Build-and-Swap Progress
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Streams {@link RebuildProgress} snapshots for an index-profile rebuild on
   * `/topic/ai.rebuild.{profileId}`. Completes when the rebuild reaches a terminal phase
   * (COMPLETED / FAILED). The STOMP subscription is cleaned up on completion or unsubscribe,
   * so callers get automatic teardown once the rebuild is done.
   *
   * @param profileId The index profile id being rebuilt
   */
  watchRebuild(profileId: string): Observable<RebuildProgress> {
    return new Observable<RebuildProgress>((observer) => {
      const topic = `/topic/ai.rebuild.${profileId}`;
      let sub: { unsubscribe(): void } | null = null;
      let torn = false;

      const subscribe = () => {
        if (torn) return;
        console.log(`[IngestionSocket] Subscribing to rebuild topic: ${topic}`);
        sub = this.client.subscribe(topic, (msg: IMessage) => {
          this.zone.run(() => {
            try {
              const progress: RebuildProgress = JSON.parse(msg.body);
              console.log(`[IngestionSocket] Rebuild progress: ${progress.phase} (${progress.percent}%)`);
              observer.next(progress);
              if (progress.phase === "COMPLETED" || progress.phase === "FAILED") {
                console.log(`[IngestionSocket] Rebuild terminal phase: ${progress.phase}`);
                sub?.unsubscribe();
                observer.complete();
              }
            } catch (e) {
              console.error("[IngestionSocket] Failed to parse rebuild progress:", e);
            }
          });
        });
      };

      if (this.client?.connected) subscribe();
      else this.ensureConnected(subscribe);

      return () => {
        torn = true;
        sub?.unsubscribe();
        console.log(`[IngestionSocket] Unsubscribed from rebuild topic: ${topic}`);
      };
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RAG MIGRATION PHASE - Profile Migration Progress
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Streams {@link MigrationProgress} snapshots for a RAG profile migration on
   * `/topic/ai.migration.{profileId}`. Migration occurs when activating a profile with a
   * different embedding model/dimension than the current running profile.
   * 
   * Completes when the migration reaches a terminal status (COMPLETED / FAILED). The STOMP
   * subscription is cleaned up on completion or unsubscribe.
   *
   * @param profileId The RAG profile id being migrated
   */
  watchMigration(profileId: string): Observable<MigrationProgress> {
    return new Observable<MigrationProgress>((observer) => {
      const topic = `/topic/ai.migration.${profileId}`;
      let sub: { unsubscribe(): void } | null = null;
      let torn = false;

      const subscribe = () => {
        if (torn) return;
        console.log(`[IngestionSocket] Subscribing to migration topic: ${topic}`);
        sub = this.client.subscribe(topic, (msg: IMessage) => {
          this.zone.run(() => {
            try {
              const progress: MigrationProgress = JSON.parse(msg.body);
              console.log(`[IngestionSocket] Migration progress: ${progress.status} - Stage ${progress.stage}/${progress.totalStages} (${progress.percent}%)`);
              observer.next(progress);
              if (progress.status === "COMPLETED" || progress.status === "FAILED") {
                console.log(`[IngestionSocket] Migration terminal status: ${progress.status}`);
                sub?.unsubscribe();
                observer.complete();
              }
            } catch (e) {
              console.error("[IngestionSocket] Failed to parse migration progress:", e);
            }
          });
        });
      };

      if (this.client?.connected) subscribe();
      else this.ensureConnected(subscribe);

      return () => {
        torn = true;
        sub?.unsubscribe();
        console.log(`[IngestionSocket] Unsubscribed from migration topic: ${topic}`);
      };
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Connection Management
  // ══════════════════════════════════════════════════════════════════════════

  private ensureConnected(callback: () => void): void {
    this.pendingCallbacks.push(callback);
    if (this.connecting) return;

    this.connecting = true;
    const user = this.tokenStorage.getUser();
    const userId = user?.id ? String(user.id) : "";

    console.log("[IngestionSocket] Connecting to WebSocket...");

    this.client = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws?X-User-Id=${userId}`),
      connectHeaders: { "X-User-Id": userId },
      heartbeatIncoming: 10_000,
      heartbeatOutgoing: 10_000,
      reconnectDelay: 3000,  // Auto-reconnect after 3s
      onConnect: () => {
        console.log("[IngestionSocket] Connected to WebSocket");
        this.connecting = false;
        const cbs = [...this.pendingCallbacks];
        this.pendingCallbacks = [];
        cbs.forEach((cb) => cb());
      },
      onWebSocketClose: () => {
        console.log("[IngestionSocket] WebSocket connection closed");
        this.connecting = false;
      },
      onWebSocketError: (error) => {
        console.error("[IngestionSocket] WebSocket error:", error);
      },
      onStompError: (frame) => {
        console.error("[IngestionSocket] STOMP error:", frame.headers["message"]);
      },
    });

    this.client.activate();
  }

  /**
   * Check if the WebSocket is currently connected.
   */
  get isConnected(): boolean {
    return this.client?.connected ?? false;
  }

  ngOnDestroy(): void {
    console.log("[IngestionSocket] Service destroyed, deactivating client");
    if (this.client?.active) this.client.deactivate();
  }
}
