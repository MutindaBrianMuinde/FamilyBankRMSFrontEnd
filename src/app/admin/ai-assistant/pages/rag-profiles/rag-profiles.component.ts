import { Component, OnInit } from "@angular/core";
import { forkJoin } from "rxjs";
import { ToastrService } from "ngx-toastr";
import {
  AiAdminService,
  ChunkingStrategyDto,
  RagProfileDto,
} from "../../services/ai-admin.service";

@Component({
  selector: "app-ai-rag-profiles",
  templateUrl: "./rag-profiles.component.html",
  standalone: false,
})
export class RagProfilesComponent implements OnInit {
  profiles: RagProfileDto[] = [];
  models: any[] = [];
  strategies: ChunkingStrategyDto[] = [];
  loading = true;
  busyId: string | null = null;

  // Builder form
  showForm = false;
  editingId: string | null = null;
  saving = false;
  form: any = this.blankForm();

  // Migration progress modal
  showMigrationModal = false;
  migratingProfileId: string | null = null;
  migratingProfileName: string = "";

  // Pipeline visualization (Phase 1)
  showPipelineView = false;
  selectedProfileForPipeline: RagProfileDto | null = null;

  // Originals captured on edit, to detect migration-impacting changes
  private originalEmbeddingModelId: string = "";
  private originalChunkingStrategyId: string = "";

  // Migration-warning confirm modal (embedding/chunking change on edit)
  showMigrationConfirm = false;
  migrationConfirmEmbeddingChanged = false;
  migrationConfirmChunkingChanged = false;

  constructor(private toastr: ToastrService, private api: AiAdminService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    forkJoin({
      profiles: this.api.listRagProfiles(),
      models: this.api.listModels(),
      strategies: this.api.listChunkingStrategies(),
    }).subscribe({
      next: ({ profiles, models, strategies }) => {
        this.profiles = profiles || [];
        this.models = models || [];
        this.strategies = strategies || [];
        this.loading = false;
      },
      error: () => {
        this.toastr.error("Could not load RAG profiles.", "Error");
        this.loading = false;
      },
    });
  }

  // ── Model helpers ────────────────────────────────────────────────────────────
  get embeddingModels(): any[] {
    return this.models.filter((m) => m.modelType === "EMBEDDING");
  }
  get llmModels(): any[] {
    return this.models.filter((m) => m.modelType === "LLM");
  }
  get rerankerModels(): any[] {
    return this.models.filter((m) => m.modelType === "RERANKER");
  }

  blankForm(): any {
    return {
      name: "",
      description: "",
      embeddingModelId: "",
      llmModelId: "",
      orchestratorLlmModelId: "",
      rerankEnabled: false,
      rerankModelId: "",
      chunkingStrategyId: "",
      topK: 8,
      similarityFloor: 0.62,
      systemPrompt: "",
    };
  }

  // ── Builder actions ──────────────────────────────────────────────────────────
  add(): void {
    this.editingId = null;
    this.form = this.blankForm();
    // Sensible defaults: pre-select the first of each if present
    if (this.embeddingModels.length) this.form.embeddingModelId = this.embeddingModels[0].id;
    if (this.llmModels.length) this.form.llmModelId = this.llmModels[0].id;
    if (this.llmModels.length) this.form.orchestratorLlmModelId = this.llmModels[0].id;
    if (this.strategies.length) this.form.chunkingStrategyId = this.strategies[0].id;
    this.showForm = true;
  }

  edit(p: RagProfileDto): void {
    this.editingId = p.id;
    this.form = {
      name: p.name,
      description: p.description || "",
      embeddingModelId: p.embeddingModelId || "",
      llmModelId: p.llmModelId || "",
      orchestratorLlmModelId: p.orchestratorLlmModelId || "",
      rerankEnabled: p.rerankEnabled,
      rerankModelId: p.rerankModelId || "",
      chunkingStrategyId: p.chunkingStrategyId || "",
      topK: p.topK,
      similarityFloor: p.similarityFloor,
      systemPrompt: p.systemPrompt || "",
    };
    // Remember originals so we can detect a migration-impacting change on save.
    this.originalEmbeddingModelId = p.embeddingModelId || "";
    this.originalChunkingStrategyId = p.chunkingStrategyId || "";
    this.showForm = true;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingId = null;
  }

  save(): void {
    if (!this.form.name?.trim()) {
      this.toastr.warning("Profile name is required.", "Missing name");
      return;
    }
    if (!this.form.embeddingModelId) {
      this.toastr.warning("Choose an embedding model.", "Missing embedding model");
      return;
    }
    if (!this.form.llmModelId) {
      this.toastr.warning("Choose an LLM model.", "Missing LLM model");
      return;
    }
    if (!this.form.chunkingStrategyId) {
      this.toastr.warning("Choose a chunking strategy.", "Missing chunking strategy");
      return;
    }
    if (this.form.rerankEnabled && !this.form.rerankModelId) {
      this.toastr.warning("Re-ranking is on — choose a re-ranker model.", "Missing re-ranker");
      return;
    }

    // On edit, changing the embedding model or chunking strategy invalidates existing vectors and
    // requires a re-embed (and possibly re-chunk). Warn the user and, on confirm, persist then run
    // the migration by re-activating the profile.
    if (this.editingId) {
      const embeddingChanged = this.form.embeddingModelId !== this.originalEmbeddingModelId;
      const chunkingChanged = this.form.chunkingStrategyId !== this.originalChunkingStrategyId;
      if (embeddingChanged || chunkingChanged) {
        this.migrationConfirmEmbeddingChanged = embeddingChanged;
        this.migrationConfirmChunkingChanged = chunkingChanged;
        this.showMigrationConfirm = true;
        return;
      }
    }

    this.persistProfile(false);
  }

