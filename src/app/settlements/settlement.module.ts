import { NgModule } from "@angular/core";
import { SettlementRoutingModule } from "./settlement-routing.module";
import { SettlementDashboardComponent } from "./settlement/settlement-dashboard/settlement-dashboard.component";
import { BranchesConfigsComponent } from "../users/settlement/settlement-configs/branches/branches-configs/branches-configs.component";
import { ViewBranchesComponent } from "../users/settlement/settlement-configs/branches/view-branches/view-branches.component";

@NgModule({
    declarations: [
        SettlementDashboardComponent,
        BranchesConfigsComponent,
        ViewBranchesComponent,
        
        
    ],
    imports: [
        SettlementRoutingModule
    ]
})
export class SettlementModule { }
