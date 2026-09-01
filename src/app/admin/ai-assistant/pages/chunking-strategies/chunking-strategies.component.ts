import { Component, OnInit } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import {
  AiAdminService,
  ChunkingStrategyDto,
  PreviewChunkSummary,
  PreviewResult,
} from "../../services/ai-admin.service";

type ChunkingType = "HEADING" | "FIXED_LENGTH" | "DELIMITER" | "RECURSIVE" | "REGEX";

@Component({
  selector: "app-ai-chunking-strategies",
  templateUrl: "./chunking-strategies.component.html",
  styleUrls: ["./chunking-strategies.component.scss"],
  standalone: false,
})
export class ChunkingStrategiesComponent implements OnInit {
  strategies: ChunkingStrategyDto[] = [];
  loading = true;

  types: { value: ChunkingType; label: string; desc: string }[] = [
    { value: "HEADING", label: "Heading based", desc: "Split on Markdown headings. Best for structured docs." },
    { value: "FIXED_LENGTH", label: "Fixed length", desc: "Equal-size chunks with overlap. Best for plain text." },
    { value: "RECURSIVE", label: "Recursive", desc: "Split on a hierarchy of separators, largest first." },
    { value: "DELIMITER", label: "Delimiter", desc: "Split on a literal separator string." },
    { value: "REGEX", label: "Regex based", desc: "Split on a custom regular expression." },
  ];

  // Sliding form panel
  showForm = false;
  editingId: string | null = null;
  saving = false;
  form: any = this.blankForm();

  // Upload-based preview
  selectedFile: File | null = null;
  previewing = false;
  previewed = false;
  previewResult: PreviewResult | null = null;

  // Preview chunk modal
  modalOpen = false;
  selectedChunk: PreviewChunkSummary | null = null;

  constructor(private toastr: ToastrService, private api: AiAdminService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.api.listChunkingStrategies().subscribe({
      next: (list) => {
        this.strategies = list || [];
        this.loading = false;
      },
      error: () => {
        this.toastr.error("Could not load chunking strategies.", "Error");
        this.loading = false;
      },
    });
  }

  blankForm(): any {
    return {
      name: "",
      description: "",
      type: "HEADING" as ChunkingType,
      headingLevel: 2,
      fixedSize: 300,
      overlap: 20,
      delimiter: "\n\n",
      keepDelimiter: true,
      regex: "\\n#{1,6}\\s",
    };
  }

  typeLabel(t: string): string {
    return this.types.find((x) => x.value === t)?.label ?? t;
  }

  typeClass(t: string): string {
    switch (t) {
      case "HEADING":
        return "bg-[#2A5CAA]/10 text-[#2A5CAA]";
      case "FIXED_LENGTH":
        return "bg-amber-100 text-amber-700";
      case "RECURSIVE":
        return "bg-purple-100 text-purple-700";
      case "DELIMITER":
        return "bg-emerald-100 text-emerald-700";
      case "REGEX":
        return "bg-sky-100 text-sky-700";
      default:
        return "bg-gray-100 text-gray-600";
    }
  }

  paramsSummary(s: ChunkingStrategyDto): string {
    let p: any = {};
    try {
      p = s.params ? JSON.parse(s.params) : {};
    } catch {
      return s.params || "—";
    }
    switch (s.type) {
      case "HEADING":
        return `H${p.headingLevel ?? 2}`;
      case "FIXED_LENGTH":
        return `${p.fixedSize ?? "?"} chars · ${p.overlap ?? 0} overlap`;
      case "DELIMITER":
        return `"${p.delimiter ?? ""}"${p.keepDelimiter ? " · keep" : ""}`;
      case "REGEX":
        return `/${p.regex ?? ""}/`;
      case "RECURSIVE":
        return `${p.fixedSize ?? "?"} chars`;
      default:
        return "—";
    }
  }

  // ── Form actions ───────────────────────────────────────────────────────────
  add(): void {
    this.editingId = null;
    this.form = this.blankForm();
    this.resetPreview();
    this.showForm = true;
  }

  edit(s: ChunkingStrategyDto): void {
    this.editingId = s.id;
    const base = this.blankForm();
    let parsed: any = {};
    try {
      parsed = s.params ? JSON.parse(s.params) : {};
    } catch {
      parsed = {};
    }
    this.form = { ...base, ...parsed, name: s.name, description: s.description, type: s.type };
    this.resetPreview();
    this.showForm = true;
  }

