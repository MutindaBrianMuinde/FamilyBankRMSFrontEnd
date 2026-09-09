import { NgModule } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { DragDropModule } from "@angular/cdk/drag-drop";

import { SharedModule } from "src/app/shared/shared.module";
import { ComponentsModule } from "src/app/shared/components/components.module";

import { DatabridgeRoutingModule } from "./databridge-routing.module";

// ── Pages ─────────────────────────────────────────────────────────────────────
import { DataSourcesComponent } from "./pages/data-sources/data-sources.component";
import { IngestionProfilesComponent } from "./pages/ingestion-profiles/ingestion-profiles.component";
import { IngestionProfileFormComponent } from "./pages/ingestion-profile-form/ingestion-profile-form.component";
import { SchedulerComponent } from "./pages/scheduler/scheduler.component";
import { SchedulerFormComponent } from "./pages/scheduler-form/scheduler-form.component";
import { GlSourceMappingComponent } from "./pages/gl-source-mapping/gl-source-mapping.component";

// ── Dialogs ───────────────────────────────────────────────────────────────────
import { DbStubDialogComponent } from "./dialogs/db-stub-dialog/db-stub-dialog.component";
import { SftpStubDialogComponent } from "./dialogs/sftp-stub-dialog/sftp-stub-dialog.component";
import { EmailStubDialogComponent } from "./dialogs/email-stub-dialog/email-stub-dialog.component";
import { ApiStubDialogComponent } from "./dialogs/api-stub-dialog/api-stub-dialog.component";
import { QueryEditorDialogComponent } from "./dialogs/query-editor-dialog/query-editor-dialog.component";
import { AddSchedulerDialogComponent } from "./dialogs/add-scheduler-dialog/add-scheduler-dialog.component";
import { AddGlMappingDialogComponent } from "./dialogs/add-gl-mapping-dialog/add-gl-mapping-dialog.component";

@NgModule({
  declarations: [
    // Pages
    DataSourcesComponent,
    IngestionProfilesComponent,
    IngestionProfileFormComponent,
    SchedulerComponent,
    SchedulerFormComponent,
    GlSourceMappingComponent,
    // Dialogs
    DbStubDialogComponent,
    SftpStubDialogComponent,
    EmailStubDialogComponent,
    ApiStubDialogComponent,
    QueryEditorDialogComponent,
    AddSchedulerDialogComponent,
    AddGlMappingDialogComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DragDropModule,
    SharedModule,
    ComponentsModule,
    DatabridgeRoutingModule,
  ],
})
export class DatabridgeModule {}
