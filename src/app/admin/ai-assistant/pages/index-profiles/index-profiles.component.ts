import { Component, OnDestroy, OnInit } from "@angular/core";
import { Subscription } from "rxjs";
import { ToastrService } from "ngx-toastr";
import { AiAdminService } from "../../services/ai-admin.service";
import { IngestionSocketService, RebuildProgress } from "../../services/ingestion-socket.service";

@Component({
  selector: "app-ai-index-profiles",
  templateUrl: "./index-profiles.component.html",
  standalone: false,
})
export class IndexProfilesComponent implements OnInit, OnDestroy {
  profiles: any[] = [];
  loading = true;
  busyId: string | null = null;

  /** Live rebuild progress keyed by profile id, populated from the WebSocket. */
  rebuildProgress: Record<string, RebuildProgress> = {};

  /** Active rebuild subscriptions keyed by profile id, so we can tear each down. */
  private rebuildSubs: Record<string, Subscription> = {};

  constructor(
    private toastr: ToastrService,
    private api: AiAdminService,
    private ingestionSocket: IngestionSocketService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    // Unsubscribe from every live rebuild topic when leaving the page.
    Object.values(this.rebuildSubs).forEach((s) => s.unsubscribe());
    this.rebuildSubs = {};
  }

  load(): void {
    this.loading = true;
    this.api.listIndexProfiles().subscribe({
      next: (list) => {
        this.profiles = list || [];
        this.loading = false;
        // Re-attach a live listener to any profile that is already BUILDING
        // (e.g. after a page refresh while a rebuild is in flight).
        this.profiles
          .filter((p) => p.status === "BUILDING" && !this.rebuildSubs[p.id])
          .forEach((p) => this.listenToRebuild(p.id));
      },
      error: () => {
        this.toastr.error("Could not load index profiles.", "Error");
        this.loading = false;
      },
    });
  }

  // ── Status helpers ───────────────────────────────────────────────────────────
  statusClass(s: string): string {
    switch (s) {
      case "ACTIVE":
        return "bg-emerald-100 text-emerald-700";
      case "BUILDING":
      case "VERIFYING":
        return "bg-amber-100 text-amber-700";
      case "DRAFT":
        return "bg-gray-100 text-gray-600";
      case "FAILED":
        return "bg-red-100 text-red-700";
      case "RETIRED":
        return "bg-gray-100 text-gray-400";
      default:
        return "bg-gray-100 text-gray-400";
    }
  }

  /** Human-readable label for the current rebuild phase. */
  phaseLabel(phase: string): string {
    switch (phase) {
      case "STARTING":
        return "Starting…";
      case "CLEARING":
        return "Clearing existing embeddings";
      case "RE_EMBEDDING":
        return "Re-embedding";
      case "VERIFYING":
        return "Verifying";
      case "COMPLETED":
        return "Completed";
      case "FAILED":
        return "Failed";
      default:
        return phase;
    }
  }

  progressFor(p: any): RebuildProgress | null {
    return this.rebuildProgress[p.id] || null;
  }

  isBuilding(p: any): boolean {
    return p.status === "BUILDING";
  }

  // ── Actions ────────────────────────────────────────────────────────────────
  newFromActive(): void {
    const active = this.profiles.find((p) => p.status === "ACTIVE") || this.profiles[0];
    if (!active) {
      this.toastr.info("No profile to clone yet.", "New profile");
      return;
    }
    const req = {
      name: `${active.name} (copy)`,
      embeddingProvider: active.embeddingProvider,
      embeddingModel: active.embeddingModel,
      embeddingBaseUrl: active.embeddingBaseUrl,
      dimension: active.dimension,
      batchSize: active.batchSize,
      chunkingStrategy: active.chunkingStrategy,
      chunkingParams: active.chunkingParams,
    };
    this.api.createIndexProfile(req).subscribe({
      next: () => {
        this.toastr.success("Draft cloned from active. Edit it, then Build.", "New profile");
        this.load();
      },
      error: () => this.toastr.error("Could not create draft.", "Error"),
    });
  }

