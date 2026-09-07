import { Component, EventEmitter, Input, Output, OnChanges, SimpleChanges, OnDestroy } from "@angular/core";
import { trigger, state, style, transition, animate } from "@angular/animations";
import { Subscription } from "rxjs";
import { IngestionSocketService, MigrationProgress } from "../../services/ingestion-socket.service";

/**
 * Modal component that displays real-time RAG profile migration progress.
 * Subscribes to WebSocket topic when opened and shows stage-by-stage progress.
 */
@Component({
  selector: "app-migration-progress-modal",
  templateUrl: "./migration-progress-modal.component.html",
  styleUrls: ["./migration-progress-modal.component.scss"],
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
export class MigrationProgressModalComponent implements OnChanges, OnDestroy {
  /** The profile ID to watch migration for */
  @Input() profileId: string | null = null;

  /** The profile name for display */
  @Input() profileName: string = "";

  /** Whether the modal is open */
  @Input() isOpen = false;

  /** Emits when modal is closed */
  @Output() closed = new EventEmitter<void>();

  /** Emits when migration completes successfully (parent should refresh) */
  @Output() completed = new EventEmitter<void>();

  /** Emits when migration fails */
  @Output() failed = new EventEmitter<string>();

  progress: MigrationProgress | null = null;
  private subscription: Subscription | null = null;

  // Stage descriptions for display
  readonly stageDescriptions: Record<string, string> = {
    STARTED: "Initializing migration...",
    STAGE_1: "Creating new vector store table...",
    STAGE_2: "Verifying table schema...",
    STAGE_3: "Re-embedding documents into new table...",
    STAGE_4: "Verifying embeddings...",
    STAGE_5: "Performing atomic swap...",
    COMPLETED: "Migration completed successfully!",
    FAILED: "Migration failed",
  };

  constructor(private socket: IngestionSocketService) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["isOpen"]) {
      if (this.isOpen && this.profileId) {
        this.startWatching();
      } else {
        this.stopWatching();
      }
    }
  }

  ngOnDestroy(): void {
    this.stopWatching();
  }

  private startWatching(): void {
    if (!this.profileId) return;

    console.log(`[MigrationModal] Starting to watch migration for profile: ${this.profileId}`);
    this.progress = null;

    this.subscription = this.socket.watchMigration(this.profileId).subscribe({
      next: (p) => {
        this.progress = p;
        console.log(`[MigrationModal] Progress update: ${p.status} - ${p.percent}%`);
      },
      complete: () => {
        console.log(`[MigrationModal] Subscription completed`);
        if (this.progress?.status === "COMPLETED") {
          this.completed.emit();
        } else if (this.progress?.status === "FAILED") {
          this.failed.emit(this.progress.error || "Migration failed");
        }
      },
      error: (err) => {
        console.error(`[MigrationModal] WebSocket error:`, err);
        this.failed.emit("Connection lost during migration");
      },
    });
  }

  private stopWatching(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
      this.subscription = null;
      console.log(`[MigrationModal] Stopped watching migration`);
    }
  }

  close(): void {
    // Only allow close if migration is terminal or not started
    if (this.progress && this.progress.status !== "COMPLETED" && this.progress.status !== "FAILED") {
      // Migration in progress - don't close, but allow it
      // User can close but migration continues in background
    }
    this.stopWatching();
    this.progress = null;
    this.closed.emit();
  }

  get isTerminal(): boolean {
    return this.progress?.status === "COMPLETED" || this.progress?.status === "FAILED";
  }

  get isSuccess(): boolean {
    return this.progress?.status === "COMPLETED";
  }

  get isFailed(): boolean {
    return this.progress?.status === "FAILED";
  }

  get currentStageDescription(): string {
    if (!this.progress) return "Connecting...";
    return this.stageDescriptions[this.progress.status] || this.progress.stageName || "Processing...";
  }

  get elapsedTime(): string {
    if (!this.progress?.elapsedMs) return "0s";
    const secs = Math.floor(this.progress.elapsedMs / 1000);
    if (secs < 60) return `${secs}s`;
    const mins = Math.floor(secs / 60);
    const remSecs = secs % 60;
    return `${mins}m ${remSecs}s`;
  }

  get progressBarColor(): string {
    if (this.isFailed) return "bg-red-500";
    if (this.isSuccess) return "bg-emerald-500";
    return "bg-[#00A5E4]";
  }

  get stageIcon(): string {
    if (this.isFailed) return "alert-circle";
    if (this.isSuccess) return "check-circle";
    return "loader";
  }
}
