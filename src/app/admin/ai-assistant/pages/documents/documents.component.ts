import { Component, OnDestroy, OnInit } from "@angular/core";
import { FormArray, FormGroup } from "@angular/forms";
import { Subscription } from "rxjs";
import { ToastrService } from "ngx-toastr";
import { AiAdminService, IngestionPlanResponse, DocumentPlan, ChunkSummaryDto, DeleteResponse } from "../../services/ai-admin.service";
import { IngestionJob, IngestionSocketService, PlanProgress } from "../../services/ingestion-socket.service";

@Component({
  selector: "app-ai-documents",
  templateUrl: "./documents.component.html",
  standalone: false,
})
export class DocumentsComponent implements OnInit, OnDestroy {
  documents: any[] = [];
  isLoading = true;

  // ── Bulk upload state ──────────────────────────────────────────────────────
  /** Drives the slide-out: false = table panel, true = bulk-upload panel. */
  showUpload = false;
  /** FormArray of upload rows owned here and rendered by the shared table component. */
  documentsFormArray = new FormArray<FormGroup>([]);
  
  // Two-phase flow state
  planning = false;           // PLAN phase in progress
  plan: IngestionPlanResponse | null = null;  // Result of PLAN phase
  confirming = false;         // CONFIRM phase in progress
  job: IngestionJob | null = null;  // Active ingestion job

  /** Rows (in send order) mapped to the documents in the active job snapshot. */
  private uploadRows: FormGroup[] = [];
  private planSocketSub?: Subscription;
  private ingestionSocketSub?: Subscription;

