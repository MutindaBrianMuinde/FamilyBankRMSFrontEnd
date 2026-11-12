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

// ══════════════════════════════════════════════════════════════════════════
// Live model search (admin model form)
// ══════════════════════════════════════════════════════════════════════════

export interface ModelSearchRequest {
  id?: string | null;          // existing model id — lets backend resolve masked secrets
  provider: string;            // OLLAMA | GOOGLE | OPENAI | ANTHROPIC | BEDROCK | AZURE_OPENAI
  baseUrl?: string | null;
  apiKey?: string | null;
  awsAccessKey?: string | null;
  awsSecretKey?: string | null;
  awsSessionToken?: string | null;
  awsRegion?: string | null;
  query: string;               // the model name being typed
}

export interface ModelSearchResult {
  supported: boolean;          // false → provider can't be searched (UI stays neutral)
  exists: boolean;             // query exactly matches an available model
  matchedModel: string | null; // canonical id of the exact match
  suggestions: string[];       // substring near-matches (clickable in UI)
  message: string;             // short status text (inline, e.g. "GOOGLE: 401 Unauthorized")
  fullMessage?: string | null; // full raw provider error for the hover tooltip; null when n/a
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

  // Live model search — "does this model exist for the selected provider?"
  searchModels(req: ModelSearchRequest): Observable<ModelSearchResult> {
    return this.unwrap(this.http.post(`${this.base}/models/search`, req));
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

  // ══════════════════════════════════════════════════════════════════════════
  // Tool Definitions (Phase 3 - Tool Registry)
  // ══════════════════════════════════════════════════════════════════════════

  private readonly toolsBase = `${environment.apiUrl}/api/v1/ai/tools`;

  listTools(category?: string, search?: string): Observable<ToolDefinitionListResponse> {
    const params: any = {};
    if (category) params.category = category;
    if (search) params.search = search;
    return this.http.get<ToolDefinitionListResponse>(this.toolsBase, { params });
  }

  getToolById(id: string): Observable<ToolDefinitionDto> {
    return this.http.get<ToolDefinitionDto>(`${this.toolsBase}/${id}`);
  }

  getToolByToolId(toolId: string): Observable<ToolDefinitionDto> {
    return this.http.get<ToolDefinitionDto>(`${this.toolsBase}/by-tool-id/${toolId}`);
  }

  createTool(request: ToolDefinitionRequest): Observable<ToolDefinitionDto> {
    return this.http.post<ToolDefinitionDto>(this.toolsBase, request);
  }

  updateTool(id: string, request: ToolDefinitionRequest): Observable<ToolDefinitionDto> {
    return this.http.put<ToolDefinitionDto>(`${this.toolsBase}/${id}`, request);
  }

  deleteTool(id: string): Observable<void> {
    return this.http.delete<void>(`${this.toolsBase}/${id}`);
  }

  toggleToolEnabled(id: string, enabled: boolean): Observable<ToolDefinitionDto> {
    return this.http.patch<ToolDefinitionDto>(`${this.toolsBase}/${id}/enabled`, { enabled });
  }

  getEnabledTools(category?: string): Observable<ToolInfo[]> {
    const params: any = {};
    if (category) params.category = category;
    return this.http.get<ToolInfo[]>(`${this.toolsBase}/enabled`, { params });
  }

  getToolCategories(): Observable<string[]> {
    return this.http.get<string[]>(`${this.toolsBase}/categories`);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Composite Tools (Phase 3/4 - canvas-authored graphs) + Test Pipeline
  // ══════════════════════════════════════════════════════════════════════════

  private readonly compositeBase = `${environment.apiUrl}/api/v1/ai/composite-tools`;

  listCompositeTools(category?: string, search?: string): Observable<CompositeToolListResponse> {
    const params: any = {};
    if (category) params.category = category;
    if (search) params.search = search;
    return this.http.get<CompositeToolListResponse>(this.compositeBase, { params });
  }

  getCompositeToolById(id: string): Observable<CompositeToolDto> {
    return this.http.get<CompositeToolDto>(`${this.compositeBase}/${id}`);
  }

  createCompositeTool(request: CompositeToolRequest): Observable<CompositeToolDto> {
    return this.http.post<CompositeToolDto>(this.compositeBase, request);
  }

  updateCompositeTool(id: string, request: CompositeToolRequest): Observable<CompositeToolDto> {
    return this.http.put<CompositeToolDto>(`${this.compositeBase}/${id}`, request);
  }

  deleteCompositeTool(id: string): Observable<void> {
    return this.http.delete<void>(`${this.compositeBase}/${id}`);
  }

  toggleCompositeToolEnabled(id: string, enabled: boolean): Observable<CompositeToolDto> {
    return this.http.patch<CompositeToolDto>(`${this.compositeBase}/${id}/enabled`, { enabled });
  }

  /** Test-run a canvas graph (need not be saved) with user-provided context + inputs. */
  testToolPipeline(request: TestRunRequest): Observable<TestRunResponse> {
    return this.http.post<TestRunResponse>(`${this.compositeBase}/test-run`, request);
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
  orchestratorLlmModelId: string | null;
  orchestratorLlmModelName: string | null;
  rerankEnabled: boolean;
  rerankModelId: string | null;
  rerankModelName: string | null;
  chunkingStrategyId: string | null;
  chunkingStrategyName: string | null;
  topK: number;
  similarityFloor: number;
  systemPrompt: string | null;
  active: boolean;
  // Vector lifecycle fields
  vectorTable: string | null;
  embeddingDimension: number | null;
  buildStatus: string | null;        // PENDING | READY | BUILDING | FAILED
  lastBuildAt: string | null;
  buildMessage: string | null;
  migrationTopic: string | null;     // WebSocket topic for migration progress
  // Audit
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
  orchestratorLlmModelId: string | null;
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

// ══════════════════════════════════════════════════════════════════════════
// Tool Definition Types (Phase 3 - Tool Registry)
// ══════════════════════════════════════════════════════════════════════════

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export interface PathVariable {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
}

export interface RequestParameter {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  example?: string;
  description?: string;
}

export interface SchemaField {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description?: string;
  example?: string;
  nestedFields?: SchemaField[];
}

export interface RequestBodySchema {
  contentType: string;
  fields: SchemaField[];
}

export interface ResponseSchema {
  fields: SchemaField[];
}

export interface HttpStatusMapping {
  successCodes: number[];
  statusField?: string;
  messageField?: string;
  dataField?: string;
}

export interface ToolDefinitionDto {
  id: string;
  toolId: string;
  name: string;
  description: string;
  category?: string;
  tags?: string;
  httpMethod: HttpMethod;
  endpoint: string;
  pathVariables?: PathVariable[];
  requestParameters?: RequestParameter[];
  requestBody?: RequestBodySchema;
  responseSchema?: ResponseSchema;
  httpStatusMapping?: HttpStatusMapping;
  docId?: string;
  enabled: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ToolDefinitionSummary {
  id: string;
  toolId: string;
  name: string;
  description: string;
  category?: string;
  httpMethod: HttpMethod;
  endpoint: string;
  enabled: boolean;
  updatedAt?: string;
}

export interface ToolDefinitionListResponse {
  tools: ToolDefinitionSummary[];
  totalCount: number;
  categories: string[];
}

export interface ToolDefinitionRequest {
  toolId: string;
  name: string;
  description: string;
  category?: string;
  tags?: string;
  httpMethod: HttpMethod;
  endpoint: string;
  pathVariables?: PathVariable[];
  requestParameters?: RequestParameter[];
  requestBody?: RequestBodySchema;
  responseSchema?: ResponseSchema;
  httpStatusMapping?: HttpStatusMapping;
  docId?: string;
  enabled?: boolean;
}

export interface ToolInfo {
  id: string;
  toolId: string;
  name: string;
  description: string;
  category?: string;
  httpMethod: HttpMethod;
  endpoint: string;
  pathVariables?: PathVariable[];
  requestParameters?: RequestParameter[];
  requestBody?: RequestBodySchema;
  responseSchema?: ResponseSchema;
}


// ══════════════════════════════════════════════════════════════════════════
// Composite Tool Types (Phase 3/4 - canvas graph) + Test Pipeline
// ══════════════════════════════════════════════════════════════════════════

export type CanvasNodeType = "start" | "llm" | "http" | "end";
export type CanvasEdgeType = "success" | "failure";
export type HttpNodeMode = "inline" | "reference";

export interface CanvasPosition {
  x: number;
  y: number;
}

/**
 * A captured sample response for a single HTTP node.
 * Stored at authoring time (via Run & Capture on the curl tab) so the Brain
 * LLM can read the real response shape when constructing a DashboardSpec,
 * without needing a live dry-run during spec construction.
 */
export interface NodeSampleResponse {
  /** 'success' for 2xx responses, 'failure' for 4xx/5xx or network errors. */
  category: 'success' | 'failure';
  /** The actual HTTP status code returned (e.g. 200, 404, 500). */
  httpStatus: number;
  /** Human-readable label for this sample (e.g. "Normal response", "Not found"). */
  label: string;
  /** Raw JSON string of the response body — pretty-printed for readability. */
  body: string;
  /** ISO timestamp of when this sample was captured. */
  capturedAt: string;
  /** Whether the sample came from a live run or was pasted manually. */
  capturedBy: 'run' | 'manual';
}

/** Inline HTTP definition carried by an HTTP node (same shape as an atomic tool). */
export interface InlineHttpConfig {
  httpMethod: HttpMethod;
  endpoint: string;
  pathVariables?: PathVariable[];
  requestParameters?: RequestParameter[];
  requestBody?: RequestBodySchema;
  responseSchema?: ResponseSchema;
  httpStatusMapping?: HttpStatusMapping;
  /**
   * Captured sample responses for this node — populated via Run & Capture on
   * the curl tab. The Brain LLM uses the first success sample's body to infer
   * accurate dot-notation dataMapping paths when building a DashboardSpec.
   */
  sampleResponses?: NodeSampleResponse[];
}

export interface LlmNodeConfig {
  instruction?: string;
  modelId?: string;
  mode?: string; // "resolver" | "error_recovery"
}

export interface GraphNode {
  id: string;
  type: CanvasNodeType;
  label: string;
  position: CanvasPosition;
  // HTTP node
  httpMode?: HttpNodeMode;
  toolRef?: string;          // toolId (atomic) or compositeToolId (composite) of an existing tool
  refKind?: "atomic" | "composite"; // kind of referenced tool when httpMode === "reference"
  http?: InlineHttpConfig;   // inline HTTP definition
  // LLM node
  llmConfig?: LlmNodeConfig;
}

export interface GraphEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  type: CanvasEdgeType;
  /**
   * Edge-level parameter bindings (Phase 4): target-node param name → canonical source reference
   * such as "search_gl.output.gl_id" or "request.<field>". Optional; resolved by the execution
   * engine (Phase 6).
   */
  bindings?: Record<string, string>;
}

export interface CanvasGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface CompositeToolRequest {
  compositeToolId?: string;
  name: string;
  description?: string;
  category?: string;
  tags?: string;
  graph: CanvasGraph;
  enabled?: boolean;
}

export interface CompositeToolDto {
  id: string;
  compositeToolId: string;
  name: string;
  description?: string;
  category?: string;
  tags?: string;
  graph: CanvasGraph;
  enabled: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompositeToolSummary {
  id: string;
  compositeToolId: string;
  name: string;
  description?: string;
  category?: string;
  nodeCount: number;
  enabled: boolean;
  updatedAt?: string;
}

export interface CompositeToolListResponse {
  tools: CompositeToolSummary[];
  totalCount: number;
  categories: string[];
}

export interface TestRunRequest {
  graph: CanvasGraph;
  context?: string;
  inputs?: Record<string, any>;
  maxSteps?: number;
  /** When resuming a paused test run: the snapshot from the prior paused response (optionally with
   *  edited confirmedInputs). */
  resumeState?: TestResumeState;
}

export interface TestResumeState {
  pendingNodeId?: string;
  confirmedInputs?: Record<string, any>;
  accumulatedOutputs?: Record<string, any>;
  depth?: number;
}

export interface TestPendingConfirmation {
  pendingNodeId?: string;
  pendingNodeLabel?: string;
  proposedInputs?: Record<string, any>;
  inferredParams?: string[];
  missingParams?: string[];
  prompt?: string;
}

export interface TestStepResult {
  nodeId: string;
  nodeType: string; // llm | http
  label: string;
  status: string;   // SUCCESS | FAILED | SKIPPED | INFO
  httpMethod?: string;
  resolvedUrl?: string;
  requestPayload?: any;
  httpStatus?: number;
  mappedStatus?: number;
  responseBody?: any;
  message?: string;
}

export interface TestRunResponse {
  success: boolean;
  message: string;
  steps: TestStepResult[];
  paused?: boolean;
  pendingConfirmation?: TestPendingConfirmation;
  resumeState?: TestResumeState;
}
