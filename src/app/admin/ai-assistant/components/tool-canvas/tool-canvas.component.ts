import { Component, OnInit, Input, Output, EventEmitter } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import {
  AiAdminService,
  ToolInfo,
  HttpMethod,
  PathVariable,
  RequestParameter,
  SchemaField,
  RequestBodySchema,
  ResponseSchema,
  HttpStatusMapping,
  CanvasNodeType,
  CanvasEdgeType,
  HttpNodeMode,
  CanvasPosition,
  InlineHttpConfig,
  LlmNodeConfig,
  GraphNode,
  GraphEdge,
  CanvasGraph,
  CompositeToolRequest,
  CompositeToolDto,
  TestRunRequest,
  TestRunResponse,
  TestStepResult,
} from "../../services/ai-admin.service";

/**
 * n8n-style full-screen Tool Canvas (Phase 3, reworked).
 *
 * Creating a tool starts here: a centered "+" lets the user pick the first node
 * (LLM Resolver or HTTP). Each node then offers an "add next" picker (LLM / New HTTP /
 * existing HTTP node). The whole graph is saved under one name as a CompositeToolDefinition.
 * A Test panel runs the graph with user-provided inputs using the caller's auth context.
 */
interface ParsedCurl {
  method: HttpMethod;
  url: string;
  headers: { name: string; value: string }[];
  body: string;
}

@Component({
  selector: "app-tool-canvas",
  templateUrl: "./tool-canvas.component.html",
  styleUrls: ["./tool-canvas.component.scss"],
  standalone: false,
})
export class ToolCanvasComponent implements OnInit {
  /** When set, the canvas opens in edit mode for an existing composite tool. */
  @Input() editTool?: CompositeToolDto | null;

  @Output() close = new EventEmitter<void>();
  @Output() saved = new EventEmitter<CompositeToolDto>();

  // ── Graph state ───────────────────────────────────────────────────────────
  nodes: GraphNode[] = [];
  edges: GraphEdge[] = [];
  editingId: string | null = null;

  // ── Tool metadata (save form) ───────────────────────────────────────────────
  toolName = "";
  toolDescription = "";
  toolCategory = "";

  // ── Existing tools (for the "existing HTTP node" picker) ──────────────────────
  availableTools: ToolInfo[] = [];
  loadingTools = true;

  // ── UI panels ────────────────────────────────────────────────────────────────
  showNodePicker = false;              // "+" clicked → pick a node type to drop
  pickerMode: "first" | "add" = "add"; // (kept for copy differences only)

  selectedNodeId: string | null = null;    // node config drawer
  showSaveDialog = false;
  showTestPanel = false;
  saving = false;

  // ── HTTP node config drawer tabs (Preview | Curl) ────────────────────────────
  /** Active tab in the HTTP node config drawer. */
  httpTab: "preview" | "curl" = "preview";
  /** Raw curl command pasted by the user, waiting to be applied. */
  curlText = "";

  // ── Free-form canvas interaction state ───────────────────────────────────────
  /** Node currently being dragged (moved). */
  private draggingNodeId: string | null = null;
  private dragOffset = { x: 0, y: 0 };
  /** Pending connection being drawn from a port. */
  connectingFromId: string | null = null;
  connectingType: CanvasEdgeType | null = null;
  /** Live cursor position (canvas coords) for the in-progress connection line. */
  cursor: CanvasPosition = { x: 0, y: 0 };
  /** Node geometry (must match SCSS). */
  readonly NODE_W = 240;
  readonly NODE_H = 78;

  // ── Test pipeline state ───────────────────────────────────────────────────────
  testContext = "";
  testInputRows: { key: string; value: string }[] = [];
  testRunning = false;
  testResult: TestRunResponse | null = null;

  // ── Static option lists ─────────────────────────────────────────────────────
  httpMethods: HttpMethod[] = ["GET", "POST", "PUT", "PATCH", "DELETE"];
  fieldTypes = ["string", "integer", "number", "boolean", "uuid", "datetime", "array", "object"];

  constructor(private api: AiAdminService, private toastr: ToastrService) {}

  ngOnInit(): void {
    this.loadTools();

    if (this.editTool) {
      this.editingId = this.editTool.id;
      this.toolName = this.editTool.name;
      this.toolDescription = this.editTool.description || "";
      this.toolCategory = this.editTool.category || "";
      const g = this.editTool.graph || { nodes: [], edges: [] };
      this.nodes = [...(g.nodes || [])];
      this.edges = [...(g.edges || [])];
      this.ensureStartNode();
    } else {
      this.ensureStartNode();
    }
  }

  private loadTools(): void {
    this.loadingTools = true;
    this.api.getEnabledTools().subscribe({
      next: (tools) => {
        this.availableTools = tools;
        this.loadingTools = false;
      },
      error: () => {
        this.loadingTools = false;
      },
    });
  }

  private ensureStartNode(): void {
    if (!this.nodes.some((n) => n.type === "start")) {
      this.nodes.unshift({
        id: "start",
        type: "start",
        label: "Start",
        position: { x: 80, y: 120 },
      });
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Node graph helpers
  // ══════════════════════════════════════════════════════════════════════════

  get startNode(): GraphNode | undefined {
    return this.nodes.find((n) => n.type === "start");
  }

  get operationalNodes(): GraphNode[] {
    return this.nodes.filter((n) => n.type !== "start");
  }

  /** True when the graph has no operational nodes yet (only Start). */
  get isEmpty(): boolean {
    return this.operationalNodes.length === 0;
  }

  successTarget(node: GraphNode): GraphNode | null {
    const edge = this.edges.find((e) => e.sourceNodeId === node.id && e.type === "success");
    return edge ? this.nodes.find((n) => n.id === edge.targetNodeId) || null : null;
  }

  failureTarget(node: GraphNode): GraphNode | null {
    const edge = this.edges.find((e) => e.sourceNodeId === node.id && e.type === "failure");
    return edge ? this.nodes.find((n) => n.id === edge.targetNodeId) || null : null;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Add nodes (free placement — no auto-linking)
  // ══════════════════════════════════════════════════════════════════════════

  /** Open the picker to drop a new node onto the canvas. */
  openNodePicker(): void {
    this.pickerMode = this.isEmpty ? "first" : "add";
    this.showNodePicker = true;
  }

  /** Create a node and drop it on the canvas at a free spot. It is NOT linked automatically. */
  addNode(kind: "llm" | "http-new" | "http-existing", tool?: ToolInfo): void {
    const node = this.makeNode(kind, tool);
    node.position = this.nextDropPosition();
    this.nodes.push(node);
    this.showNodePicker = false;
    this.selectedNodeId = node.id; // open config immediately
  }

  /** Stagger dropped nodes so they don't stack exactly on top of each other. */
  private nextDropPosition(): CanvasPosition {
    const base = { x: 360, y: 120 };
    const count = this.operationalNodes.length;
    return { x: base.x + (count % 4) * 40, y: base.y + count * 50 };
  }

  private makeNode(kind: "llm" | "http-new" | "http-existing", tool?: ToolInfo): GraphNode {
    const id = `${kind === "llm" ? "llm" : "http"}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    if (kind === "llm") {
      return {
        id,
        type: "llm",
        label: "LLM Resolver",
        position: { x: 0, y: 0 },
        llmConfig: { instruction: "", mode: "resolver" },
      };
    }
    if (kind === "http-existing" && tool) {
      return {
        id,
        type: "http",
        label: tool.name,
        position: { x: 0, y: 0 },
        httpMode: "reference",
        toolRef: tool.toolId,
        http: {
          httpMethod: tool.httpMethod,
          endpoint: tool.endpoint,
          pathVariables: tool.pathVariables || [],
          requestParameters: tool.requestParameters || [],
          requestBody: tool.requestBody || { contentType: "application/json", fields: [] },
          responseSchema: tool.responseSchema || { fields: [] },
          httpStatusMapping: { successCodes: [200, 201], statusField: "", messageField: "message", dataField: "data" },
        },
      };
    }
    // new inline HTTP node
    return {
      id,
      type: "http",
      label: "HTTP Request",
      position: { x: 0, y: 0 },
      httpMode: "inline",
      http: {
        httpMethod: "GET",
        endpoint: "",
        pathVariables: [],
        requestParameters: [],
        requestBody: { contentType: "application/json", fields: [] },
        responseSchema: { fields: [] },
        httpStatusMapping: { successCodes: [200, 201], statusField: "", messageField: "message", dataField: "data" },
      },
    };
  }

  deleteNode(nodeId: string): void {
    if (nodeId === "start") return;
    this.nodes = this.nodes.filter((n) => n.id !== nodeId);
    this.edges = this.edges.filter(
      (e) => e.sourceNodeId !== nodeId && e.targetNodeId !== nodeId
    );
    if (this.selectedNodeId === nodeId) this.selectedNodeId = null;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Drag to move nodes
  // ══════════════════════════════════════════════════════════════════════════

  startNodeDrag(node: GraphNode, event: MouseEvent, surface: HTMLElement): void {
    // Don't start a move when a connection is being drawn.
    if (this.connectingFromId) return;
    event.stopPropagation();
    this.draggingNodeId = node.id;
    const p = this.toSurfaceCoords(event, surface);
    this.dragOffset = { x: p.x - node.position.x, y: p.y - node.position.y };
  }

  private toSurfaceCoords(event: MouseEvent, surface: HTMLElement): CanvasPosition {
    const rect = surface.getBoundingClientRect();
    return {
      x: event.clientX - rect.left + surface.scrollLeft,
      y: event.clientY - rect.top + surface.scrollTop,
    };
  }

  onSurfaceMouseMove(event: MouseEvent, surface: HTMLElement): void {
    if (this.draggingNodeId) {
      const node = this.nodes.find((n) => n.id === this.draggingNodeId);
      if (node) {
        const p = this.toSurfaceCoords(event, surface);
        node.position = {
          x: Math.max(0, p.x - this.dragOffset.x),
          y: Math.max(0, p.y - this.dragOffset.y),
        };
      }
      return;
    }
    if (this.connectingFromId) {
      this.cursor = this.toSurfaceCoords(event, surface);
    }
  }

  onSurfaceMouseUp(): void {
    // End a drag; if a connection was in progress and released on empty space, cancel it.
    this.draggingNodeId = null;
    if (this.connectingFromId) {
      this.cancelConnection();
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Draw connections (explicit linking)
  // ══════════════════════════════════════════════════════════════════════════

  startConnection(node: GraphNode, type: CanvasEdgeType, event: MouseEvent): void {
    event.stopPropagation();
    this.connectingFromId = node.id;
    this.connectingType = type;
    this.cursor = this.portPos(node, type);
  }

  /** Complete a pending connection onto a target node's input. */
  completeConnection(target: GraphNode, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.connectingFromId || !this.connectingType) return;
    if (this.connectingFromId === target.id) {
      this.cancelConnection();
      return;
    }
    if (target.type === "start") {
      this.cancelConnection();
      return;
    }
    this.linkNodes(this.connectingFromId, target.id, this.connectingType);
    this.cancelConnection();
  }

  cancelConnection(): void {
    this.connectingFromId = null;
    this.connectingType = null;
  }

  private linkNodes(sourceId: string, targetId: string, type: CanvasEdgeType): void {
    // At most one edge of each type per source (success can point one way, failure another).
    this.edges = this.edges.filter(
      (e) => !(e.sourceNodeId === sourceId && e.type === type)
    );
    this.edges.push({
      id: `edge-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceNodeId: sourceId,
      targetNodeId: targetId,
      type,
    });
  }

  deleteEdge(edge: GraphEdge, event: MouseEvent): void {
    event.stopPropagation();
    this.edges = this.edges.filter((e) => e.id !== edge.id);
    if (this.bindingEdgeId === edge.id) this.bindingEdgeId = null;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Edge parameter bindings (Phase 4) — HTTP node → HTTP node only
  // ══════════════════════════════════════════════════════════════════════════

  /** Id of the edge currently open in the binding editor, or null. */
  bindingEdgeId: string | null = null;

  get bindingEdge(): GraphEdge | null {
    return this.edges.find((e) => e.id === this.bindingEdgeId) || null;
  }

  /** A binding editor is only meaningful for a direct HTTP → HTTP link. */
  canBindEdge(edge: GraphEdge): boolean {
    const s = this.nodes.find((n) => n.id === edge.sourceNodeId);
    const t = this.nodes.find((n) => n.id === edge.targetNodeId);
    return !!s && !!t && s.type === "http" && t.type === "http";
  }

  /** Open the binding editor for an edge (from the edge click on the canvas). */
  openEdgeBindings(edge: GraphEdge, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.canBindEdge(edge)) return;
    // ensure a bindings object exists to bind ngModel against
    if (!edge.bindings) edge.bindings = {};
    this.selectedNodeId = null; // don't show both drawers at once
    this.bindingEdgeId = edge.id;
  }

  closeEdgeBindings(): void {
    this.bindingEdgeId = null;
  }

  /** The stable reference token for a source node: its atomic toolRef if any, else its node id. */
  private sourceRefId(node: GraphNode): string {
    return node.toolRef && node.toolRef.trim() ? node.toolRef.trim() : node.id;
  }

  get bindingSourceNode(): GraphNode | null {
    const e = this.bindingEdge;
    return e ? this.nodes.find((n) => n.id === e.sourceNodeId) || null : null;
  }

  get bindingTargetNode(): GraphNode | null {
    const e = this.bindingEdge;
    return e ? this.nodes.find((n) => n.id === e.targetNodeId) || null : null;
  }

  /** Target-node input parameters that can receive a binding: path vars + query params + body fields. */
  get bindingTargetInputs(): { name: string; kind: string }[] {
    const t = this.bindingTargetNode;
    if (!t || !t.http) return [];
    const inputs: { name: string; kind: string }[] = [];
    (t.http.pathVariables || []).forEach((p) => { if (p.name) inputs.push({ name: p.name, kind: "path" }); });
    (t.http.requestParameters || []).forEach((p) => { if (p.name) inputs.push({ name: p.name, kind: "query" }); });
    (t.http.requestBody?.fields || []).forEach((f) => { if (f.name) inputs.push({ name: f.name, kind: "body" }); });
    return inputs;
  }

  /** Canonical source options: each field of the source node's responseSchema as <ref>.output.<field>. */
  get bindingSourceOptions(): { value: string; label: string }[] {
    const s = this.bindingSourceNode;
    if (!s || !s.http) return [];
    const ref = this.sourceRefId(s);
    return (s.http.responseSchema?.fields || [])
      .filter((f) => !!f.name)
      .map((f) => ({ value: `${ref}.output.${f.name}`, label: `${f.name}` }));
  }

  /** Get the current binding value for a target input name. */
  bindingValue(paramName: string): string {
    return this.bindingEdge?.bindings?.[paramName] ?? "";
  }

  /** Set/clear a binding for a target input from the canonical-source dropdown. */
  setBinding(paramName: string, value: string): void {
    const e = this.bindingEdge;
    if (!e) return;
    if (!e.bindings) e.bindings = {};
    if (!value) {
      delete e.bindings[paramName];
    } else {
      e.bindings[paramName] = value;
    }
  }

  /** Bind a target input to a field of the original request/inputs (request.<field>). */
  setRequestBinding(paramName: string, requestField: string): void {
    const trimmed = (requestField || "").trim();
    this.setBinding(paramName, trimmed ? `request.${trimmed}` : "");
  }

  /** True when the current binding for a param is a request.* reference (vs a source.output.* one). */
  isRequestBinding(paramName: string): boolean {
    return this.bindingValue(paramName).startsWith("request.");
  }

  /** The request.<field> tail, for editing in the request-binding input. */
  requestBindingField(paramName: string): string {
    const v = this.bindingValue(paramName);
    return v.startsWith("request.") ? v.substring("request.".length) : "";
  }

  /** How many bindings an edge has (for the small badge on the canvas edge affordance). */
  bindingCount(edge: GraphEdge): number {
    return edge.bindings ? Object.keys(edge.bindings).length : 0;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Geometry for ports & edges (canvas coordinates)
  // ══════════════════════════════════════════════════════════════════════════

  /** Output port position for a node (success = lower-right, failure = further down-right). */
  portPos(node: GraphNode, type: CanvasEdgeType): CanvasPosition {
    const x = node.position.x + this.NODE_W;
    const y = node.position.y + (type === "success" ? this.NODE_H * 0.35 : this.NODE_H * 0.7);
    return { x, y };
  }

  /** Input port position (left-middle of a node). */
  inputPos(node: GraphNode): CanvasPosition {
    return { x: node.position.x, y: node.position.y + this.NODE_H / 2 };
  }

  edgePath(edge: GraphEdge): string {
    const source = this.nodes.find((n) => n.id === edge.sourceNodeId);
    const target = this.nodes.find((n) => n.id === edge.targetNodeId);
    if (!source || !target) return "";
    const s = this.portPos(source, edge.type);
    const t = this.inputPos(target);
    return this.bezier(s, t);
  }

  get pendingPath(): string {
    if (!this.connectingFromId || !this.connectingType) return "";
    const source = this.nodes.find((n) => n.id === this.connectingFromId);
    if (!source) return "";
    return this.bezier(this.portPos(source, this.connectingType), this.cursor);
  }

  private bezier(a: CanvasPosition, b: CanvasPosition): string {
    const dx = Math.max(40, Math.abs(b.x - a.x) / 2);
    return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Node config drawer
  // ══════════════════════════════════════════════════════════════════════════

  get selectedNode(): GraphNode | null {
    return this.nodes.find((n) => n.id === this.selectedNodeId) || null;
  }

  closeConfig(): void {
    this.selectedNodeId = null;
    this.bindingEdgeId = null;
    this.httpTab = "preview";
    this.curlText = "";
  }

  /** Select a node for the config drawer, closing the edge-binding editor to avoid drawer overlap. */
  selectNode(node: GraphNode): void {
    this.bindingEdgeId = null;
    this.selectedNodeId = node.id;
    this.httpTab = "preview";
    this.curlText = "";
  }

  // HTTP schema builders (operate on the selected node's inline http config)
  private httpCfg(): InlineHttpConfig | null {
    const n = this.selectedNode;
    if (!n || n.type !== "http" || !n.http) return null;
    return n.http;
  }

  onEndpointChange(): void {
    // keep label in sync for inline nodes if user hasn't customized
    const n = this.selectedNode;
    if (n && n.httpMode === "inline" && n.http && n.http.endpoint) {
      if (!n.label || n.label === "HTTP Request") {
        n.label = `${n.http.httpMethod} ${n.http.endpoint}`;
      }
    }
  }

  addPathVariable(): void {
    const c = this.httpCfg();
    if (!c) return;
    (c.pathVariables ||= []).push({ name: "", type: "string", required: true, defaultValue: "", description: "" });
  }
  removePathVariable(i: number): void {
    this.httpCfg()?.pathVariables?.splice(i, 1);
  }

  addRequestParameter(): void {
    const c = this.httpCfg();
    if (!c) return;
    (c.requestParameters ||= []).push({ name: "", type: "string", required: false, defaultValue: "", example: "", description: "" });
  }
  removeRequestParameter(i: number): void {
    this.httpCfg()?.requestParameters?.splice(i, 1);
  }

  addBodyField(): void {
    const c = this.httpCfg();
    if (!c) return;
    if (!c.requestBody) c.requestBody = { contentType: "application/json", fields: [] };
    (c.requestBody.fields ||= []).push({ name: "", type: "string", required: false, defaultValue: "", description: "", example: "" });
  }
  removeBodyField(i: number): void {
    this.httpCfg()?.requestBody?.fields?.splice(i, 1);
  }

  addResponseField(): void {
    const c = this.httpCfg();
    if (!c) return;
    if (!c.responseSchema) c.responseSchema = { fields: [] };
    (c.responseSchema.fields ||= []).push({ name: "", type: "string", required: false, description: "", example: "" });
  }
  removeResponseField(i: number): void {
    this.httpCfg()?.responseSchema?.fields?.splice(i, 1);
  }

  addSuccessCode(): void {
    const c = this.httpCfg();
    if (!c) return;
    if (!c.httpStatusMapping) c.httpStatusMapping = { successCodes: [], statusField: "", messageField: "message", dataField: "data" };
    (c.httpStatusMapping.successCodes ||= []).push(200);
  }
  removeSuccessCode(i: number): void {
    this.httpCfg()?.httpStatusMapping?.successCodes?.splice(i, 1);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Curl import — parse a pasted curl command and prefill the inline HTTP config
  // ══════════════════════════════════════════════════════════════════════════

  /** True when there's something to apply and the selected node accepts inline edits. */
  get canApplyCurl(): boolean {
    const n = this.selectedNode;
    return !!this.curlText.trim() && !!n && n.type === "http" && n.httpMode === "inline";
  }

  /**
   * Parse the pasted curl command and prefill the selected inline HTTP node.
   * Extracts: method, endpoint (path only), query parameters, headers → body
   * content-type, JSON body fields (with inferred types + defaults), and path
   * variables from `{placeholder}` / `:param` segments.
   */
  applyCurl(): void {
    const cfg = this.httpCfg();
    const node = this.selectedNode;
    if (!cfg || !node) return;

    let parsed: ParsedCurl;
    try {
      parsed = this.parseCurl(this.curlText);
    } catch (e) {
      this.toastr.error("Could not parse the curl command. Check the syntax.", "Invalid curl");
      return;
    }

    if (!parsed.url) {
      this.toastr.warning("No URL found in the curl command.", "Nothing to import");
      return;
    }

    // Method
    cfg.httpMethod = parsed.method;

    // URL → endpoint path + query params
    const { path, query } = this.splitUrl(parsed.url);
    cfg.endpoint = path;

    // Query parameters
    cfg.requestParameters = query.map((q) => ({
      name: q.name,
      type: this.inferType(q.value),
      required: false,
      defaultValue: q.value,
      example: q.value,
      description: "",
    }));

    // Path variables from {name} or :name segments in the path
    const pathVarNames = this.extractPathVariables(path);
    cfg.pathVariables = pathVarNames.map((name) => ({
      name,
      type: "string",
      required: true,
      defaultValue: "",
      description: "",
    }));

    // Content type from headers (default application/json)
    const contentType =
      this.findHeader(parsed.headers, "content-type") || "application/json";

    // Body → fields
    const fields: SchemaField[] = [];
    if (parsed.body) {
      const jsonBody = this.tryParseJson(parsed.body);
      if (jsonBody && typeof jsonBody === "object" && !Array.isArray(jsonBody)) {
        for (const key of Object.keys(jsonBody)) {
          const val = (jsonBody as Record<string, any>)[key];
          fields.push({
            name: key,
            type: this.inferTypeFromValue(val),
            required: false,
            defaultValue: this.stringifyDefault(val),
            description: "",
            example: this.stringifyDefault(val),
          });
        }
      } else if (contentType.includes("application/x-www-form-urlencoded")) {
        this.parseFormUrlEncoded(parsed.body).forEach((kv) => {
          fields.push({
            name: kv.name,
            type: this.inferType(kv.value),
            required: false,
            defaultValue: kv.value,
            description: "",
            example: kv.value,
          });
        });
      }
    }

    cfg.requestBody = {
      contentType: contentType.split(";")[0].trim() || "application/json",
      fields,
    };

    // Keep the node label meaningful.
    if (!node.label || node.label === "HTTP Request") {
      node.label = `${cfg.httpMethod} ${cfg.endpoint}`;
    }

    this.toastr.success("Curl imported. Review and adjust below.", "Prefilled");
    this.httpTab = "preview";
  }

  /** Tokenize + interpret a curl command string. */
  private parseCurl(raw: string): ParsedCurl {
    // Windows "Copy as cURL (cmd)" uses the caret (^) as an escape/continuation
    // character and wraps args as ^"..."^ with ^\^" for inner quotes. Normalize
    // that to a plain bash-style command before tokenizing.
    const deCaret = this.stripCmdCarets(raw);

    // Normalize line continuations (\ + newline) and stray newlines.
    const cleaned = deCaret
      .replace(/\\\r?\n/g, " ")
      .replace(/\r?\n/g, " ")
      .trim();

    const tokens = this.tokenize(cleaned);

    const result: ParsedCurl = {
      method: "GET",
      url: "",
      headers: [],
      body: "",
    };
    let explicitMethod = false;

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t === "curl") continue;

      if (t === "-X" || t === "--request") {
        const m = (tokens[++i] || "").trim().toUpperCase();
        if (this.httpMethods.includes(m as HttpMethod)) {
          result.method = m as HttpMethod;
          explicitMethod = true;
        }
      } else if (t === "-H" || t === "--header") {
        const h = tokens[++i] || "";
        const idx = h.indexOf(":");
        if (idx > -1) {
          result.headers.push({ name: h.slice(0, idx).trim(), value: h.slice(idx + 1).trim() });
        }
      } else if (t === "-d" || t === "--data" || t === "--data-raw" || t === "--data-binary" || t === "--data-ascii") {
        result.body += (result.body ? "&" : "") + (tokens[++i] || "");
        if (!explicitMethod) result.method = "POST";
      } else if (t === "--data-urlencode") {
        result.body += (result.body ? "&" : "") + (tokens[++i] || "");
        if (!explicitMethod) result.method = "POST";
      } else if (t === "--url") {
        result.url = tokens[++i] || "";
      } else if (t === "-G" || t === "--get") {
        result.method = "GET";
        explicitMethod = true;
      } else if (t.startsWith("-")) {
        // Skip flags we don't handle; consume a value for known value-taking flags.
        if (["-u", "--user", "-A", "--user-agent", "-e", "--referer", "-b", "--cookie", "--connect-timeout", "-m", "--max-time"].includes(t)) {
          i++;
        }
        // boolean flags (-k, --insecure, -L, --location, -s, --silent, -v, ...) take no value.
      } else if (!result.url) {
        // First bare token that isn't a flag value is the URL.
        result.url = t;
      }
    }

    return result;
  }

  /**
   * Remove Windows CMD caret-escaping from a pasted curl command.
   *
   * The "Copy as cURL (cmd)" format escapes special characters with a leading
   * caret (^), e.g. ^" for a quote, ^% for a percent sign, ^{ / ^} for braces,
   * and ^\^" for an escaped inner quote. A caret at end-of-line is a line
   * continuation. In CMD the caret simply escapes the following character, so
   * dropping each caret (and keeping the char after it) yields the equivalent
   * bash-style command. We only apply this when the input actually looks like
   * CMD output, so normal bash curl commands are left untouched.
   */
  private stripCmdCarets(raw: string): string {
    if (!/\^["%{}\\]/.test(raw)) {
      return raw; // not CMD-style — leave as-is
    }
    let out = "";
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (ch === "^") {
        const next = raw[i + 1];
        if (next === undefined || next === "\r" || next === "\n") {
          // caret line-continuation: drop the caret, keep the newline
          continue;
        }
        // escaped character: drop the caret, keep the next char verbatim
        out += next;
        i++;
      } else {
        out += ch;
      }
    }
    return out;
  }

  /**
   * Split a command line into tokens, honoring single/double quotes so that
   * quoted headers and JSON bodies survive intact.
   */
  private tokenize(input: string): string[] {
    const tokens: string[] = [];
    let current = "";
    let quote: '"' | "'" | null = null;
    let hasContent = false;

    for (let i = 0; i < input.length; i++) {
      const ch = input[i];
      if (quote) {
        if (ch === quote) {
          quote = null;
        } else if (ch === "\\" && quote === '"' && i + 1 < input.length) {
          // preserve escaped char inside double quotes
          current += input[++i];
        } else {
          current += ch;
        }
      } else if (ch === '"' || ch === "'") {
        quote = ch;
        hasContent = true;
      } else if (ch === " " || ch === "\t") {
        if (hasContent) {
          tokens.push(current);
          current = "";
          hasContent = false;
        }
      } else {
        current += ch;
        hasContent = true;
      }
    }
    if (hasContent) tokens.push(current);
    return tokens;
  }

  /** Split a URL into path (with placeholders preserved) and query params. */
  private splitUrl(url: string): { path: string; query: { name: string; value: string }[] } {
    let working = url.trim();
    const query: { name: string; value: string }[] = [];

    const qIdx = working.indexOf("?");
    let queryString = "";
    if (qIdx > -1) {
      queryString = working.slice(qIdx + 1);
      working = working.slice(0, qIdx);
    }

    // Strip scheme + host, keep only the path.
    let path = working;
    const schemeMatch = working.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/]+(\/.*)?$/);
    if (schemeMatch) {
      path = schemeMatch[1] || "/";
    }

    if (queryString) {
      queryString.split("&").forEach((pair) => {
        if (!pair) return;
        const eq = pair.indexOf("=");
        const name = eq > -1 ? pair.slice(0, eq) : pair;
        const value = eq > -1 ? pair.slice(eq + 1) : "";
        query.push({
          name: this.safeDecode(name),
          value: this.safeDecode(value),
        });
      });
    }

    return { path, query };
  }

  /** Extract `{name}` and `:name` style path variables from a path. */
  private extractPathVariables(path: string): string[] {
    const names = new Set<string>();
    const braceRe = /\{([a-zA-Z0-9_]+)\}/g;
    let m: RegExpExecArray | null;
    while ((m = braceRe.exec(path)) !== null) names.add(m[1]);
    const colonRe = /\/:([a-zA-Z0-9_]+)/g;
    while ((m = colonRe.exec(path)) !== null) names.add(m[1]);
    return Array.from(names);
  }

  private findHeader(headers: { name: string; value: string }[], name: string): string | null {
    const h = headers.find((x) => x.name.toLowerCase() === name.toLowerCase());
    return h ? h.value : null;
  }

  private parseFormUrlEncoded(body: string): { name: string; value: string }[] {
    return body
      .split("&")
      .filter((p) => p.length > 0)
      .map((pair) => {
        const eq = pair.indexOf("=");
        const name = eq > -1 ? pair.slice(0, eq) : pair;
        const value = eq > -1 ? pair.slice(eq + 1) : "";
        return { name: this.safeDecode(name), value: this.safeDecode(value) };
      });
  }

  private tryParseJson(text: string): any | null {
    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  private safeDecode(s: string): string {
    try {
      return decodeURIComponent(s.replace(/\+/g, " "));
    } catch {
      return s;
    }
  }

  /** Infer a schema type from a raw string value (query param / form value). */
  private inferType(value: string): string {
    if (value === "true" || value === "false") return "boolean";
    if (value !== "" && !isNaN(Number(value))) {
      return Number.isInteger(Number(value)) ? "integer" : "number";
    }
    return "string";
  }

  /** Infer a schema type from a parsed JSON value. */
  private inferTypeFromValue(value: any): string {
    if (typeof value === "boolean") return "boolean";
    if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
    if (Array.isArray(value)) return "array";
    if (value !== null && typeof value === "object") return "object";
    // string values: still detect numeric/boolean-looking strings
    if (typeof value === "string") return this.inferType(value);
    return "string";
  }

  /** Render a JSON value into the string form our defaultValue inputs expect. */
  private stringifyDefault(value: any): string {
    if (value == null) return "";
    if (typeof value === "string") return value;
    if (typeof value === "boolean" || typeof value === "number") return String(value);
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Save
  // ══════════════════════════════════════════════════════════════════════════

  openSaveDialog(): void {
    if (this.isEmpty) {
      this.toastr.warning("Add at least one node before saving.", "Nothing to save");
      return;
    }
    this.showSaveDialog = true;
  }

  buildGraph(): CanvasGraph {
    return { nodes: this.nodes, edges: this.edges };
  }

  save(): void {
    if (!this.toolName.trim()) {
      this.toastr.warning("Give the tool a name.", "Name required");
      return;
    }
    this.saving = true;
    const request: CompositeToolRequest = {
      name: this.toolName.trim(),
      description: this.toolDescription.trim(),
      graph: this.buildGraph(),
      enabled: true,
    };

    const obs = this.editingId
      ? this.api.updateCompositeTool(this.editingId, request)
      : this.api.createCompositeTool(request);

    obs.subscribe({
      next: (dto) => {
        this.toastr.success(this.editingId ? "Tool updated." : "Tool saved.", "Success");
        this.saving = false;
        this.showSaveDialog = false;
        this.editingId = dto.id;
        this.saved.emit(dto);
      },
      error: (err) => {
        this.saving = false;
        this.toastr.error(err?.error?.error || "Could not save the tool.", "Error");
      },
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Test Pipeline
  // ══════════════════════════════════════════════════════════════════════════

  openTestPanel(): void {
    if (this.isEmpty) {
      this.toastr.warning("Build a pipeline before testing.", "Nothing to test");
      return;
    }
    this.testResult = null;
    if (this.testInputRows.length === 0) {
      this.testInputRows.push({ key: "", value: "" });
    }
    this.showTestPanel = true;
  }

  addTestInputRow(): void {
    this.testInputRows.push({ key: "", value: "" });
  }
  removeTestInputRow(i: number): void {
    this.testInputRows.splice(i, 1);
  }

  runTest(): void {
    const inputs: Record<string, any> = {};
    this.testInputRows.forEach((r) => {
      if (r.key.trim()) inputs[r.key.trim()] = this.coerce(r.value);
    });

    const request: TestRunRequest = {
      graph: this.buildGraph(),
      context: this.testContext.trim() || undefined,
      inputs,
    };

    this.testRunning = true;
    this.testResult = null;
    this.api.testToolPipeline(request).subscribe({
      next: (res) => {
        this.testResult = res;
        this.testRunning = false;
      },
      error: (err) => {
        this.testRunning = false;
        this.toastr.error(err?.error?.error || "Test run failed.", "Error");
      },
    });
  }

  private coerce(value: string): any {
    if (value === "true") return true;
    if (value === "false") return false;
    if (value !== "" && !isNaN(Number(value))) return Number(value);
    return value;
  }

  stringify(v: any): string {
    if (v == null) return "";
    if (typeof v === "string") return v;
    try {
      return JSON.stringify(v, null, 2);
    } catch {
      return String(v);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Close
  // ══════════════════════════════════════════════════════════════════════════

  onClose(): void {
    this.close.emit();
  }

  // ── display helpers ────────────────────────────────────────────────────────
  methodBadgeClass(method?: HttpMethod | string): string {
    switch (method) {
      case "GET": return "bg-green-100 text-green-700";
      case "POST": return "bg-blue-100 text-blue-700";
      case "PUT": return "bg-yellow-100 text-yellow-700";
      case "PATCH": return "bg-purple-100 text-purple-700";
      case "DELETE": return "bg-red-100 text-red-700";
      default: return "bg-gray-100 text-gray-600";
    }
  }

  stepStatusClass(status: string): string {
    switch (status) {
      case "SUCCESS": return "bg-green-100 text-green-700";
      case "FAILED": return "bg-red-100 text-red-700";
      case "INFO": return "bg-blue-100 text-blue-700";
      default: return "bg-gray-100 text-gray-600";
    }
  }

  trackByNodeId(_i: number, n: GraphNode): string {
    return n.id;
  }
  trackByIndex(i: number): number {
    return i;
  }
}
