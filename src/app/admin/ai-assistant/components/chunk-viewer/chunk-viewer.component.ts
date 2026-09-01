import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from "@angular/core";
import { trigger, state, style, transition, animate } from "@angular/animations";
import { AiAdminService, ChunkSummaryDto, DocumentChunksResponse } from "../../services/ai-admin.service";

/**
 * Expandable chunk viewer for documents table.
 * Shows list of chunks when expanded, emits events for view/delete actions.
 * 
 * Use the same slide animation pattern as the bulk-upload panel.
 */
@Component({
  selector: "app-chunk-viewer",
  templateUrl: "./chunk-viewer.component.html",
  styleUrls: ["./chunk-viewer.component.scss"],
  standalone: false,
  animations: [
    trigger("slideDown", [
      state("void", style({ height: "0", opacity: "0", overflow: "hidden" })),
      state("*", style({ height: "*", opacity: "1", overflow: "hidden" })),
      transition("void <=> *", [animate("300ms ease-in-out")]),
    ]),
  ],
})
export class ChunkViewerComponent implements OnChanges {
  /** Document ID to load chunks for */
  @Input() docId!: string;
  
  /** Whether the viewer is expanded */
  @Input() expanded = false;
  
  /** Emits when user clicks to view a chunk's details */
  @Output() viewChunk = new EventEmitter<ChunkSummaryDto>();
  
  /** Emits when user confirms delete of a chunk */
  @Output() deleteChunk = new EventEmitter<ChunkSummaryDto>();

  chunks: ChunkSummaryDto[] = [];
  loading = false;
  error: string | null = null;
  docInfo: { fileName: string; docType: string; totalChunks: number; activeChunks: number } | null = null;

  constructor(private api: AiAdminService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["expanded"] && this.expanded && !this.chunks.length) {
      this.loadChunks();
    }
  }

  loadChunks(): void {
    if (!this.docId || this.loading) return;
    
    this.loading = true;
    this.error = null;
    
    this.api.getDocumentChunks(this.docId).subscribe({
      next: (res: DocumentChunksResponse) => {
        this.chunks = res.chunks;
        this.docInfo = {
          fileName: res.fileName,
          docType: res.docType,
          totalChunks: res.totalChunks,
          activeChunks: res.activeChunks,
        };
        this.loading = false;
      },
      error: (e) => {
        this.error = e?.error?.message || "Failed to load chunks";
        this.loading = false;
      },
    });
  }

  onViewChunk(chunk: ChunkSummaryDto): void {
    this.viewChunk.emit(chunk);
  }

  onDeleteChunk(chunk: ChunkSummaryDto): void {
    this.deleteChunk.emit(chunk);
  }

  trackByChunk(index: number, chunk: ChunkSummaryDto): string {
    return chunk.id;
  }
}
