import { NgModule } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { RouterModule } from "@angular/router";
import { MatSelectModule } from "@angular/material/select";
import { ScrollingModule } from "@angular/cdk/scrolling";

import { ComponentsModule } from "src/app/shared/components/components.module";
import { FeatherIconsModule } from "src/app/shared/feather-icons.module";

import { AiAssistantRoutingModule } from "./ai-assistant-routing.module";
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
import { SharedDocumentUploadTableComponent } from "./components/shared-document-upload-table/shared-document-upload-table.component";
import { ChunkViewerComponent } from "./components/chunk-viewer/chunk-viewer.component";
import { ChunkDetailModalComponent } from "./components/chunk-detail-modal/chunk-detail-modal.component";
import { PreviewChunkModalComponent } from "./components/preview-chunk-modal/preview-chunk-modal.component";
import { MigrationProgressModalComponent } from "./components/migration-progress-modal/migration-progress-modal.component";
import { PipelineVisualizationComponent } from "./components/pipeline-visualization/pipeline-visualization.component";
import { ToolRegistryComponent } from "./pages/tool-registry/tool-registry.component";
import { ToolCanvasComponent } from "./components/tool-canvas/tool-canvas.component";

@NgModule({
  declarations: [
    AiAssistantShellComponent,
    SharedDocumentUploadTableComponent,
    ChunkViewerComponent,
    ChunkDetailModalComponent,
    PreviewChunkModalComponent,
    MigrationProgressModalComponent,
    PipelineVisualizationComponent,
    ToolRegistryComponent,
    ToolCanvasComponent,
    OverviewComponent,
    DocumentsComponent,
    IndexProfilesComponent,
    ModelsComponent,
    BehaviourComponent,
    ChunkPreviewComponent,
    ChunkingStrategiesComponent,
    RagProfilesComponent,
    RetrievalPlaygroundComponent,
    GoldenSetComponent,
    ConversationsComponent,
    UnansweredComponent,
    UsageCostComponent,
    AuditLogComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,
    MatSelectModule,
    ScrollingModule,
    ComponentsModule,
    FeatherIconsModule,
    AiAssistantRoutingModule,
  ],
})
export class AiAssistantModule {}
