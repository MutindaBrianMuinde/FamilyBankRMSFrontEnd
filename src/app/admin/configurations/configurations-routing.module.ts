import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { ReconManagementComponent } from "./pages/recon-management/recon-management.component";

const routes: Routes = [
  {
    path: "recon_management",
    component: ReconManagementComponent,
  },
  { path: 'global-files-reader', loadChildren: () => import('./global-files-reader/global-files-reader.module').then(m => m.GlobalFilesReaderModule) },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationsRoutingModule { }
