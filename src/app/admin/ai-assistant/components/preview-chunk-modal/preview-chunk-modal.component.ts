import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from "@angular/core";
import { trigger, state, style, transition, animate } from "@angular/animations";
import {
  AiAdminService,
  PreviewChunkDetail,
  PreviewChunkSummary,
} from "../../services/ai-admin.service";

/**
 * Read-only modal that shows a single previewed chunk's full content. The body is fetched on
 * demand from the backend (keyed by previewId + chunkId) so large documents never load every
 * chunk body into the browser at once.
 */
@Component({
  selector: "app-preview-chunk-modal",
  templateUrl: "./preview-chunk-modal.component.html",
  standalone: false,
  animations: [
    trigger("fadeIn", [
      state("void", style({ opacity: 0 })),
      state("*", style({ opacity: 1 })),
      transition("void <=> *", [animate("200ms ease-in-out")]),
    ]),
    trigger("slideUp", [
      state("void", style({ transform: "translateY(20px)", opacity: 0 })),
      state("*", style({ transform: "translateY(0)", opacity: 1 })),
      transition("void <=> *", [animate("200ms ease-out")]),
    ]),
  ],
})
export class PreviewChunkModalComponent implements OnChanges {
  /** The preview session id the chunk belongs to. */
  @Input() previewId: string | null = null;
  /** The chunk summary that was clicked. */
  @Input() chunk: PreviewChunkSummary | null = null;
  /** Whether the modal is open. */
  @Input() isOpen = false;

  @Output() closed = new EventEmitter<void>();

  detail: PreviewChunkDetail | null = null;
  loading = false;
  error: string | null = null;

  constructor(private api: AiAdminService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["isOpen"] && this.isOpen && this.chunk && this.previewId) {
      this.loadDetail();
    }
    if (changes["isOpen"] && !this.isOpen) {
      this.detail = null;
      this.error = null;
    }
  }

  loadDetail(): void {
    if (!this.chunk || !this.previewId || this.loading) return;
    this.loading = true;
    this.error = null;
    this.detail = null;
    this.api.getPreviewChunk(this.previewId, this.chunk.id).subscribe({
      next: (res) => {
        this.detail = res;
        this.loading = false;
      },
      error: (e) => {
        this.error = e?.error?.message || "Failed to load chunk content.";
        this.loading = false;
      },
    });
  }

  close(): void {
    this.closed.emit();
  }
}
