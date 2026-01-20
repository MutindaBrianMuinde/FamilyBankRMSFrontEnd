import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";
import { ReconciliationDashboardComponent } from "./reconciliation/reconciliation-dashboard/reconciliation-dashboard.component";
import { ViewReconComponent } from "./reconciliation/view-recon/view-recon.component";
import { ManualTriggersComponent } from "./manual-triggers/manual-triggers/manual-triggers.component";
import { InitiateReconComponent } from "./manual-triggers/initiate-recon/initiate-recon.component";

const routes: Routes = [
  {
    path: "reconciliation-dashboard",
    component: ReconciliationDashboardComponent,
  },
  {
    path: "view-recon",
    component: ViewReconComponent,
  },
  {
    path: "manual-triggers",
    component: ManualTriggersComponent,
  },
  {
    path: "initiate-recon",
    component: InitiateReconComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class UsersRoutingModule {}
