
import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { Page404Component } from "../../authentication/page404/page404.component";
import { AuditingComponent } from "./auditing/components/auditing/auditing.component";
import { LandingComponent } from "src/app/layout/recon-main-dashboard/landing/landing.component";
import { SystemMonitoringComponent } from "./system-monitoring/system-monitoring.component";
import { AirtimeReconComponent } from "./airtime/airtime-recon/airtime-recon.component";
import { HttumRecordsComponent } from "../dashboard/httum-records/httum-records/httum-records.component";
import { AddHttumConfigComponent } from "../dashboard/httum-records/add-httum-config/add-httum-config.component";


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
  {
      path: 'httum-records',
      children: [
        { path: '', component: HttumRecordsComponent },
        { path: 'add', component: AddHttumConfigComponent },
        { path: ':mode/:id', component: AddHttumConfigComponent },
      ]
    },

  { path: "**", component: Page404Component },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DashboardRoutingModule { }