import { Component, OnInit } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import {
  AiAdminService,
  CompositeToolSummary,
  CompositeToolDto,
} from "../../services/ai-admin.service";

/**
 * Tool Registry Page (Phase 3).
 *
 * All tool building happens on the visual canvas. This page lists the saved
 * canvas-authored tools and launches the full-screen canvas to create/edit them.
 */
@Component({
  selector: "app-tool-registry",
  templateUrl: "./tool-registry.component.html",
  standalone: false,
})
export class ToolRegistryComponent implements OnInit {
  // Composite (canvas-authored) tools
  compositeTools: CompositeToolSummary[] = [];
  loadingComposites = true;

  // Full-screen canvas modal
  showCanvas = false;
  canvasEditTool: CompositeToolDto | null = null;

  // Delete confirmation
  showCompositeDeleteConfirm = false;
  deletingComposite: CompositeToolSummary | null = null;

  constructor(private toastr: ToastrService, private api: AiAdminService) {}

  ngOnInit(): void {
    this.loadComposites();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Data
  // ══════════════════════════════════════════════════════════════════════════

  loadComposites(): void {
    this.loadingComposites = true;
    this.api.listCompositeTools().subscribe({
      next: (res) => {
        this.compositeTools = res.tools || [];
        this.loadingComposites = false;
      },
      error: () => {
        this.loadingComposites = false;
      },
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Canvas
  // ══════════════════════════════════════════════════════════════════════════

  /** Launch the full-screen canvas to create a new tool. */
  openCanvas(): void {
    this.canvasEditTool = null;
    this.showCanvas = true;
  }

  /** Launch the canvas to edit an existing tool. */
  editComposite(summary: CompositeToolSummary): void {
    this.api.getCompositeToolById(summary.id).subscribe({
      next: (dto) => {
        this.canvasEditTool = dto;
        this.showCanvas = true;
      },
      error: () => this.toastr.error("Could not load the tool.", "Error"),
    });
  }

  closeCanvas(): void {
    this.showCanvas = false;
    this.canvasEditTool = null;
  }

  onCanvasSaved(_dto: CompositeToolDto): void {
    this.loadComposites();
  }

  // ══════════════════════════════════════════════════════════════════════════
  // Toggle / delete
  // ══════════════════════════════════════════════════════════════════════════

  toggleComposite(tool: CompositeToolSummary): void {
    const next = !tool.enabled;
    this.api.toggleCompositeToolEnabled(tool.id, next).subscribe({
      next: () => {
        tool.enabled = next;
        this.toastr.success(`Tool ${next ? "enabled" : "disabled"}.`, "Success");
      },
      error: () => this.toastr.error("Could not toggle tool.", "Error"),
    });
  }

  confirmDeleteComposite(tool: CompositeToolSummary): void {
    this.deletingComposite = tool;
    this.showCompositeDeleteConfirm = true;
  }

  cancelDeleteComposite(): void {
    this.deletingComposite = null;
    this.showCompositeDeleteConfirm = false;
  }

  deleteComposite(): void {
    if (!this.deletingComposite) return;
    this.api.deleteCompositeTool(this.deletingComposite.id).subscribe({
      next: () => {
        this.toastr.success("Tool deleted.", "Success");
        this.showCompositeDeleteConfirm = false;
        this.deletingComposite = null;
        this.loadComposites();
      },
      error: () => this.toastr.error("Could not delete tool.", "Error"),
    });
  }
}