  /**
   * Persists the profile (create/update).
   * @param triggerMigration when true (embedding/chunking change confirmed on an edit), re-activate
   *        the profile afterwards so the backend runs the re-embed migration.
   */
  private persistProfile(triggerMigration: boolean): void {
    this.saving = true;
    const editingId = this.editingId;
    const req = {
      name: this.form.name.trim(),
      description: this.form.description || "",
      embeddingModelId: this.form.embeddingModelId,
      llmModelId: this.form.llmModelId,
      orchestratorLlmModelId: this.form.orchestratorLlmModelId || null,
      rerankEnabled: !!this.form.rerankEnabled,
      rerankModelId: this.form.rerankEnabled ? this.form.rerankModelId : null,
      chunkingStrategyId: this.form.chunkingStrategyId,
      topK: Number(this.form.topK),
      similarityFloor: Number(this.form.similarityFloor),
      systemPrompt: this.form.systemPrompt || "",
    };
    const call = editingId
      ? this.api.updateRagProfile(editingId, req)
      : this.api.createRagProfile(req);
    call.subscribe({
      next: () => {
        this.saving = false;
        this.toastr.success(editingId ? "Profile updated." : "Profile saved.", req.name);
        this.closeForm();
        if (triggerMigration && editingId) {
          this.triggerMigration(editingId, req.name);
        }
        this.load();
      },
      error: (e) => {
        this.saving = false;
        this.toastr.error(e?.error?.message || "Save failed.", "Error");
      },
    });
  }

  // ── Migration-warning confirmation (embedding/chunking change on edit) ───────
  confirmMigrationChange(): void {
    this.showMigrationConfirm = false;
    this.persistProfile(true);
  }

  cancelMigrationChange(): void {
    this.showMigrationConfirm = false;
  }

  /**
   * Re-activates the just-edited profile so the backend runs the re-embed migration (new vector
   * table + re-embed). Opens the shared migration-progress modal to track it.
   */
  private triggerMigration(profileId: string, profileName: string): void {
    this.api.activateRagProfile(profileId).subscribe({
      next: (result) => {
        if (result.buildStatus === "BUILDING") {
          this.migratingProfileId = result.id;
          this.migratingProfileName = result.name;
          this.showMigrationModal = true;
          this.toastr.info("Re-embedding documents with the new configuration.", "Migration started");
        } else {
          this.toastr.success(`"${profileName}" re-applied.`, "Done");
        }
        this.load();
      },
      error: (e) =>
        this.toastr.error(e?.error?.message || "Could not start migration.", "Migration error"),
    });
  }

  // ── Table actions ────────────────────────────────────────────────────────────
  activate(p: RagProfileDto): void {
    if (p.active || this.busyId) return;
    this.busyId = p.id;
    this.api.activateRagProfile(p.id).subscribe({
      next: (result) => {
        this.busyId = null;
        
        // Check if migration started (buildStatus is BUILDING)
        if (result.buildStatus === "BUILDING") {
          this.toastr.info(
            "Migration started. Re-embedding documents with new embedding model.",
            "Migration In Progress"
          );
          // Open migration progress modal
          this.migratingProfileId = result.id;
          this.migratingProfileName = result.name;
          this.showMigrationModal = true;
        } else {
          this.toastr.success(`"${p.name}" is now the running profile.`, "Activated");
        }
        this.load();
      },
      error: (e) => {
        this.busyId = null;
        this.toastr.error(e?.error?.message || "Activation failed.", "Error");
      },
    });
  }

  // ── Migration modal handlers ─────────────────────────────────────────────────
  
  /**
   * Opens the migration progress modal for a profile that is currently building.
   * Called when user clicks "Migrating..." button or returns to the page during migration.
   */
  openMigrationModal(p: RagProfileDto): void {
    if (p.buildStatus !== 'BUILDING') return;
    this.migratingProfileId = p.id;
    this.migratingProfileName = p.name;
    this.showMigrationModal = true;
  }

  onMigrationClosed(): void {
    this.showMigrationModal = false;
    this.migratingProfileId = null;
    this.migratingProfileName = "";
  }

  onMigrationCompleted(): void {
    this.toastr.success(
      `"${this.migratingProfileName}" is now active with the new embedding model.`,
      "Migration Complete"
    );
    this.onMigrationClosed();
    this.load();
  }

  onMigrationFailed(error: string): void {
    this.toastr.error(error || "Migration failed. Check logs for details.", "Migration Failed");
    this.onMigrationClosed();
    this.load();
  }

  remove(p: RagProfileDto): void {
    if (p.active) {
      this.toastr.warning("Activate another profile before deleting the active one.", "Cannot delete");
      return;
    }
    this.api.deleteRagProfile(p.id).subscribe({
      next: () => {
        this.toastr.warning(`${p.name} deleted.`, "Deleted");
        this.load();
      },
      error: (e) => this.toastr.error(e?.error?.message || "Delete failed.", "Error"),
    });
  }

  trackById(_: number, p: RagProfileDto): string {
    return p.id;
  }

  // ── Pipeline visualization (Phase 1) ──────────────────────────────────────────
  
  /** Show the pipeline visualization for a profile */
  viewPipeline(p: RagProfileDto): void {
    this.selectedProfileForPipeline = p;
    this.showPipelineView = true;
  }

  /** Close the pipeline visualization */
  closePipelineView(): void {
    this.showPipelineView = false;
    this.selectedProfileForPipeline = null;
  }
}
