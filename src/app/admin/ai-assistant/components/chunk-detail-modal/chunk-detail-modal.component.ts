import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges } from "@angular/core";
import { trigger, state, style, transition, animate } from "@angular/animations";
import { AiAdminService, ChunkDetailDto, ChunkSummaryDto } from "../../services/ai-admin.service";

/**
 * Modal for viewing and editing chunk content.
 * Shows full content with option to edit and trigger re-embedding.
 */
@Component({
  selector: "app-chunk-detail-modal",
  templateUrl: "./chunk-detail-modal.component.html",
  styleUrls: ["./chunk-detail-modal.component.scss"],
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
export class ChunkDetailModalComponent implements OnChanges {
  /** The chunk summary to load details for */
  @Input() chunk: ChunkSummaryDto | null = null;
  
  /** Whether the modal is open */
  @Input() isOpen = false;
  
  /** Emits when modal is closed */
  @Output() closed = new EventEmitter<void>();
  
  /** Emits when chunk is updated (for parent to refresh) */
  @Output() updated = new EventEmitter<string>();
  
  /** Emits when chunk is deleted */
  @Output() deleted = new EventEmitter<string>();

  detail: ChunkDetailDto | null = null;
  loading = false;
  error: string | null = null;
  
  // Edit mode
  editMode = false;
  editContent = "";
  saving = false;
  saveError: string | null = null;
  
  // Delete confirmation
  showDeleteConfirm = false;
  deleting = false;

  constructor(private api: AiAdminService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["isOpen"] && this.isOpen && this.chunk) {
      this.loadDetails();
    }
    if (changes["isOpen"] && !this.isOpen) {
      this.resetState();
    }
  }

  loadDetails(): void {
    if (!this.chunk || this.loading) return;
    
    this.loading = true;
    this.error = null;
    this.editMode = false;
    
    this.api.getChunkById(this.chunk.id).subscribe({
      next: (res) => {
        this.detail = res;
        this.editContent = res.content || "";
        this.loading = false;
      },
      error: (e) => {
        this.error = e?.error?.message || "Failed to load chunk details";
        this.loading = false;
      },
    });
  }

  close(): void {
    if (this.saving || this.deleting) return;
    this.closed.emit();
  }

  // ── Edit Mode ─────────────────────────────────────────────────────────────

  enterEditMode(): void {
    this.editMode = true;
    this.saveError = null;
  }

  cancelEdit(): void {
    this.editMode = false;
    this.editContent = this.detail?.content || "";
    this.saveError = null;
  }

  saveChanges(): void {
    if (!this.detail || this.saving) return;
    
    const newContent = this.editContent.trim();
    if (!newContent) {
      this.saveError = "Content cannot be empty";
      return;
    }
    
    // Check if content actually changed
    if (newContent === this.detail.content) {
      this.editMode = false;
      return;
    }
    
    this.saving = true;
    this.saveError = null;
    
    this.api.updateChunk(this.detail.id, newContent).subscribe({
      next: (res) => {
        this.saving = false;
        this.editMode = false;
        // Update local state
        if (this.detail) {
          this.detail.content = newContent;
          this.detail.contentHash = res.newContentHash;
          this.detail.vectorId = res.newVectorId;
          this.detail.lastIngested = res.lastIngested;
          this.detail.contentLength = newContent.length;
        }
        this.updated.emit(this.detail!.id);
      },
      error: (e) => {
        this.saving = false;
        this.saveError = e?.error?.message || "Failed to update chunk";
      },
    });
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  confirmDelete(): void {
    this.showDeleteConfirm = true;
  }

  cancelDelete(): void {
    this.showDeleteConfirm = false;
  }

  executeDelete(): void {
    if (!this.detail || this.deleting) return;
    
    this.deleting = true;
    
    this.api.deleteChunk(this.detail.id).subscribe({
      next: () => {
        this.deleting = false;
        this.showDeleteConfirm = false;
        this.deleted.emit(this.detail!.id);
        this.close();
      },
      error: (e) => {
        this.deleting = false;
        this.saveError = e?.error?.message || "Failed to delete chunk";
      },
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private resetState(): void {
    this.detail = null;
    this.error = null;
    this.editMode = false;
    this.editContent = "";
    this.saveError = null;
    this.showDeleteConfirm = false;
  }

  get contentChanged(): boolean {
    return this.editContent.trim() !== (this.detail?.content || "");
  }

  get wordCount(): number {
    return this.editContent.trim().split(/\s+/).filter(Boolean).length;
  }

  get charCount(): number {
    return this.editContent.length;
  }
}