  /**
   * Kicks off an async rebuild and subscribes to live progress over WebSocket.
   * The backend returns `{ profile, rebuildTopic }`; we listen on that profile's topic
   * and auto-unsubscribe when the rebuild reaches a terminal phase.
   */
  build(p: any): void {
    if (this.busyId) return;
    this.busyId = p.id;
    this.api.buildIndexProfile(p.id).subscribe({
      next: (res: any) => {
        this.busyId = null;
        // Reflect BUILDING immediately and start listening for live progress.
        p.status = "BUILDING";
        this.rebuildProgress[p.id] = {
          profileId: p.id,
          profileName: p.name,
          phase: "STARTING",
          message: "Preparing rebuild…",
          percent: 0,
          chunksTotal: 0,
          chunksDone: 0,
        };
        this.listenToRebuild(p.id);
        this.toastr.info(
          `Rebuilding "${p.name}" in the background. Active profile keeps answering.`,
          "Rebuild started"
        );
      },
      error: (e) => {
        this.busyId = null;
        this.toastr.error(e?.error?.message || "Build failed.", "Error");
      },
    });
  }

  /**
   * Subscribe to `/topic/ai.rebuild.{profileId}` for live phase/percent updates.
   * The subscription tears itself down when the rebuild completes or fails.
   */
  private listenToRebuild(profileId: string): void {
    // Drop any stale subscription for this profile first.
    this.rebuildSubs[profileId]?.unsubscribe();

    this.rebuildSubs[profileId] = this.ingestionSocket.watchRebuild(profileId).subscribe({
      next: (progress) => {
        this.rebuildProgress[profileId] = progress;
        const target = this.profiles.find((p) => p.id === profileId);

        if (progress.phase === "COMPLETED") {
          if (target) {
            target.status = "VERIFYING";
            target.chunkCount = progress.chunksDone || target.chunkCount;
          }
          this.toastr.success(
            `"${progress.profileName}" rebuilt — ready to promote.`,
            "Rebuild complete"
          );
        } else if (progress.phase === "FAILED") {
          if (target) target.status = "FAILED";
          this.toastr.error(
            progress.message || `Rebuild of "${progress.profileName}" failed.`,
            "Rebuild failed"
          );
        }
      },
      error: () => {
        // On socket error the observable completes; refresh to reconcile the terminal state.
        this.load();
      },
      complete: () => {
        // Terminal phase reached — clean up this profile's subscription and progress.
        this.rebuildSubs[profileId]?.unsubscribe();
        delete this.rebuildSubs[profileId];
        delete this.rebuildProgress[profileId];
        this.load();
      },
    });
  }

  retry(p: any): void {
    this.build(p);
  }

  promote(p: any): void {
    if (this.busyId) return;
    this.busyId = p.id;
    this.api.promoteIndexProfile(p.id).subscribe({
      next: () => {
        this.toastr.success(`"${p.name}" is now serving all query traffic.`, "Promoted");
        this.busyId = null;
        this.load();
      },
      error: () => {
        this.busyId = null;
        this.toastr.error("Promote failed.", "Error");
      },
    });
  }

  viewDetails(p: any): void {
    this.toastr.info(`${p.embeddingModel} · ${p.dimension} dims · ${p.vectorTable}`, p.name);
  }

  /**
   * Retire a non-active profile. Retired profiles are permanently deleted after 30 days
   * by a scheduled backend job.
   */
  retire(p: any): void {
    if (p.status === "ACTIVE") {
      this.toastr.warning("Promote a replacement before retiring the active profile.", "Retire");
      return;
    }
    if (this.busyId) return;
    this.busyId = p.id;
    this.api.retireIndexProfile(p.id).subscribe({
      next: () => {
        this.busyId = null;
        this.toastr.warning(`${p.name} retired. It will be deleted in 30 days.`, "Retired");
        this.load();
      },
      error: (e) => {
        this.busyId = null;
        this.toastr.error(e?.error?.message || "Retire failed.", "Error");
      },
    });
  }

  trackById(_: number, p: any): string {
    return p.id;
  }
}
