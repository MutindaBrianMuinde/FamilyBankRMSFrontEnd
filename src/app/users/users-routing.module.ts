import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";
import { ReconciliationDashboardComponent } from "./reconciliation/reconciliation-dashboard/reconciliation-dashboard.component";
import { ViewReconComponent } from "./reconciliation/view-recon/view-recon.component";

const routes: Routes = [
    {
        path: "reconciliation-dashboard",
        component: ReconciliationDashboardComponent,
    },
    {
      path: "view-recon",
      component: ViewReconComponent,
    }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class UsersRoutingModule {}