  closeForm(): void {
    this.discardPreview();
    this.showForm = false;
    this.editingId = null;
    this.resetPreview();
  }

  /** Any config or file change invalidates a prior preview — the user must re-preview. */
  onConfigChange(): void {
    this.previewed = false;
    this.previewResult = null;
  }

  private resetPreview(): void {
    this.previewed = false;
    this.previewing = false;
    this.previewResult = null;
    this.selectedFile = null;
  }

  private discardPreview(): void {
    if (this.previewResult?.previewId) {
      // Best-effort server cleanup; ignore result.
      this.api.discardPreview(this.previewResult.previewId).subscribe({ error: () => {} });
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (file) {
      this.selectedFile = file;
      this.onConfigChange();
    }
  }

  private previewConfig() {
    return {
      strategy: this.form.type,
      headingLevel: Number(this.form.headingLevel),
      fixedSize: Number(this.form.fixedSize),
      overlap: Number(this.form.overlap),
      delimiter: this.form.delimiter,
      keepDelimiter: !!this.form.keepDelimiter,
      regex: this.form.regex,
    };
  }

  runPreview(): void {
    if (this.previewing) return;
    if (!this.selectedFile) {
      this.toastr.warning("Upload a document to preview.", "No file");
      return;
    }
    this.previewing = true;
    // Discard a previous preview session before creating a new one.
    this.discardPreview();
    this.api.previewUpload(this.selectedFile, this.previewConfig()).subscribe({
      next: (res) => {
        this.previewResult = res;
        this.previewing = false;
        this.previewed = true;
      },
      error: (e) => {
        this.previewing = false;
        this.toastr.error(e?.error?.message || "Preview failed.", "Error");
      },
    });
  }

  // ── Chunk modal ──────────────────────────────────────────────────────────────
  viewChunk(c: PreviewChunkSummary): void {
    this.selectedChunk = c;
    this.modalOpen = true;
  }

  closeModal(): void {
    this.modalOpen = false;
    this.selectedChunk = null;
  }

  // ── Save ───────────────────────────────────────────────────────────────────
  private buildParams(): string {
    switch (this.form.type) {
      case "HEADING":
        return JSON.stringify({ headingLevel: Number(this.form.headingLevel) });
      case "FIXED_LENGTH":
      case "RECURSIVE":
        return JSON.stringify({ fixedSize: Number(this.form.fixedSize), overlap: Number(this.form.overlap) });
      case "DELIMITER":
        return JSON.stringify({ delimiter: this.form.delimiter, keepDelimiter: !!this.form.keepDelimiter });
      case "REGEX":
        return JSON.stringify({ regex: this.form.regex, keepDelimiter: !!this.form.keepDelimiter });
      default:
        return "{}";
    }
  }

  save(): void {
    if (!this.form.name?.trim()) {
      this.toastr.warning("Strategy name is required.", "Missing name");
      return;
    }
    if (!this.previewed) {
      this.toastr.warning("Upload a document and preview the strategy before saving.", "Preview required");
      return;
    }
    this.saving = true;
    const req = {
      name: this.form.name.trim(),
      description: this.form.description || "",
      type: this.form.type,
      params: this.buildParams(),
    };
    const call = this.editingId
      ? this.api.updateChunkingStrategy(this.editingId, req)
      : this.api.createChunkingStrategy(req);
    call.subscribe({
      next: () => {
        this.saving = false;
        this.toastr.success(this.editingId ? "Strategy updated." : "Strategy created.", this.typeLabel(this.form.type));
        this.closeForm();
        this.load();
      },
      error: (e) => {
        this.saving = false;
        this.toastr.error(e?.error?.message || "Save failed.", "Error");
      },
    });
  }

  remove(s: ChunkingStrategyDto): void {
    this.api.deleteChunkingStrategy(s.id).subscribe({
      next: () => {
        this.toastr.warning(`${s.name} deleted.`, "Deleted");
        this.load();
      },
      error: (e) => this.toastr.error(e?.error?.message || "Delete failed.", "Error"),
    });
  }

  trackById(_: number, s: ChunkingStrategyDto): string {
    return s.id;
  }

  trackByChunk(_: number, c: PreviewChunkSummary): string {
    return c.id;
  }
}
