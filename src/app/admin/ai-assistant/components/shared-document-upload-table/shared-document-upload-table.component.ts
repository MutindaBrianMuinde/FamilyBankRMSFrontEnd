import { Component, EventEmitter, Input, Output, ViewChild, ElementRef } from "@angular/core";
import { FormArray, FormBuilder, FormGroup, Validators } from "@angular/forms";
import { DocumentPlan } from "../../services/ai-admin.service";

export interface DocTypeOption {
  value: string;
  label: string;
}

/**
 * Reusable bulk-upload table with PLAN/CONFIRM flow support.
 * 
 * Each selected file becomes a row in a {@link FormArray} the parent owns. Per row the admin can:
 *   - change the document <b>type</b> (classification) — User Guide or Technical,
 *   - see plan analysis results (new/changed/unchanged/error),
 *   - expand to see chunk-level details for changed documents,
 *   - watch live ingestion progress during the confirm phase.
 *
 * All uploaded documents go to the Client KB (source = CLIENT); Product KB documents
 * come from classpath/Git, not the upload flow.
 * 
 * Two-phase flow:
 * 1. User selects files → "Ingest X Documents" button triggers `analyzeRequested`
 * 2. After plan completes → "Proceed" button triggers `confirmRequested`
 */
@Component({
  selector: "app-shared-document-upload-table",
  templateUrl: "./shared-document-upload-table.component.html",
  styleUrls: ["./shared-document-upload-table.component.scss"],
  standalone: false,
})
export class SharedDocumentUploadTableComponent {
  @Input() documentsFormArray!: FormArray;
  @Input() acceptedExtensions: string[] = [".md", ".markdown", ".txt"];
  @Input() maxFileSizeMB = 10;
  @Input() disabled = false;
  /** Document type options (classification for retrieval filtering) */
  @Input() docTypeOptions: DocTypeOption[] = [
    { value: "user_guide", label: "User Guide" },
    { value: "technical", label: "Technical" },
  ];
  /** Default doc type applied to every newly added row. */
  @Input() defaultDocType = "user_guide";
  /** The active ingestion job (from the parent). When set, the select/ingest
   *  buttons hide because the parent's job-tracking section is now on screen. */
  @Input() job: any = null;
  /** Plan response (from parent) - triggers plan status display */
  @Input() plan: any = null;
  /** True if plan phase is in progress (analyzing) */
  @Input() planning = false;
  /** True if confirm phase is in progress */
  @Input() confirming = false;

  /** Legacy event - triggers plan phase (kept for backward compatibility) */
  @Output() uploadRequested = new EventEmitter<void>();
  /** Emitted when user clicks "Ingest X Documents" to start the PLAN phase */
  @Output() analyzeRequested = new EventEmitter<void>();
  /** Emitted when user clicks "Proceed" to start the CONFIRM phase */
  @Output() confirmRequested = new EventEmitter<void>();
  @Output() filesAdded = new EventEmitter<{ file: File; index: number }[]>();
  @Output() documentRemoved = new EventEmitter<number>();

  @ViewChild("fileInput") fileInput!: ElementRef<HTMLInputElement>;

  validationErrors: string[] = [];
  dragOver = false;
  /** Track which rows have their chunk details expanded */
  expandedRows = new Set<number>();

  constructor(private fb: FormBuilder) {}

  get acceptString(): string {
    return this.acceptedExtensions.join(",");
  }

  /** Rows that have not been sent for ingestion yet (still eligible for upload). */
  get pendingEntries(): { file: File; index: number }[] {
    const result: { file: File; index: number }[] = [];
    for (let i = 0; i < this.documentsFormArray.length; i++) {
      const group = this.documentsFormArray.at(i);
      const status = group.get("status")?.value;
      if (group.get("file")?.value && (!status || status === "PENDING")) {
        result.push({ file: group.get("file")?.value, index: i });
      }
    }
    return result;
  }

  get hasPending(): boolean {
    return this.pendingEntries.length > 0;
  }

  get pendingCount(): number {
    return this.pendingEntries.length;
  }

  /** True while any row is mid-analysis or mid-ingestion — used to lock editing. */
  get busy(): boolean {
    return this.planning || this.confirming || this.documentsFormArray.controls.some((c) =>
      ["ANALYZING", "QUEUED", "PARSING", "EMBEDDING", "PROCESSING"].includes(c.get("status")?.value)
    );
  }

  /** True if a plan has been created and has documents to process */
  get hasPlanReady(): boolean {
    return !!this.plan && (this.plan.chunksToEmbed > 0 || this.plan.chunksToRemove > 0);
  }

  /** Count of documents that will be processed (new + changed) */
  get documentsToProcess(): number {
    if (!this.plan) return 0;
    return this.plan.newDocuments + this.plan.existingWithChanges;
  }

  /** Total document count in the table */
  get totalDocuments(): number {
    return this.documentsFormArray.length;
  }

