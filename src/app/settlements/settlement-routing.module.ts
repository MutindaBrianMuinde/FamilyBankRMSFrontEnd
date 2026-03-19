import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { SettlementDashboardComponent } from "./settlement/settlement-dashboard/settlement-dashboard.component";
import { AuthGuard } from "../core/guard/auth.guard";

const routes: Routes = [
    {
        path: 'settlement-dashboard',
        canActivate: [AuthGuard],
        component: SettlementDashboardComponent
    }
]
@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SettlementRoutingModule {}