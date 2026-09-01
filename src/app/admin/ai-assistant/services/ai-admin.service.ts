import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { environment } from "src/environments/environment";

// ══════════════════════════════════════════════════════════════════════════
// Ingestion Plan Types
// ══════════════════════════════════════════════════════════════════════════

export type DocumentStatus = "NEW" | "EXISTS_WITH_CHANGES" | "UNCHANGED" | "PARSE_ERROR";
export type ChunkAction = "NEW_EMBED" | "RE_EMBED" | "SKIP" | "REMOVE";

export interface ChunkPlan {
  section: string;
  action: ChunkAction;
  reason: string;
  oldHash?: string;
  newHash?: string;
  contentLength?: number;
  estimatedTokens?: number;
}

export interface DocumentPlan {
  fileName: string;
  docId: string;
  docType: string;
  status: DocumentStatus;
  message: string;
  exists: boolean;
  existingFileHash?: string;
  existingChunkCount?: number;
  chunksToEmbed: number;
  chunksToSkip: number;
  chunksToRemove: number;
  totalChunksInFile: number;
  estimatedTokens: number;
  tokensSaved: number;
  chunks: ChunkPlan[];
}

export interface IngestionPlanResponse {
  planId: string;
  documents: DocumentPlan[];
  totalDocuments: number;
  newDocuments: number;
  existingWithChanges: number;
  unchangedDocuments: number;
  parseErrors: number;
  totalChunks: number;
  chunksToEmbed: number;
  chunksToSkip: number;
  chunksToRemove: number;
  estimatedTokensToEmbed: number;
  estimatedTokensSaved: number;
}

/**
 * Talks to the Phase 1.5 AI Configuration Layer backend
 * ({@code /api/v1/ai/admin/config}). Every response is wrapped in the app's
 * ApiResponse envelope, so we unwrap `.result` here and hand components plain data.
 */
@Injectable({ providedIn: "root" })
export class AiAdminService {
  private readonly base = `${environment.apiUrl}/api/v1/ai/admin/config`;

  constructor(private http: HttpClient) {}

  private unwrap<T>(o: Observable<any>): Observable<T> {
    return o.pipe(map((res) => (res && "result" in res ? res.result : res) as T));
  }

  // Overview
  getOverview(): Observable<any> {
    return this.unwrap(this.http.get(`${this.base}/overview`));
  }

  // Runtime profile (Behaviour + chat model)
  getRuntimeProfile(): Observable<any> {
    return this.unwrap(this.http.get(`${this.base}/runtime-profile`));
  }
  saveRuntimeProfile(dto: any): Observable<any> {
    return this.unwrap(this.http.put(`${this.base}/runtime-profile`, dto));
  }