  // ── Selection ───────────────────────────────────────────────────────────────
  triggerFileInput(): void {
    if (!this.disabled) this.fileInput.nativeElement.click();
  }

  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) this.addFiles(Array.from(input.files));
    input.value = "";
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver = false;
    if (this.disabled) return;
    if (event.dataTransfer?.files) this.addFiles(Array.from(event.dataTransfer.files));
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled) this.dragOver = true;
  }

  onDragLeave(): void {
    this.dragOver = false;
  }

  private addFiles(files: File[]): void {
    this.validationErrors = [];
    const existing = new Set(
      this.documentsFormArray.controls.map((c) => {
        const f: File = c.get("file")?.value;
        return f ? f.name + f.size : "";
      })
    );

    const added: { file: File; index: number }[] = [];
    for (const file of files) {
      if (existing.has(file.name + file.size)) continue;
      const error = this.validateFile(file);
      if (error) {
        this.validationErrors.push(`${file.name}: ${error}`);
        continue;
      }
      this.documentsFormArray.push(this.createRow(file));
      added.push({ file, index: this.documentsFormArray.length - 1 });
    }
    if (added.length) this.filesAdded.emit(added);
  }

  private validateFile(file: File): string | null {
    const ext = "." + (file.name.split(".").pop()?.toLowerCase() || "");
    if (!this.acceptedExtensions.includes(ext)) {
      return `Invalid type "${ext}". Accepted: ${this.acceptedExtensions.join(", ")}`;
    }
    if (file.size > this.maxFileSizeMB * 1024 * 1024) {
      return `Exceeds ${this.maxFileSizeMB}MB limit`;
    }
    return null;
  }

  private createRow(file: File): FormGroup {
    return this.fb.group({
      file: [file, Validators.required],
      docType: [this.defaultDocType, Validators.required],
      // Status: PENDING | ANALYZING | PLAN_NEW | PLAN_CHANGED | PLAN_UNCHANGED | PLAN_ERROR |
      //         QUEUED | PROCESSING | EMBEDDING | COMMITTED | FAILED | UNSUPPORTED
      status: ["PENDING"],
      message: [""],
      percent: [0],
      chunksDone: [0],
      chunksTotal: [0],
      planData: [null],  // Stores DocumentPlan for expansion
    });
  }

  removeDocument(index: number): void {
    this.documentsFormArray.removeAt(index);
    this.expandedRows.delete(index);
    this.documentRemoved.emit(index);
  }

  /** Called when "Ingest X Documents" is clicked - triggers plan phase */
  requestAnalyze(): void {
    if (this.hasPending && !this.busy) {
      this.analyzeRequested.emit();
      this.uploadRequested.emit(); // backward compatibility
    }
  }

  /** Called when "Proceed" is clicked - triggers confirm/embed phase */
  requestConfirm(): void {
    if (this.hasPlanReady && !this.busy) {
      this.confirmRequested.emit();
    }
  }

  // ── Expansion for chunk details ─────────────────────────────────────────────
  toggleExpand(index: number): void {
    if (this.expandedRows.has(index)) {
      this.expandedRows.delete(index);
    } else {
      this.expandedRows.add(index);
    }
  }

  isExpanded(index: number): boolean {
    return this.expandedRows.has(index);
  }

  canExpand(status: string): boolean {
    return status === "PLAN_CHANGED" || status === "PLAN_NEW";
  }

  getPlanData(index: number): DocumentPlan | null {
    return this.documentsFormArray.at(index)?.get("planData")?.value || null;
  }

  // ── Presentation helpers ─────────────────────────────────────────────────────
  statusLabel(status: string): string {
    switch (status) {
      // Plan phase statuses
      case "ANALYZING": return "Analyzing...";
      case "PLAN_NEW": return "New";
      case "PLAN_CHANGED": return "Has changes";
      case "PLAN_UNCHANGED": return "Unchanged";
      case "PLAN_ERROR": return "Parse error";
      // Ingestion phase statuses
      case "COMMITTED": return "Ingested";
      case "EMBEDDING": return "Embedding";
      case "PROCESSING": return "Processing";
      case "PARSING": return "Parsing";
      case "QUEUED": return "Queued";
      case "FAILED": return "Failed";
      case "UNSUPPORTED": return "Unsupported";
      default: return "Pending";
    }
  }

  statusChipClass(status: string): string {
    switch (status) {
      // Plan phase
      case "PLAN_NEW": return "bg-blue-100 text-blue-700";
      case "PLAN_CHANGED": return "bg-amber-100 text-amber-700";
      case "PLAN_UNCHANGED": return "bg-gray-100 text-gray-500";
      case "PLAN_ERROR": return "bg-red-100 text-red-700";
      case "ANALYZING": return "bg-purple-100 text-purple-700";
      // Ingestion phase
      case "COMMITTED": return "bg-emerald-100 text-emerald-700";
      case "EMBEDDING":
      case "PROCESSING":
      case "PARSING":
      case "QUEUED": return "bg-amber-100 text-amber-700";
      case "FAILED":
      case "UNSUPPORTED": return "bg-red-100 text-red-700";
      default: return "bg-gray-100 text-gray-500";
    }
  }

  barClass(status: string): string {
    if (status === "FAILED" || status === "UNSUPPORTED" || status === "PLAN_ERROR") return "bg-red-400";
    if (status === "COMMITTED") return "bg-emerald-500";
    if (status === "PLAN_UNCHANGED") return "bg-gray-300";
    return "bg-[#00A5E4]";
  }

  isActive(status: string): boolean {
    return ["ANALYZING", "QUEUED", "PARSING", "EMBEDDING", "PROCESSING"].includes(status);
  }

  isPlanStatus(status: string): boolean {
    return status?.startsWith("PLAN_") || status === "ANALYZING";
  }

  formatFileSize(bytes: number): string {
    if (!bytes) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  chunkActionLabel(action: string): string {
    switch (action) {
      case "NEW_EMBED": return "New";
      case "RE_EMBED": return "Changed";
      case "SKIP": return "Unchanged";
      case "REMOVE": return "Removed";
      default: return action;
    }
  }

  chunkActionClass(action: string): string {
    switch (action) {
      case "NEW_EMBED": return "text-blue-600";
      case "RE_EMBED": return "text-amber-600";
      case "SKIP": return "text-gray-400";
      case "REMOVE": return "text-red-500";
      default: return "text-gray-500";
    }
  }
}
