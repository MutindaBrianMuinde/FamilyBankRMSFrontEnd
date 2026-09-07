import { Component, Input } from "@angular/core";
import { RagProfileDto } from "../../services/ai-admin.service";

/**
 * Phase 1: Static pipeline visualization component.
 * 
 * Renders a visual, at-a-glance representation of the configured RAG pipeline
 * derived purely from the RAG profile config — no runtime data needed.
 * 
 * Pipeline flow varies by classification category:
 *   - FAQ: Embedding → Vector Store → Brain LLM (RAG retrieval path)
 *   - Action: Tool Registry → Brain LLM (planning) → Confirmation → Execution
 *   - Web-Search: Brain LLM directly (no RAG retrieval)
 *   - Unclear: Clarifying question (no tools, no RAG)
 * 
 * Design: Clean architecture diagram readable by both technical and non-technical users.
 * The Orchestrator handles routing/classification, the Brain handles answering/planning.
 */
@Component({
  selector: "app-pipeline-visualization",
  templateUrl: "./pipeline-visualization.component.html",
  styleUrls: ["./pipeline-visualization.component.scss"],
  standalone: false,
})
export class PipelineVisualizationComponent {
  /** The RAG profile to visualize - all rendering derives from this config */
  @Input() profile: RagProfileDto | null = null;

  /** Currently selected category to show its path */
  selectedCategory: "faq" | "action" | "web-search" | "unclear" = "faq";

  /** Select a category to view its pipeline path */
  selectCategory(category: "faq" | "action" | "web-search" | "unclear"): void {
    this.selectedCategory = category;
  }
}
