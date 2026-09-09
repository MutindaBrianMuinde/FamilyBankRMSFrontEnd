import { NgModule } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { DragDropModule } from "@angular/cdk/drag-drop";

import { SharedModule } from "src/app/shared/shared.module";
import { ComponentsModule } from "src/app/shared/components/components.module";

import { DatabridgeRoutingModule } from "./databridge-routing.module";

// Pages
import { DataSourcesComponent } from "./pages/data-sources/data-sources.component";
import { HostedQueriesComponent } from "./pages/hosted-queries/hosted-queries.component";
import { SchedulerComponent } from "./pages/scheduler/scheduler.component";
import { GlSourceMappingComponent } from "./pages/gl-source-mapping/gl-source-mapping.component";

// Dialogs - DB Stub
import { DbStubDialogComponent } from "./dialogs/db-stub-dialog/db-stub-dialog.component";
// Dialogs - SFTP Stub
import { SftpStubDialogComponent } from "./dialogs/sftp-stub-dialog/sftp-stub-dialog.component";
// Dialogs - Email Stub
import { EmailStubDialogComponent } from "./dialogs/email-stub-dialog/email-stub-dialog.component";
// Dialogs - API Stub
import { ApiStubDialogComponent } from "./dialogs/api-stub-dialog/api-stub-dialog.component";
// Dialogs - Query Editor
import { QueryEditorDialogComponent } from "./dialogs/query-editor-dialog/query-editor-dialog.component";
// Dialogs - Scheduler
import { AddSchedulerDialogComponent } from "./dialogs/add-scheduler-dialog/add-scheduler-dialog.component";
// Dialogs - GL Mapping
import { AddGlMappingDialogComponent } from "./dialogs/add-gl-mapping-dialog/add-gl-mapping-dialog.component";

import { SchedulerFormComponent } from "./pages/scheduler-form/scheduler-form.component";

@NgModule({
  declarations: [
    DataSourcesComponent,
    HostedQueriesComponent,
    SchedulerComponent,
    SchedulerFormComponent,
    GlSourceMappingComponent,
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
