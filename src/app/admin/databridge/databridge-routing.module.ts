import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";

import { DataSourcesComponent } from "./pages/data-sources/data-sources.component";
import { HostedQueriesComponent } from "./pages/hosted-queries/hosted-queries.component";
import { SchedulerComponent } from "./pages/scheduler/scheduler.component";
import { SchedulerFormComponent } from "./pages/scheduler-form/scheduler-form.component";
import { GlSourceMappingComponent } from "./pages/gl-source-mapping/gl-source-mapping.component";

const routes: Routes = [
  { path: "", redirectTo: "data-sources", pathMatch: "full" },
  { path: "data-sources", component: DataSourcesComponent },
  { path: "hosted-queries", component: HostedQueriesComponent },
  { path: "scheduler", component: SchedulerComponent },
  { path: "scheduler/new", component: SchedulerFormComponent },
  { path: "scheduler/:id/edit", component: SchedulerFormComponent },
  { path: "gl-source-mapping", component: GlSourceMappingComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DatabridgeRoutingModule {}
