import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router"; 
import { ReconManagementComponent } from "./pages/recon-management/recon-management.component";

const routes: Routes = [ 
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
