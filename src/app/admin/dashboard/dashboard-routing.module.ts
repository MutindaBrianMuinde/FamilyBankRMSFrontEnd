
import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { Page404Component } from "../../authentication/page404/page404.component";
import { AuditingComponent } from "./auditing/components/auditing/auditing.component";
import { LandingComponent } from "src/app/layout/recon-main-dashboard/landing/landing.component";
import { SystemMonitoringComponent } from "./system-monitoring/system-monitoring.component";
import { AirtimeReconComponent } from "./airtime/airtime-recon/airtime-recon.component";


const routes: Routes = [
  {
    path: "",
    component: LandingComponent,
    pathMatch: "full",
  },
  {
    path: "audit-trail",
    component: AuditingComponent,
  },  
  {
    path: "monitoring",
    component: SystemMonitoringComponent,
  },
  {
    path: "airtime-recon",
    component: AirtimeReconComponent,
  },


  { path: "**", component: Page404Component },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DashboardRoutingModule { }