  // ── Chunk viewer state ─────────────────────────────────────────────────────
  /** Track which documents have their chunk viewer expanded */
  expandedDocIds = new Set<string>();
  /** Currently selected chunk for the detail modal */
  selectedChunk: ChunkSummaryDto | null = null;
  /** Document ID of the selected chunk */
  selectedChunkDocId: string | null = null;
  /** Whether the chunk detail modal is open */
  chunkModalOpen = false;
  /** Delete confirmation state */
  deleteConfirmDoc: any = null;
  deletingDoc = false;

  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "File", field: "fileName" },
    { label: "Module / Feature", field: "moduleFeature" },
    { label: "Type", field: "docType" },
    { label: "Source", field: "source", type: "badge" },
    { label: "Ver", field: "version", width: "6ch" },
    { label: "Chunks", field: "chunkCount", width: "8ch" },
    { label: "Last ingested", field: "lastIngested" },
    { label: "Status", field: "status", type: "badge" },
  ];

  actions = [
    { label: "View sections", icon: "visibility", onClick: (row: any) => this.viewSections(row) },
    // { label: "Re-sync", icon: "sync", onClick: (row: any) => this.resync(row) },
    { label: "Delete", icon: "delete", color: "warn", onClick: (row: any) => this.remove(row) },
  ];

  constructor(
    private toastr: ToastrService,
    private api: AiAdminService,
    private ingestionSocket: IngestionSocketService
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.cleanupSubscriptions();
  }

  private cleanupSubscriptions(): void {
    this.planSocketSub?.unsubscribe();
    this.ingestionSocketSub?.unsubscribe();
  }

  load(): void {
    this.isLoading = true;
    this.api.listDocuments().subscribe({
      next: (docs) => {
        this.documents = (docs || []).map((d, i) => ({ 
          ...d, 
          index: i + 1,
          moduleFeature: `${d.module} › ${d.feature}` 
        }));
        this.isLoading = false;
      },
      error: () => {
        this.toastr.error("Could not load documents.", "Error");
        this.isLoading = false;
      },
    });
  }

  // ── Slide-out control ────────────────────────────────────────────────────────
  openUpload(): void {
    this.job = null;
    this.plan = null;
    this.planning = false;
    this.confirming = false;
    this.uploadRows = [];
    this.documentsFormArray.clear();
    this.showUpload = true;
  }

  closeUpload(): void {
    if (this.running) return; // don't tear down a live ingestion
    this.cleanupSubscriptions();
    this.showUpload = false;
    this.job = null;
    this.plan = null;
    this.planning = false;
    this.confirming = false;
    this.uploadRows = [];
    this.documentsFormArray.clear();
  }

  get running(): boolean {
    return this.planning || this.confirming || (!!this.job && this.job.status === "RUNNING");
  }

  private pendingRows(): FormGroup[] {
    return this.documentsFormArray.controls.filter(
      (g) => g.get("file")?.value && g.get("status")?.value === "PENDING"
    );
  }

  // ══════════════════════════════════════════════════════════════════════════
  // CHUNK VIEWER & MODAL
  // ══════════════════════════════════════════════════════════════════════════

  /** Toggle chunk viewer expansion for a document (exclusive - collapses others) */
  toggleChunkViewer(doc: any): void {
    const docId = doc.docId || doc.id;
    if (this.expandedDocIds.has(docId)) {
      // Collapse if already expanded
      this.expandedDocIds.delete(docId);
    } else {
      // Clear all and expand only this one
      this.expandedDocIds.clear();
      this.expandedDocIds.add(docId);
    }
  }

  /** Check if a document's chunk viewer is expanded */
  isExpanded(doc: any): boolean {
    const docId = doc.docId || doc.id;
    return this.expandedDocIds.has(docId);
  }

  /** Open chunk detail modal */
  onViewChunk(chunk: ChunkSummaryDto, docId: string): void {
    this.selectedChunk = chunk;
    this.selectedChunkDocId = docId;
    this.chunkModalOpen = true;
  }

  /** Handle chunk deletion from viewer */
  onDeleteChunk(chunk: ChunkSummaryDto, docId: string): void {
    // Open modal with chunk, then delete from there
    this.selectedChunk = chunk;
    this.selectedChunkDocId = docId;
    this.chunkModalOpen = true;
  }

  /** Close the chunk modal */
  closeChunkModal(): void {
    this.chunkModalOpen = false;
    this.selectedChunk = null;
    this.selectedChunkDocId = null;
  }

  /** Handle chunk update from modal */
  onChunkUpdated(chunkId: string): void {
    this.toastr.success("Chunk updated and re-embedded successfully", "Success");
    // Optionally refresh the document list to update chunk counts
  }

  /** Handle chunk deletion from modal */
  onChunkDeleted(chunkId: string): void {
    this.toastr.success("Chunk deleted successfully", "Success");
    this.closeChunkModal();
    // Refresh documents to update chunk counts
    this.load();
    // Close expanded viewer if the doc has no more chunks
    if (this.selectedChunkDocId) {
      this.expandedDocIds.delete(this.selectedChunkDocId);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // TWO-PHASE INGESTION FLOW
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * PLAN phase: Analyze files without embedding.
   * Shows what will be embedded vs skipped vs removed.
   * Triggered by "Ingest X Documents" button.
   */
  startPlan(): void {
    const rows = this.pendingRows();
    if (!rows.length || this.planning) return;

    const entries = rows.map((g) => ({
      file: g.get("file")?.value as File,
      docType: g.get("docType")?.value
    }));
    this.uploadRows = rows;
    this.planning = true;
    rows.forEach((g) => g.patchValue({ status: "ANALYZING", message: "Analyzing...", percent: 0 }));

    console.log("[Documents] Starting plan phase for", entries.length, "file(s)");

    this.api.planIngestion(entries).subscribe({
      next: (plan: IngestionPlanResponse) => {
        console.log("[Documents] Plan received:", plan.planId);
        this.planning = false;
        this.plan = plan;
        this.applyPlanToRows(plan);
        
        // Summary toast
        if (plan.chunksToEmbed === 0 && plan.chunksToRemove === 0) {
          this.toastr.info("All documents are unchanged. Nothing to ingest.", "Analysis complete");
        } else {
          const msg = `${plan.chunksToEmbed} chunk(s) to embed, ${plan.chunksToSkip} unchanged`;
          this.toastr.success(msg, "Analysis complete — click Proceed to continue");
        }
      },
      error: (e) => {
        console.error("[Documents] Plan failed:", e);
        this.planning = false;
        rows.forEach((g) => g.patchValue({ status: "PENDING", message: "" }));
        this.toastr.error(e?.error?.message || "Analysis failed.", "Plan error", { timeOut: 8000 });
      },
    });
  }

  /**
   * Apply plan results to form rows for display.
   */
  private applyPlanToRows(plan: IngestionPlanResponse): void {
    console.log("[Documents] Applying plan to", plan.documents.length, "rows");
    
    plan.documents.forEach((docPlan, i) => {
      const row = this.uploadRows[i];
      if (!row) return;

      let status: string;
      let message: string;
      
      switch (docPlan.status) {
        case "NEW":
          status = "PLAN_NEW";
          message = `New: ${docPlan.chunksToEmbed} chunk(s) to embed`;
          break;
        case "EXISTS_WITH_CHANGES":
          status = "PLAN_CHANGED";
          message = `${docPlan.chunksToEmbed} to embed, ${docPlan.chunksToSkip} skip, ${docPlan.chunksToRemove} remove`;
          break;
        case "UNCHANGED":
          status = "PLAN_UNCHANGED";
          message = "Unchanged - will be skipped";
          break;
        case "PARSE_ERROR":
          status = "PLAN_ERROR";
          message = docPlan.message;
          break;
        default:
          status = "PENDING";
          message = "";
      }

      console.log(`[Documents] Row ${i}: ${docPlan.fileName} -> ${status}`);
      row.patchValue({ 
        status, 
        message,
        planData: docPlan  // Store full plan data for expansion
      }, { emitEvent: false });
    });
  }

  /**
   * CONFIRM phase: Execute the plan - only embed what's needed.
   * Triggered by "Proceed" button after plan is ready.
   * Uses WebSocket for real-time progress updates (no polling!).
   */
  confirmIngestion(): void {
    if (!this.plan || this.confirming) return;

    // Check if there's anything to do
    if (this.plan.chunksToEmbed === 0 && this.plan.chunksToRemove === 0) {
      this.toastr.info("Nothing to ingest - all documents are unchanged.", "Skipped");
      return;
    }

    this.confirming = true;
    console.log("[Documents] Starting confirm phase for plan:", this.plan.planId);
    
    // Update rows that will be processed
    this.uploadRows.forEach((row) => {
      const status = row.get("status")?.value;
      if (status === "PLAN_NEW" || status === "PLAN_CHANGED") {
        row.patchValue({ status: "QUEUED", message: "Queued for embedding...", percent: 0 });
      }
    });

    this.api.confirmIngestion(this.plan.planId).subscribe({
      next: (job: IngestionJob) => {
        console.log("[Documents] Job started:", job.jobId);
        this.confirming = false;
        this.job = job;
        this.applyJob(job);
        
        // Subscribe to WebSocket for real-time progress (no polling!)
        this.listenToIngestion(job.jobId);
      },
      error: (e) => {
        console.error("[Documents] Confirm failed:", e);
        this.confirming = false;
        this.toastr.error(e?.error?.message || "Ingestion failed.", "Error", { timeOut: 8000 });
        
        // Reset rows to plan status
        this.uploadRows.forEach((row) => {
          const status = row.get("status")?.value;
          if (status === "QUEUED") {
            // Restore to previous plan status
            const planData = row.get("planData")?.value;
            if (planData) {
              const newStatus = planData.status === "NEW" ? "PLAN_NEW" : "PLAN_CHANGED";
              row.patchValue({ status: newStatus, message: "" });
            }
          }
        });
      },
    });
  }

  /**
   * Subscribe to WebSocket for ingestion progress.
   * This replaces the old polling mechanism entirely.
   */
  private listenToIngestion(jobId: string): void {
    this.ingestionSocketSub?.unsubscribe();
    
    console.log("[Documents] Subscribing to ingestion WebSocket for job:", jobId);

    this.ingestionSocketSub = this.ingestionSocket.watch(jobId).subscribe({
      next: (job) => {
        console.log("[Documents] WebSocket update:", job.status, `(${job.filesDone}/${job.filesTotal})`);
        this.applyJob(job);
      },
      error: (e) => {
        console.error("[Documents] WebSocket error:", e);
        // On WebSocket error, the observable completes. 
        // The job might have finished before we could connect.
        // Try one final fetch to get the terminal state.
        this.fetchFinalJobState(jobId);
      },
      complete: () => {
        console.log("[Documents] WebSocket subscription completed (job terminal)");
      }
    });
  }

  /**
   * Fallback: fetch job state if WebSocket misses the terminal state.
   */
  private fetchFinalJobState(jobId: string): void {
    console.log("[Documents] Fetching final job state via REST...");
    this.api.getIngestionJob(jobId).subscribe({
      next: (job) => this.applyJob(job),
      error: () => console.error("[Documents] Could not fetch final job state"),
    });
  }

  /**
   * Legacy direct upload - redirects to two-phase flow.
   * Kept for backward compatibility with shared table component.
   */
  startIngestion(): void {
    this.startPlan();
  }

  /** Writes a job snapshot onto the form rows + overall bar. Idempotent. */
  private applyJob(job: IngestionJob): void {
    if (!job) return;
    const wasRunning = !this.job || this.job.status === "RUNNING";
    this.job = job;

    // Map job documents to rows - need to find matching rows since unchanged docs aren't in job
    let jobDocIndex = 0;
    this.uploadRows.forEach((row) => {
      const rowStatus = row.get("status")?.value;
      // Only process rows that were sent for embedding
      if (rowStatus === "QUEUED" || rowStatus === "PROCESSING" || rowStatus === "PARSING" ||
          rowStatus === "EMBEDDING" || rowStatus === "COMMITTED" || rowStatus === "FAILED") {
        const jobDoc = job.documents?.[jobDocIndex];
        if (jobDoc) {
          row.patchValue(
            {
              status: jobDoc.status,
              message: jobDoc.message,
              percent: jobDoc.percent,
              chunksDone: jobDoc.chunksDone,
              chunksTotal: jobDoc.chunksTotal,
            },
            { emitEvent: false }
          );
          jobDocIndex++;
        }
      }
    });

    // Handle terminal state
    if (job.status !== "RUNNING" && wasRunning) {
      console.log("[Documents] Job reached terminal state:", job.status);
      
      const committed = (job.documents || []).filter((d) => d.status === "COMMITTED").length;
      const skipped = this.plan ? this.plan.unchangedDocuments : 0;
      
      if (job.status === "COMPLETED") {
        const savedTokens = this.plan?.estimatedTokensSaved || 0;
        const savedMsg = savedTokens > 0 ? ` (~${savedTokens.toLocaleString()} tokens saved)` : "";
        this.toastr.success(
          `${committed} embedded, ${skipped} skipped${savedMsg}`,
          "Ingestion complete"
        );
      } else if (job.status === "COMPLETED_WITH_ERRORS") {
        this.toastr.warning(
          `${committed}/${job.filesTotal} file(s) ingested — see per-file status.`,
          "Ingestion finished with errors"
        );
      } else {
        this.toastr.error(
          "All files failed to ingest. Check the logs for details.",
          "Ingestion failed"
        );
      }
      
      // Refresh document list to show newly ingested docs
      this.load();
    }
  }

  // ── Row actions ──────────────────────────────────────────────────────────────
  viewSections(row: any): void {
    this.toggleChunkViewer(row);
  }

  resync(row: any): void {
    this.toastr.info(`Re-sync queued for ${row.fileName}. Plan → confirm → embed → commit.`, "Re-sync");
  }

  remove(row: any): void {
    this.deleteConfirmDoc = row;
  }

  cancelDelete(): void {
    this.deleteConfirmDoc = null;
  }

  confirmDeleteDoc(): void {
    if (!this.deleteConfirmDoc || this.deletingDoc) return;
    
    this.deletingDoc = true;
    const docId = this.deleteConfirmDoc.docId || this.deleteConfirmDoc.id;
    const fileName = this.deleteConfirmDoc.fileName;
    
    this.api.deleteDocument(docId).subscribe({
      next: (res: DeleteResponse) => {
        this.deletingDoc = false;
        this.deleteConfirmDoc = null;
        this.toastr.success(res.message, "Document deleted");
        this.expandedDocIds.delete(docId);
        this.load();
      },
      error: (e) => {
        this.deletingDoc = false;
        this.toastr.error(e?.error?.message || "Failed to delete document", "Error");
      },
    });
  }

  // ── Plan-related helpers for template ────────────────────────────────────────
  get hasPlan(): boolean {
    return !!this.plan;
  }

  get canConfirm(): boolean {
    return !!this.plan && (this.plan.chunksToEmbed > 0 || this.plan.chunksToRemove > 0);
  }

  get planSummary(): string {
    if (!this.plan) return "";
    return `${this.plan.newDocuments} new, ${this.plan.existingWithChanges} changed, ${this.plan.unchangedDocuments} unchanged`;
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────
  trackByDoc(index: number, doc: any): string {
    return doc.docId || doc.id || index.toString();
  }

  getBadgeClass(status: string): string {
    switch (status?.toUpperCase()) {
      case "INDEXED":
      case "ACTIVE":
        return "bg-emerald-100 text-emerald-700";
      case "PRODUCT":
        return "bg-purple-100 text-purple-700";
      case "CLIENT":
        return "bg-blue-100 text-blue-700";
      default:
        return "bg-gray-100 text-gray-500";
    }
  }
}
