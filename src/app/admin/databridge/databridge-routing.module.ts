import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { DataSourcesComponent } from "./pages/data-sources/data-sources.component";
import { IngestionProfilesComponent } from "./pages/ingestion-profiles/ingestion-profiles.component";
import { IngestionProfileFormComponent } from "./pages/ingestion-profile-form/ingestion-profile-form.component";
import { SchedulerComponent } from "./pages/scheduler/scheduler.component";
import { SchedulerFormComponent } from "./pages/scheduler-form/scheduler-form.component";
import { GlSourceMappingComponent } from "./pages/gl-source-mapping/gl-source-mapping.component";

const routes: Routes = [
  { path: "", redirectTo: "data-sources", pathMatch: "full" },
  { path: "data-sources", component: DataSourcesComponent },
  { path: "ingestion-profiles", component: IngestionProfilesComponent },
  // New profile routes with type in URL
  {
    path: "ingestion-profiles/new/:profileType",
    component: IngestionProfileFormComponent,
  },
  // Legacy redirect
  {
    path: "ingestion-profiles/new",
    redirectTo: "ingestion-profiles/new/sql-query",
    pathMatch: "full",
  },
  {
    path: "ingestion-profiles/:id/edit",
    component: IngestionProfileFormComponent,
  },
  {
    path: "hosted-queries",
    redirectTo: "ingestion-profiles",
    pathMatch: "full",
  },
  { path: "gl-source-mapping", component: GlSourceMappingComponent },
  { path: "scheduler", component: SchedulerComponent },
  { path: "scheduler/new", component: SchedulerFormComponent },
  { path: "scheduler/:id/edit", component: SchedulerFormComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DatabridgeRoutingModule {}
