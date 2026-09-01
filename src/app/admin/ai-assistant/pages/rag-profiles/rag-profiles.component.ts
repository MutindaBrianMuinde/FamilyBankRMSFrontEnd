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
      rerankEnabled: p.rerankEnabled,
      rerankModelId: p.rerankModelId || "",
      chunkingStrategyId: p.chunkingStrategyId || "",
      topK: p.topK,
      similarityFloor: p.similarityFloor,
      systemPrompt: p.systemPrompt || "",
    };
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

    this.saving = true;
    const req = {
      name: this.form.name.trim(),
      description: this.form.description || "",
      embeddingModelId: this.form.embeddingModelId,
      llmModelId: this.form.llmModelId,
      rerankEnabled: !!this.form.rerankEnabled,
      rerankModelId: this.form.rerankEnabled ? this.form.rerankModelId : null,
      chunkingStrategyId: this.form.chunkingStrategyId,
      topK: Number(this.form.topK),
      similarityFloor: Number(this.form.similarityFloor),
      systemPrompt: this.form.systemPrompt || "",
    };
    const call = this.editingId
      ? this.api.updateRagProfile(this.editingId, req)
      : this.api.createRagProfile(req);
    call.subscribe({
      next: () => {
        this.saving = false;
        this.toastr.success(this.editingId ? "Profile updated." : "Profile saved.", req.name);
        this.closeForm();
        this.load();
      },
      error: (e) => {
        this.saving = false;
        this.toastr.error(e?.error?.message || "Save failed.", "Error");
      },
    });
  }

  // ── Table actions ────────────────────────────────────────────────────────────
  activate(p: RagProfileDto): void {
    if (p.active || this.busyId) return;
    this.busyId = p.id;
    this.api.activateRagProfile(p.id).subscribe({
      next: () => {
        this.busyId = null;
        this.toastr.success(`"${p.name}" is now the running profile.`, "Activated");
        this.load();
      },
      error: (e) => {
        this.busyId = null;
        this.toastr.error(e?.error?.message || "Activation failed.", "Error");
      },
    });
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
}
