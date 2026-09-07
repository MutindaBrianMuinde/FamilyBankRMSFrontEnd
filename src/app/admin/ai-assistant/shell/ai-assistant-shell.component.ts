import { Component } from "@angular/core";
import { Router } from "@angular/router";

interface NavItem {
  label: string;
  sub: string;
  path: string;
  icon: string;
  /** ingest-time / destructive area (amber) vs query-time / safe area (green) */
  tone?: "destructive" | "safe";
}

interface NavGroup {
  title?: string;
  items: NavItem[];
}

@Component({
  selector: "app-ai-assistant-shell",
  templateUrl: "./ai-assistant-shell.component.html",
  styleUrls: ["./ai-assistant-shell.component.scss"],
  standalone: false,
})
export class AiAssistantShellComponent {
  constructor(private router: Router) {}

  /** flat list for the mobile <select> fallback */
  get flatItems(): NavItem[] {
    return this.groups.flatMap((g) => g.items);
  }

  goTo(path: string): void {
    this.router.navigate(["/admin/ai-assistant", path]);
  }

  get currentPath(): string {
    const seg = this.router.url.split("?")[0].split("/").pop() ?? "overview";
    return seg;
  }

  groups: NavGroup[] = [
    {
      items: [{ label: "Overview", sub: "Health & status", path: "overview", icon: "grid" }],
    },
    {
      title: "Knowledge base",
      items: [
        { label: "Documents", sub: "Product & client KB", path: "documents", icon: "file-text" },
        { label: "Chunking strategies", sub: "Named & reusable", path: "chunking-strategy", icon: "scissors", tone: "destructive" },
      ],
    },
    {
      title: "Configuration",
      items: [
        { label: "Models", sub: "Chat & embedding", path: "models", icon: "cpu" },
        { label: "RAG profiles", sub: "Build & activate", path: "rag-profiles", icon: "box", tone: "safe" },
        { label: "Tool registry", sub: "Agent tools & canvas", path: "tool-registry", icon: "tool" },
        { label: "Behaviour", sub: "Query-time tuning", path: "behaviour", icon: "sliders", tone: "safe" },
      ],
    },
    {
      title: "Testing",
      items: [
        { label: "Retrieval playground", sub: "Score inspection", path: "retrieval-playground", icon: "search" },
        { label: "Golden set", sub: "Recall & MRR", path: "golden-set", icon: "target" },
      ],
    },
    {
      title: "Insights",
      items: [
        { label: "Conversations", sub: "Answers & ratings", path: "conversations", icon: "message-square" },
        { label: "Unanswered questions", sub: "KB backlog", path: "unanswered", icon: "help-circle" },
        { label: "Usage & cost", sub: "Tokens & spend", path: "usage-cost", icon: "dollar-sign" },
      ],
    },
    {
      items: [{ label: "Audit log", sub: "Change history", path: "audit-log", icon: "shield" }],
    },
  ];
}