  // Index profiles (ingest-time)
  listIndexProfiles(): Observable<any[]> {
    return this.unwrap(this.http.get(`${this.base}/index-profiles`));
  }
  createIndexProfile(req: any): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/index-profiles`, req));
  }
  /**
   * Starts an async rebuild. Returns `{ profile, rebuildTopic }` — the topic is the STOMP
   * destination the UI subscribes to for live rebuild progress.
   */
  buildIndexProfile(id: string): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/index-profiles/${id}/build`, {}));
  }
  promoteIndexProfile(id: string): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/index-profiles/${id}/promote`, {}));
  }
  retireIndexProfile(id: string): Observable<any> {
    return this.unwrap(this.http.delete(`${this.base}/index-profiles/${id}`));
  }

  // Documents
  listDocuments(): Observable<any[]> {
    return this.unwrap(this.http.get(`${this.base}/documents`));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // PLAN/CONFIRM/EMBED/COMMIT ingestion flow
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * PLAN phase: Analyzes files without embedding.
   * Returns a plan showing what needs to be embedded vs skipped.
   */
  planIngestion(entries: { file: File; docType: string }[]): Observable<IngestionPlanResponse> {
    const form = new FormData();
    entries.forEach((e) => {
      form.append("files", e.file, e.file.name);
      form.append("docTypes", e.docType || "user_guide");
    });
    return this.unwrap(this.http.post(`${this.base}/documents/plan`, form));
  }

  /**
   * CONFIRM phase: Executes the plan - only embeds what's needed.
   * Returns an IngestionJob for live progress tracking.
   */
  confirmIngestion(planId: string): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/documents/confirm/${planId}`, {}));
  }

  // Legacy direct upload (kept for backward compatibility)
  uploadDocuments(entries: { file: File; docType: string }[]): Observable<any> {
    const form = new FormData();
    entries.forEach((e) => {
      form.append("files", e.file, e.file.name);
      form.append("docTypes", e.docType || "user_guide");
    });
    return this.unwrap(this.http.post(`${this.base}/documents/upload`, form));
  }

  // Live ingestion progress for a job
  getIngestionJob(jobId: string): Observable<any> {
    return this.unwrap(this.http.get(`${this.base}/ingestion/${jobId}`));
  }

  // Audit log
  listAudit(): Observable<any[]> {
    return this.unwrap(this.http.get(`${this.base}/audit-log`));
  }

  // Model registry (LLM / EMBEDDING / RERANKER)
  listModels(): Observable<any[]> {
    return this.unwrap(this.http.get(`${this.base}/models`));
  }
  createModel(req: any): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/models`, req));
  }
  updateModel(id: string, req: any): Observable<any> {
    return this.unwrap(this.http.put(`${this.base}/models/${id}`, req));
  }
  setDefaultModel(id: string): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/models/${id}/default`, {}));
  }
  deleteModel(id: string): Observable<any> {
    return this.unwrap(this.http.delete(`${this.base}/models/${id}`));
  }

  // Test connection
  testConnection(req: any): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/test-connection`, req));
  }

  // Chunk preview
  previewChunks(req: any): Observable<any> {
    return this.unwrap(this.http.post(`${this.base}/chunk-preview`, req));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Upload-based chunk preview (large-document friendly — metadata only in browser)
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Upload a document and preview how a strategy would chunk it. Returns chunk metadata + a
   * previewId; chunk bodies are fetched on demand via {@link getPreviewChunk}.
   */
  previewUpload(file: File, cfg: PreviewConfig): Observable<PreviewResult> {
    const form = new FormData();
    form.append("file", file, file.name);
    if (cfg.strategy != null) form.append("strategy", cfg.strategy);
    if (cfg.headingLevel != null) form.append("headingLevel", String(cfg.headingLevel));
    if (cfg.fixedSize != null) form.append("fixedSize", String(cfg.fixedSize));
    if (cfg.overlap != null) form.append("overlap", String(cfg.overlap));
    if (cfg.delimiter != null) form.append("delimiter", cfg.delimiter);
    if (cfg.keepDelimiter != null) form.append("keepDelimiter", String(cfg.keepDelimiter));
    if (cfg.regex != null) form.append("regex", cfg.regex);
    return this.unwrap(this.http.post(`${this.base}/chunk-preview/upload`, form));
  }

  /** Fetch a single previewed chunk's full content (for the detail modal). */
  getPreviewChunk(previewId: string, chunkId: string): Observable<PreviewChunkDetail> {
    return this.unwrap(
      this.http.get(`${this.base}/chunk-preview/${previewId}/chunks/${encodeURIComponent(chunkId)}`)
    );
  }

  /** Discard a stored preview when leaving the screen (best-effort cleanup). */
  discardPreview(previewId: string): Observable<any> {
    return this.unwrap(this.http.delete(`${this.base}/chunk-preview/${previewId}`));
  }


  // ══════════════════════════════════════════════════════════════════════════
  // Chunking strategies (named, reusable)
  // ══════════════════════════════════════════════════════════════════════════
  listChunkingStrategies(): Observable<ChunkingStrategyDto[]> {
    return this.unwrap(this.http.get(`${this.base}/chunking-strategies`));
  }
  createChunkingStrategy(req: ChunkingStrategyRequest): Observable<ChunkingStrategyDto> {
    return this.unwrap(this.http.post(`${this.base}/chunking-strategies`, req));
  }
  updateChunkingStrategy(id: string, req: ChunkingStrategyRequest): Observable<ChunkingStrategyDto> {
    return this.unwrap(this.http.put(`${this.base}/chunking-strategies/${id}`, req));
  }
  deleteChunkingStrategy(id: string): Observable<any> {
    return this.unwrap(this.http.delete(`${this.base}/chunking-strategies/${id}`));
  }

  // ══════════════════════════════════════════════════════════════════════════
  // RAG profiles (composable — pick models + chunking strategy, then activate one)
  // ══════════════════════════════════════════════════════════════════════════
  listRagProfiles(): Observable<RagProfileDto[]> {
    return this.unwrap(this.http.get(`${this.base}/rag-profiles`));
  }
  createRagProfile(req: RagProfileRequest): Observable<RagProfileDto> {
    return this.unwrap(this.http.post(`${this.base}/rag-profiles`, req));
  }
  updateRagProfile(id: string, req: RagProfileRequest): Observable<RagProfileDto> {
    return this.unwrap(this.http.put(`${this.base}/rag-profiles/${id}`, req));
  }
  activateRagProfile(id: string): Observable<RagProfileDto> {
    return this.unwrap(this.http.post(`${this.base}/rag-profiles/${id}/activate`, {}));
  }
  deleteRagProfile(id: string): Observable<any> {
    return this.unwrap(this.http.delete(`${this.base}/rag-profiles/${id}`));
  }


  // ══════════════════════════════════════════════════════════════════════════
  // Chunk CRUD operations
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * Get all chunks for a document by docId.
   * Uses query param since docId contains slashes (e.g., "client/doc-name").
   */
  getDocumentChunks(docId: string): Observable<DocumentChunksResponse> {
    return this.unwrap(this.http.get(`${this.base}/documents/chunks`, {
      params: { docId }
    }));
  }

  /**
   * Get detailed chunk info including content.
   */
  getChunkById(chunkId: string): Observable<ChunkDetailDto> {
    return this.unwrap(this.http.get(`${this.base}/chunks/${chunkId}`));
  }

  /**
   * Update a chunk's content - triggers re-embedding.
   */
  updateChunk(chunkId: string, content: string): Observable<ChunkUpdateResponse> {
    return this.unwrap(this.http.put(`${this.base}/chunks/${chunkId}`, { content }));
  }

  /**
   * Delete a single chunk.
   */
  deleteChunk(chunkId: string): Observable<DeleteResponse> {
    return this.unwrap(this.http.delete(`${this.base}/chunks/${chunkId}`));
  }

  /**
   * Delete a document and all its chunks.
   * Uses query param since docId contains slashes.
   */
  deleteDocument(docId: string): Observable<DeleteResponse> {
    return this.unwrap(this.http.delete(`${this.base}/documents/by-doc-id`, {
      params: { docId }
    }));
  }
}

// ══════════════════════════════════════════════════════════════════════════
// Chunk Types
// ══════════════════════════════════════════════════════════════════════════

export interface ChunkSummaryDto {
  id: string;
  section: string;
  contentLength: number;
  contentHash: string;
  lastIngested: string;
  active: boolean;
}

export interface ChunkDetailDto {
  id: string;
  docId: string;
  section: string;
  content: string;
  contentLength: number;
  contentHash: string;
  vectorId: string | null;
  embeddingModel: string;
  embeddingDim: number;
  lastIngested: string;
  active: boolean;
}

export interface ChunkUpdateResponse {
  id: string;
  message: string;
  newContentHash: string;
  newVectorId: string;
  lastIngested: string;
}

export interface DocumentChunksResponse {
  docId: string;
  fileName: string;
  docType: string;
  totalChunks: number;
  activeChunks: number;
  chunks: ChunkSummaryDto[];
}

export interface DeleteResponse {
  message: string;
  chunksDeleted: number;
  vectorsDeleted: number;
}

// ══════════════════════════════════════════════════════════════════════════
// RAG Builder Types (chunking strategies + composable RAG profiles)
// ══════════════════════════════════════════════════════════════════════════

export type ChunkingType = "HEADING" | "FIXED_LENGTH" | "DELIMITER" | "RECURSIVE" | "REGEX";

export interface ChunkingStrategyDto {
  id: string;
  name: string;
  description: string;
  type: ChunkingType;
  params: string; // JSON blob
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChunkingStrategyRequest {
  name: string;
  description: string;
  type: ChunkingType | string;
  params: string;
}

export interface RagProfileDto {
  id: string;
  name: string;
  description: string;
  embeddingModelId: string | null;
  embeddingModelName: string | null;
  llmModelId: string | null;
  llmModelName: string | null;
  rerankEnabled: boolean;
  rerankModelId: string | null;
  rerankModelName: string | null;
  chunkingStrategyId: string | null;
  chunkingStrategyName: string | null;
  topK: number;
  similarityFloor: number;
  systemPrompt: string | null;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  activatedAt: string;
}

export interface RagProfileRequest {
  name: string;
  description: string;
  embeddingModelId: string | null;
  llmModelId: string | null;
  rerankEnabled: boolean;
  rerankModelId: string | null;
  chunkingStrategyId: string | null;
  topK: number;
  similarityFloor: number;
  systemPrompt: string;
}

// ══════════════════════════════════════════════════════════════════════════
// Upload-based chunk preview types (metadata list + on-demand chunk body)
// ══════════════════════════════════════════════════════════════════════════

export interface PreviewConfig {
  strategy: string;
  headingLevel?: number | null;
  fixedSize?: number | null;
  overlap?: number | null;
  delimiter?: string | null;
  keepDelimiter?: boolean | null;
  regex?: string | null;
}

export interface PreviewChunkSummary {
  id: string;
  index: number;
  section: string;
  breadcrumb: string;
  chars: number;
  tokens: number;
}

export interface PreviewResult {
  previewId: string;
  fileName: string;
  strategy: string;
  summary: string;
  totalChunks: number;
  totalChars: number;
  totalTokens: number;
  chunks: PreviewChunkSummary[];
}

export interface PreviewChunkDetail {
  id: string;
  index: number;
  section: string;
  breadcrumb: string;
  chars: number;
  tokens: number;
  content: string;
}
