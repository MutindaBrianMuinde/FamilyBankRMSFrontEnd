import { Component, OnInit } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import { AiAdminService } from "../../services/ai-admin.service";

type Strategy = "FIXED_LENGTH" | "HEADING" | "REGEX";

@Component({
  selector: "app-ai-chunk-preview",
  templateUrl: "./chunk-preview.component.html",
  standalone: false,
})
export class ChunkPreviewComponent implements OnInit {
  documents: any[] = [];
  selectedDoc = "";
  private activeProfile: any = null;

  strategy: Strategy = "HEADING";
  strategies: { value: Strategy; label: string; desc: string }[] = [
    { value: "FIXED_LENGTH", label: "Fixed length", desc: "Split into equal-size chunks. Best for plain text / unstructured exports." },
    { value: "HEADING", label: "Heading based", desc: "Split on markdown headings. Best for our own structured docs." },
    { value: "REGEX", label: "Regex based", desc: "Split on a custom pattern. For docs with their own separators." },
  ];

  // FIXED_LENGTH params
  fixedSize = 300;
  overlap = 20;

  // HEADING params
  headingLevel = 2; // H2
  headingLevels = [1, 2, 3, 4, 5, 6];

  // REGEX params
  regex = "\\n#{1,6}\\s";
  keepDelimiter = true;

  preview: any[] = [];
  loading = false;
  ran = false;
  saving = false;

  constructor(private toastr: ToastrService, private api: AiAdminService) {}

  ngOnInit(): void {
    this.api.listDocuments().subscribe((docs) => {
      this.documents = docs || [];
      if (this.documents.length) this.selectedDoc = this.documents[0].id;
    });
    this.api.listIndexProfiles().subscribe((list) => {
      this.activeProfile = (list || []).find((x) => x.status === "ACTIVE") || (list || [])[0] || null;
    });
  }

  get currentStrategy() {
    return this.strategies.find((s) => s.value === this.strategy);
  }

  get markdownHint(): string {
    return "#".repeat(this.headingLevel);
  }

  get strategyLabel(): string {
    return this.strategies.find((s) => s.value === this.strategy)?.label ?? this.strategy;
  }

  get avgTokens(): number {
    if (!this.preview.length) return 0;
    return Math.round(this.preview.reduce((a, c) => a + c.tokens, 0) / this.preview.length);
  }

  get paramsSummary(): string {
    switch (this.strategy) {
      case "FIXED_LENGTH":
        return `${this.fixedSize} chars, ${this.overlap} overlap`;
      case "HEADING":
        return `level H${this.headingLevel} (${this.markdownHint})`;
      case "REGEX":
        return `/${this.regex}/${this.keepDelimiter ? " · keep delimiter" : ""}`;
    }
  }

  private buildRequest() {
    return {
      documentId: this.selectedDoc,
      strategy: this.strategy,
      fixedSize: this.fixedSize,
      overlap: this.overlap,
      headingLevel: this.headingLevel,
      regex: this.regex,
      keepDelimiter: this.keepDelimiter,
    };
  }

  run(): void {
    this.loading = true;
    this.ran = false;
    this.api.previewChunks(this.buildRequest()).subscribe({
      next: (res) => {
        this.preview = res?.sections || [];
        this.loading = false;
        this.ran = true;
      },
      error: () => {
        this.loading = false;
        this.toastr.error("Preview failed.", "Error");
      },
    });
  }

  save(): void {
    this.saving = true;
    const emb = this.activeProfile;
    const req = {
      name: `${this.strategyLabel} (${this.paramsSummary})`,
      embeddingProvider: emb?.embeddingProvider ?? "OLLAMA",
      embeddingModel: emb?.embeddingModel ?? "bge-m3",
      embeddingBaseUrl: emb?.embeddingBaseUrl ?? "",
      dimension: emb?.dimension ?? 1024,
      batchSize: emb?.batchSize ?? 100,
      chunkingStrategy: this.strategy,
      chunkingParams: JSON.stringify(this.buildRequest()),
    };
    this.api.createIndexProfile(req).subscribe({
      next: () => {
        this.saving = false;
        this.toastr.success(
          `${this.strategyLabel} (${this.paramsSummary}) saved as a draft index profile. Build & promote it to apply.`,
          "Chunking strategy saved"
        );
      },
      error: () => {
        this.saving = false;
        this.toastr.error("Save failed.", "Error");
      },
    });
  }
}
