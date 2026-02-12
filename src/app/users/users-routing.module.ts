import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";
import { ReconciliationDashboardComponent } from "./reconciliation/reconciliation-dashboard/reconciliation-dashboard.component";
import { ViewReconComponent } from "./reconciliation/view-recon/view-recon.component";
import { ManualTriggersComponent } from "./manual-triggers/manual-triggers/manual-triggers.component";
import { InitiateReconComponent } from "./manual-triggers/initiate-recon/initiate-recon.component";
import { RollbackComponent } from "./rollback/rollback.component";
import { TransactionsLookupComponent } from "./manual-triggers/transactions-lookup/transactions-lookup.component";
import { GlReconAnalyticsComponent } from "./reconciliation/gl-recon-analytics/gl-recon-analytics.component";
import { ViewRollbackComponent } from "./rollback/view-rollback/view-rollback.component";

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
  {
    path: "rollback",
    children: [
      { path: '', component: RollbackComponent },
      { path: 'view/:id', component: ViewRollbackComponent },
    ],
  },
   {
    path: "transactions-lookup",
    component: TransactionsLookupComponent,
  },
  {
    path: 'gl-recon',
    component:  GlReconAnalyticsComponent
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class UsersRoutingModule {}
