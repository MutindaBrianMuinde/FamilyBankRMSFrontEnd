import { NgModule } from "@angular/core";
import { SettlementRoutingModule } from "./settlement-routing.module";
import { SettlementDashboardComponent } from "./settlement/settlement-dashboard/settlement-dashboard.component";

@NgModule({
    declarations: [
        SettlementDashboardComponent,
        
        
    ],
    imports: [
        SettlementRoutingModule
    ]
})
export class SettlementModule { }
