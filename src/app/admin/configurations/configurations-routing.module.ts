import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { ConfigurationsComponent } from "./pages/configurations/configurations.component";
import { ReconFilesManagementComponent } from "./pages/recon-files-management/recon-files-management.component";
import { ReconFileConfigurationComponent } from "./pages/recon-file-configuration/recon-file-configuration.component";
import { ReconManagementComponent } from "./pages/recon-management/recon-management.component";

const routes: Routes = [
  {
    path: "atm-configurations",
    component: ConfigurationsComponent,
  },
  {
    path: "recon-files-management",
    component: ReconFilesManagementComponent,
  },
  {
    path: "file-configuration",
    component: ReconFileConfigurationComponent,
  },
  {
    path: "recon_management",
    component: ReconManagementComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationsRoutingModule {}
