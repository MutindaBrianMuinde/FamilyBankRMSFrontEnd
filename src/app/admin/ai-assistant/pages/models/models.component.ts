import { Component, OnInit, OnDestroy } from "@angular/core";
import { Subject, Subscription } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { ToastrService } from "ngx-toastr";
import { AiAdminService, ModelSearchResult, RagProfileDto } from "../../services/ai-admin.service";

type ModelType = "LLM" | "EMBEDDING" | "RERANKER" | "OCR";

/** Provider enum matching backend ModelProvider */
type ModelProvider = "OLLAMA" | "GOOGLE" | "OPENAI" | "ANTHROPIC" | "BEDROCK" | "AZURE_OPENAI";

interface ProviderInfo {
  value: ModelProvider;
  label: string;
  icon: string;  // feather icon name
  color: string; // tailwind text color class
  bgColor: string; // tailwind bg color class for badge
  requiresApiKey: boolean;
  requiresBaseUrl: boolean;
  requiresAwsCredentials: boolean;
  supportsEmbedding: boolean;
  guide: string; // configuration guidance
}

@Component({
  selector: "app-ai-models",
  templateUrl: "./models.component.html",
  standalone: false,
})
export class ModelsComponent implements OnInit, OnDestroy {
  models: any[] = [];
  loading = true;

  /** Provider metadata for icons, colors, and configuration guidance */
  providerInfo: ProviderInfo[] = [
    {
      value: "OLLAMA",
      label: "Ollama",
      icon: "box",
      color: "text-gray-700",
      bgColor: "bg-gray-100",
      requiresApiKey: false,
      requiresBaseUrl: true,
      requiresAwsCredentials: false,
      supportsEmbedding: true,
      guide: "Local Ollama server. No API key required.\n• Base URL: http://localhost:11434 (default)\n• Model names: llama3.2, nomic-embed-text, etc.\n• Run `ollama pull <model>` to download models first.",
    },
    {
      value: "GOOGLE",
      label: "Google Gemini",
      icon: "zap",
      color: "text-blue-600",
      bgColor: "bg-blue-100",
      requiresApiKey: true,
      requiresBaseUrl: false,
      requiresAwsCredentials: false,
      supportsEmbedding: true,
      guide: "Google AI Studio / Vertex AI.\n• API Key: Get from https://aistudio.google.com/apikey\n• Model names: gemini-2.5-flash, gemini-pro, text-embedding-004\n• Supports both chat and embedding models.",
    },
    {
      value: "OPENAI",
      label: "OpenAI",
      icon: "cpu",
      color: "text-emerald-600",
      bgColor: "bg-emerald-100",
      requiresApiKey: true,
      requiresBaseUrl: false,
      requiresAwsCredentials: false,
      supportsEmbedding: true,
      guide: "OpenAI API or compatible servers.\n• API Key: Get from https://platform.openai.com/api-keys\n• Base URL: Leave empty for OpenAI, or set for compatible servers\n• Model names: gpt-4o, gpt-4o-mini, text-embedding-3-small",
    },
    {
      value: "ANTHROPIC",
      label: "Anthropic",
      icon: "message-circle",
      color: "text-orange-600",
      bgColor: "bg-orange-100",
      requiresApiKey: true,
      requiresBaseUrl: false,
      requiresAwsCredentials: false,
      supportsEmbedding: false,
      guide: "Anthropic Claude API (chat only).\n• API Key: Get from https://console.anthropic.com/settings/keys\n• Model names: claude-sonnet-4-20250514, claude-3-5-haiku-20241022\n• ⚠️ No embedding support — use another provider for embeddings.",
    },
    {
      value: "BEDROCK",
      label: "AWS Bedrock",
      icon: "cloud",
      color: "text-amber-600",
      bgColor: "bg-amber-100",
      requiresApiKey: false,
      requiresBaseUrl: false,
      requiresAwsCredentials: true,
      supportsEmbedding: true,
      guide: "AWS Bedrock unified API.\n• AWS Region: e.g., us-east-1, us-west-2\n• Access Key / Secret Key: IAM credentials with bedrock:InvokeModel\n• Model names: anthropic.claude-3-sonnet, amazon.titan-embed-text-v2:0",
    },
    {
      value: "AZURE_OPENAI",
      label: "Azure OpenAI",
      icon: "server",
      color: "text-sky-600",
      bgColor: "bg-sky-100",
      requiresApiKey: true,
      requiresBaseUrl: true,
      requiresAwsCredentials: false,
      supportsEmbedding: true,
      guide: "Azure-hosted OpenAI models.\n• Base URL: Your Azure endpoint (e.g., https://myresource.openai.azure.com)\n• API Key: Azure deployment key\n• Model name: Your deployment name (not the OpenAI model name)",
    },
  ];

  types: { value: ModelType; label: string; hint: string }[] = [
    { value: "LLM", label: "LLM (chat / generation)", hint: "Answers questions from retrieved context." },
    { value: "EMBEDDING", label: "Embedding", hint: "Turns text into vectors for retrieval." },
    { value: "RERANKER", label: "Re-ranker", hint: "Re-orders retrieved chunks by relevance." },
    { value: "OCR", label: "OCR (vision / document extraction)", hint: "Reads scanned PDFs and images for column mapping." },
  ];

  localOnly = false;
  hostedProviders: ModelProvider[] = ["GOOGLE", "OPENAI", "ANTHROPIC", "BEDROCK", "AZURE_OPENAI"];

  // ── Form panel with slide transition ──────────────────────────────────────
  showForm = false;
  editingId: string | null = null;
  form: any = this.blankForm();
  saving = false;

  test: { state: "idle" | "testing" | "ok"; msg?: string } = { state: "idle" };

  // ── Live model search (debounced) ──────────────────────────────────────────
  /** Inline status shown under the model-name input. */
  modelSearch: {
    state: "idle" | "searching" | "exists" | "missing" | "unknown";
    message?: string;
    fullMessage?: string | null; // full provider error for the warning-icon hover tooltip
    suggestions: string[];
  } = { state: "idle", suggestions: [] };

  /** Emits the typed model name; debounced + switchMapped to the search endpoint. */
  private modelQuery$ = new Subject<string>();
  private modelSearchSub?: Subscription;

  /** Dimension captured when an EMBEDDING model is opened for edit — used to detect changes. */
  private originalDimension: number | null = null;

  // Dimension-change confirmation modal
  showDimChangeConfirm = false;
  dimChangeFrom: number | null = null;
  dimChangeTo: number | null = null;

  // Migration progress modal (reused from the RAG profiles flow)
  showMigrationModal = false;
  migratingProfileId: string | null = null;
  migratingProfileName = "";

  constructor(private toastr: ToastrService, private api: AiAdminService) {}

  ngOnInit(): void {
    this.load();
    this.api.getRuntimeProfile().subscribe((p) => (this.localOnly = !!p?.dataResidencyLocalOnly));

    // Debounced live model search: 300ms after the user stops typing, cancel any in-flight
    // request (switchMap) and query the backend for the current provider/credentials.
    this.modelSearchSub = this.modelQuery$
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((query) => {
          this.modelSearch = { state: "searching", suggestions: [] };
          return this.api.searchModels({
            id: this.editingId,
            provider: this.form.provider,
            baseUrl: this.form.baseUrl,
            apiKey: this.form.apiKey,
            awsAccessKey: this.form.awsAccessKey,
            awsSecretKey: this.form.awsSecretKey,
            awsSessionToken: this.form.awsSessionToken,
            awsRegion: this.form.awsRegion,
            query,
          });
        })
      )
      .subscribe({
        next: (r: ModelSearchResult) => this.applyModelSearchResult(r),
        error: () => {
          // Never block the user on a search failure — just go neutral.
          this.modelSearch = { state: "unknown", message: "Couldn't verify this model.", fullMessage: null, suggestions: [] };
        },
      });
  }

  ngOnDestroy(): void {
    this.modelSearchSub?.unsubscribe();
  }

  load(): void {
    this.loading = true;
    this.api.listModels().subscribe({
      next: (list) => {
        this.models = list || [];
        this.loading = false;
      },
      error: () => {
        this.toastr.error("Could not load models.", "Error");
        this.loading = false;
      },
    });
  }

  blankForm(): any {
    return {
      modelType: "LLM",
      provider: "OLLAMA",
      name: "",
      baseUrl: "",
      apiKey: "",
      // AWS fields
      awsAccessKey: "",
      awsSecretKey: "",
      awsSessionToken: "",
      awsRegion: "",
      // Model params
      dimension: 1536,
      batchSize: 100,
      useBatchApi: false,  // Gemini Batch API for embeddings
      temperature: 0.2,
      maxOutputTokens: 2048,
      contextWindow: 32000,
      supportsTools: true,
      supportsJsonSchema: true,
      supportsStreaming: true,
      topN: 5,
    };
  }

  // ── Provider helpers ───────────────────────────────────────────────────────

  getProviderInfo(provider: string): ProviderInfo | undefined {
    return this.providerInfo.find((p) => p.value === provider);
  }

  get selectedProviderInfo(): ProviderInfo | undefined {
    return this.getProviderInfo(this.form.provider);
  }

  typeLabel(t: string): string {
    return this.types.find((x) => x.value === t)?.label ?? t;
  }

  isBlocked(provider: string): boolean {
    return this.localOnly && this.hostedProviders.includes(provider as ModelProvider);
  }

  showApiKeyField(): boolean {
    const info = this.selectedProviderInfo;
    return info?.requiresApiKey ?? false;
  }

  showBaseUrlField(): boolean {
    const info = this.selectedProviderInfo;
    // Show for providers that require it OR for OpenAI (optional for compatible servers)
    return info?.requiresBaseUrl || this.form.provider === "OPENAI";
  }

  showAwsFields(): boolean {
    const info = this.selectedProviderInfo;
    return info?.requiresAwsCredentials ?? false;
  }

  isEmbeddingBlocked(): boolean {
    if (this.form.modelType !== "EMBEDDING") return false;
    const info = this.selectedProviderInfo;
    return info ? !info.supportsEmbedding : false;
  }

  /**
   * Checks if the Batch API toggle should be shown.
   * Only applicable for GOOGLE provider with EMBEDDING type.
   */
  showBatchApiToggle(): boolean {
    return this.form.modelType === "EMBEDDING" && this.form.provider === "GOOGLE";
  }

  // ── Form actions ───────────────────────────────────────────────────────────
  addModel(): void {
    this.editingId = null;
    this.form = this.blankForm();
    this.test = { state: "idle" };
    this.resetModelSearch();
    this.showForm = true;
  }

  editModel(m: any): void {
    this.editingId = m.id;
    this.form = { ...this.blankForm(), ...m };
    this.test = { state: "idle" };
    this.resetModelSearch();
    // Remember the persisted dimension so we can warn + migrate if it changes (embedding only).
    this.originalDimension = m.modelType === "EMBEDDING" && m.dimension != null ? Number(m.dimension) : null;
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
    this.resetModelSearch();
  }

  /**
   * When the provider or API key changes, any prior search result is stale. Reset, and if the
   * model-name field already has a value and we can now search, re-run it.
   */
  onProviderOrKeyChanged(): void {
    this.resetModelSearch();
    if (this.form.name?.trim()) {
      this.onModelNameChange(this.form.name);
    }
  }

  save(): void {
    if (!this.form.name?.trim()) {
      this.toastr.warning("Model name is required.", "Missing name");
      return;
    }

    // Validation based on provider
    const info = this.selectedProviderInfo;
    if (info?.requiresApiKey && !this.form.apiKey?.trim()) {
      this.toastr.warning(`${info.label} requires an API key.`, "Missing API key");
      return;
    }
    if (info?.requiresAwsCredentials && (!this.form.awsAccessKey?.trim() || !this.form.awsSecretKey?.trim() || !this.form.awsRegion?.trim())) {
      this.toastr.warning("AWS credentials (Access Key, Secret Key, Region) are required.", "Missing AWS credentials");
      return;
    }

    // Check embedding support
    if (this.isEmbeddingBlocked()) {
      this.toastr.error(`${info?.label ?? this.form.provider} does not support embedding models. Choose a different provider.`, "Provider limitation");
      return;
    }

    // If an existing EMBEDDING model's dimension changed, this invalidates every stored vector:
    // warn the admin and, on confirm, persist then trigger the re-embed migration flow.
    if (
      this.editingId &&
      this.form.modelType === "EMBEDDING" &&
      this.originalDimension != null &&
      Number(this.form.dimension) !== this.originalDimension
    ) {
      this.dimChangeFrom = this.originalDimension;
      this.dimChangeTo = Number(this.form.dimension);
      this.showDimChangeConfirm = true;
      return;
    }

    this.persistModel(false);
  }

  /**
   * Persists the current form via create/update.
   * @param triggerMigration when true (dimension change confirmed), kicks off the re-embed
   *        migration by re-activating the RAG profile that uses this embedding model.
   */
  private persistModel(triggerMigration: boolean): void {
    this.saving = true;
    const req = { ...this.form };
    const editingId = this.editingId;
    const call = editingId
      ? this.api.updateModel(editingId, req)
      : this.api.createModel(req);
    call.subscribe({
      next: () => {
        this.saving = false;
        this.toastr.success(editingId ? "Model updated." : "Model added.", this.typeLabel(this.form.modelType));
        this.closeForm();
        if (triggerMigration && editingId) {
          this.triggerMigrationForModel(editingId);
        }
        this.load();
      },
      error: () => {
        this.saving = false;
        this.toastr.error("Save failed.", "Error");
      },
    });
  }

  // ── Dimension-change confirmation ────────────────────────────────────────────
  confirmDimChange(): void {
    this.showDimChangeConfirm = false;
    this.persistModel(true);
  }

  cancelDimChange(): void {
    this.showDimChangeConfirm = false;
  }

  /**
   * Finds the RAG profile using the just-edited embedding model and re-activates it, which the
   * backend turns into a background re-embed migration (new vector table at the new dimension).
   * Opens the shared migration-progress modal to track it.
   */
  private triggerMigrationForModel(modelId: string): void {
    this.api.listRagProfiles().subscribe({
      next: (profiles: RagProfileDto[]) => {
        const target = (profiles || []).find(
          (p) => p.embeddingModelId === modelId && p.active
        );
        if (!target) {
          this.toastr.info(
            "Dimension updated. Activate a profile using this embedding model to re-embed the corpus.",
            "No active profile to migrate"
          );
          return;
        }
        this.api.activateRagProfile(target.id).subscribe({
          next: (result) => {
            if (result.buildStatus === "BUILDING") {
              this.migratingProfileId = result.id;
              this.migratingProfileName = result.name;
              this.showMigrationModal = true;
              this.toastr.info("Re-embedding documents with the new dimension.", "Migration started");
            } else {
              this.toastr.success("Profile re-applied with the new dimension.", "Done");
            }
          },
          error: (e) =>
            this.toastr.error(e?.error?.message || "Could not start migration.", "Migration error"),
        });
      },
      error: () => this.toastr.error("Could not load profiles to start migration.", "Error"),
    });
  }

  onMigrationClosed(): void {
    this.showMigrationModal = false;
    this.migratingProfileId = null;
    this.migratingProfileName = "";
  }

  onMigrationCompleted(): void {
    this.toastr.success(`"${this.migratingProfileName}" migrated to the new embedding dimension.`, "Migration complete");
    this.onMigrationClosed();
    this.load();
  }

  onMigrationFailed(error: string): void {
    this.toastr.error(error || "Migration failed. Check logs for details.", "Migration failed");
    this.onMigrationClosed();
    this.load();
  }

  // ── Live model search handlers ──────────────────────────────────────────────

  /**
   * Whether we have enough config to search this provider. API-key providers must have a key;
   * Azure additionally needs its endpoint (baseUrl). Ollama is local and needs neither.
   */
  canSearchModels(): boolean {
    const info = this.selectedProviderInfo;
    if (!info) return false;
    // Bedrock listing isn't wired yet — treat as non-searchable.
    if (this.form.provider === "BEDROCK") return false;
    if (info.requiresApiKey && !this.form.apiKey?.trim()) return false;
    if (this.form.provider === "AZURE_OPENAI" && !this.form.baseUrl?.trim()) return false;
    return true;
  }

  /** Called on every keystroke in the model-name field (ngModelChange). */
  onModelNameChange(value: string): void {
    this.form.name = value;
    const q = (value || "").trim();
    if (!q) {
      this.modelSearch = { state: "idle", suggestions: [] };
      return;
    }
    if (!this.canSearchModels()) {
      const info = this.selectedProviderInfo;
      const needsKey = info?.requiresApiKey && !this.form.apiKey?.trim();
      this.modelSearch = {
        state: "unknown",
        message:
          this.form.provider === "BEDROCK"
            ? "Live search isn't available for Bedrock yet."
            : needsKey
            ? "Enter the API key to check availability."
            : "Enter the endpoint to check availability.",
        suggestions: [],
      };
      return;
    }
    this.modelQuery$.next(q);
  }

  private applyModelSearchResult(r: ModelSearchResult): void {
    if (!r || !r.supported) {
      this.modelSearch = {
        state: "unknown",
        message: r?.message || "Couldn't verify this model.",
        fullMessage: r?.fullMessage ?? null,
        suggestions: [],
      };
      return;
    }
    if (r.exists) {
      this.modelSearch = { state: "exists", message: r.message, suggestions: r.suggestions || [] };
    } else {
      this.modelSearch = { state: "missing", message: r.message, suggestions: r.suggestions || [] };
    }
  }

  /** Clicking a suggestion fills the input and re-confirms it exists. */
  pickSuggestion(name: string): void {
    this.form.name = name;
    this.modelSearch = { state: "exists", message: `"${name}" is available.`, suggestions: [] };
  }

  private resetModelSearch(): void {
    this.modelSearch = { state: "idle", suggestions: [] };
  }

  testConnection(): void {
    if (this.test.state === "testing") return;

    // Validate the essentials before hitting the provider so the test reflects the real config.
    const info = this.selectedProviderInfo;
    if (!this.form.name?.trim()) {
      this.toastr.warning("Enter a model name before testing.", "Missing name");
      return;
    }
    if (info?.requiresApiKey && !this.form.apiKey?.trim()) {
      this.toastr.warning(`${info.label} requires an API key to test.`, "Missing API key");
      return;
    }
    if (info?.requiresAwsCredentials && (!this.form.awsAccessKey?.trim() || !this.form.awsSecretKey?.trim() || !this.form.awsRegion?.trim())) {
      this.toastr.warning("AWS credentials are required to test Bedrock.", "Missing AWS credentials");
      return;
    }

    this.test = { state: "testing" };
    const type =
      this.form.modelType === "EMBEDDING"
        ? "embedding"
        : this.form.modelType === "OCR"
          ? "ocr"
          : "chat";
    this.api
      .testConnection({
        id: this.editingId,
        type,
        provider: this.form.provider,
        model: this.form.name,
        baseUrl: this.form.baseUrl,
        apiKey: this.form.apiKey,
        awsAccessKey: this.form.awsAccessKey,
        awsSecretKey: this.form.awsSecretKey,
        awsSessionToken: this.form.awsSessionToken,
        awsRegion: this.form.awsRegion,
        dimension: this.form.dimension,
      })
      .subscribe({
        next: (r) => {
          if (r?.ok) {
            this.test = { state: "ok", msg: r.message || "Reachable" };
          } else {
            this.test = { state: "idle" };
            this.toastr.error(r?.message || "Provider did not respond.", "Connection failed");
          }
        },
        error: (e) => {
          this.test = { state: "idle" };
          this.toastr.error(e?.error?.message || "Connection failed.", "Test connection");
        },
      });
  }

  // ── Table actions ──────────────────────────────────────────────────────────
  makeDefault(m: any): void {
    if (m.isDefault) return;
    this.api.setDefaultModel(m.id).subscribe({
      next: () => {
        this.toastr.success(`${m.name} is now the default ${m.modelType}.`, "Default set");
        this.load();
      },
      error: () => this.toastr.error("Could not set default.", "Error"),
    });
  }

  remove(m: any): void {
    this.api.deleteModel(m.id).subscribe({
      next: () => {
        this.toastr.warning(`${m.name} removed.`, "Deleted");
        this.load();
      },
      error: () => this.toastr.error("Delete failed.", "Error"),
    });
  }

  typeClass(t: string): string {
    switch (t) {
      case "LLM":
        return "bg-[#2A5CAA]/10 text-[#2A5CAA]";
      case "EMBEDDING":
        return "bg-amber-100 text-amber-700";
      case "RERANKER":
        return "bg-purple-100 text-purple-700";
      case "OCR":
        return "bg-teal-100 text-teal-700";
      default:
        return "bg-gray-100 text-gray-600";
    }
  }
}
