
import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { Page404Component } from "../../authentication/page404/page404.component";
import { AuditingComponent } from "./auditing/components/auditing/auditing.component";
import { LandingComponent } from "src/app/layout/recon-main-dashboard/landing/landing.component";
import { SystemMonitoringComponent } from "./system-monitoring/system-monitoring.component";
import { AddHttumConfigComponent } from "./httum-configurations/add-httum-config/add-httum-config.component";
import { HttumConfigComponent } from "./httum-configurations/httum-config/httum-config.component";
import { HttumRecordsComponent } from "./httum-records/httum-records/httum-records.component";
import { AddHttumRecordsComponent } from "./httum-records/dialogs/add-httum-records/add-httum-records.component";
import { ViewHttumConfigComponent } from "./httum-configurations/view-httum-config/view-httum-config.component";
import { ViewHttumRecordsComponent } from "./httum-records/view-httum-records/view-httum-records.component";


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
    path: 'httum-config',
    children: [
      { path: '', component: HttumConfigComponent },
      { path: 'add', component: AddHttumConfigComponent },
      { path: 'view/:id', component: ViewHttumConfigComponent }
    ]
  },
  { path: 'httum-config/:mode/:id', 
    component: AddHttumConfigComponent,
    data: {
      title: 'Edit HTTUM Configuration'
    }
  },
  {
    path: 'httum-records', 
    children: [
      { path: '', component: HttumRecordsComponent },
      { path: 'add', component: AddHttumRecordsComponent },
      { path: 'view/:id', component: ViewHttumRecordsComponent }
    ]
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