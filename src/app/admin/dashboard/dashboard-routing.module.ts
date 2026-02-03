
import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { Page404Component } from "../../authentication/page404/page404.component";
import { AuditingComponent } from "./auditing/components/auditing/auditing.component";
import { LandingComponent } from "src/app/layout/recon-main-dashboard/landing/landing.component";
import { SystemMonitoringComponent } from "./system-monitoring/system-monitoring.component";
import { AirtimeReconComponent } from "./airtime/airtime-recon/airtime-recon.component";
import { AddHttumConfigComponent } from "./httum-configurations/add-httum-config/add-httum-config.component";
import { HttumConfigComponent } from "./httum-configurations/httum-config/httum-config.component";
import { HttumRecordsComponent } from "./httum-records/httum-records/httum-records.component";
import { AddHttumRecordsComponent } from "./httum-records/dialogs/add-httum-records/add-httum-records.component";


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
    path: 'httum-config', 
    component: HttumConfigComponent,
  },
  {
    path: 'httum-config/add', 
    component: AddHttumConfigComponent,
  },
  { path: 'httum-config/:mode/:id', 
    component: AddHttumConfigComponent,
    data: {
      title: 'Edit/View HTTUM Configuration'
    }
  },
  {
    path: 'httum-records', 
    component: HttumRecordsComponent,
  },
  { path: 'httum-records/:mode/:id', 
    component: AddHttumRecordsComponent,
    data: {
      title: 'Edit/View HTTUM Records'
    }
  },

  { path: "**", component: Page404Component },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DashboardRoutingModule { }