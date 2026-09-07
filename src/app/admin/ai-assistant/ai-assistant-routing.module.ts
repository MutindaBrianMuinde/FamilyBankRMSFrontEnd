import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { AiAssistantShellComponent } from "./shell/ai-assistant-shell.component";
import { OverviewComponent } from "./pages/overview/overview.component";
import { DocumentsComponent } from "./pages/documents/documents.component";
import { IndexProfilesComponent } from "./pages/index-profiles/index-profiles.component";
import { ModelsComponent } from "./pages/models/models.component";
import { BehaviourComponent } from "./pages/behaviour/behaviour.component";
import { ChunkPreviewComponent } from "./pages/chunk-preview/chunk-preview.component";
import { ChunkingStrategiesComponent } from "./pages/chunking-strategies/chunking-strategies.component";
import { RagProfilesComponent } from "./pages/rag-profiles/rag-profiles.component";
import { RetrievalPlaygroundComponent } from "./pages/retrieval-playground/retrieval-playground.component";
import { GoldenSetComponent } from "./pages/golden-set/golden-set.component";
import { ConversationsComponent } from "./pages/conversations/conversations.component";
import { UnansweredComponent } from "./pages/unanswered/unanswered.component";
import { UsageCostComponent } from "./pages/usage-cost/usage-cost.component";
import { AuditLogComponent } from "./pages/audit-log/audit-log.component";
import { ToolRegistryComponent } from "./pages/tool-registry/tool-registry.component";

const routes: Routes = [
  {
    path: "",
    component: AiAssistantShellComponent,
    children: [
      { path: "", redirectTo: "overview", pathMatch: "full" },
      { path: "overview", component: OverviewComponent },
      { path: "documents", component: DocumentsComponent },
      { path: "index-profiles", component: IndexProfilesComponent },
      { path: "models", component: ModelsComponent },
      { path: "behaviour", component: BehaviourComponent },
      { path: "chunking-strategy", component: ChunkingStrategiesComponent },
      { path: "chunk-preview", component: ChunkPreviewComponent },
      { path: "rag-profiles", component: RagProfilesComponent },
      { path: "tool-registry", component: ToolRegistryComponent },
      { path: "retrieval-playground", component: RetrievalPlaygroundComponent },
      { path: "golden-set", component: GoldenSetComponent },
      { path: "conversations", component: ConversationsComponent },
      { path: "unanswered", component: UnansweredComponent },
      { path: "usage-cost", component: UsageCostComponent },
      { path: "audit-log", component: AuditLogComponent },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AiAssistantRoutingModule {}
