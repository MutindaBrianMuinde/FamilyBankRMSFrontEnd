
import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { Page404Component } from "../../authentication/page404/page404.component";
import { AuditingComponent } from "./auditing/components/auditing/auditing.component";
import { SystemMonitoringComponent } from "./system-monitoring/system-monitoring.component";
import { AddHttumConfigComponent } from "./httum-configurations/add-httum-config/add-httum-config.component";
import { HttumConfigComponent } from "./httum-configurations/httum-config/httum-config.component";
import { HttumRecordsComponent } from "./httum-records/httum-records/httum-records.component";
import { AddHttumRecordsComponent } from "./httum-records/dialogs/add-httum-records/add-httum-records.component";
import { ViewHttumConfigComponent } from "./httum-configurations/view-httum-config/view-httum-config.component";
import { ViewHttumRecordsComponent } from "./httum-records/view-httum-records/view-httum-records.component";
import { AuthGuard } from "src/app/core/guard/auth.guard";
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ReconMainDashboardComponent } from "src/app/dashboard/recon-main-dashboard/recon-main-dashboard/recon-main-dashboard.component";

const Permissions = PermissionsReference;

const routes: Routes = [
  {
    path: "",
    component: ReconMainDashboardComponent,
    pathMatch: "full",
  },
  {
    path: "audit-trail",
    component: AuditingComponent,
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.VIEW_AUDIT_TRAIL] },

  },
  {
    path: "monitoring",
    component: SystemMonitoringComponent,
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.VIEW_SYSTEM_HEALTH] },


  },
  {
    path: 'upload-file-config',
    canActivate: [AuthGuard],
    data: { permissions: 
      [
        Permissions.CREATE_HTTUM_CONFIGURATION,
        Permissions.EDIT_HTTUM_CONFIGURATION,
        Permissions.VIEW_HTTUM_CONFIGURATION,
        Permissions.DELETE_HTTUM_CONFIGURATION,
        Permissions.APPROVE_HTTUM_CONFIGURATION
      ] 
    },
    children: [
      { 
        path: '',
        data: { permissions: 
          [
            Permissions.CREATE_HTTUM_CONFIGURATION,
            Permissions.EDIT_HTTUM_CONFIGURATION,
            Permissions.VIEW_HTTUM_CONFIGURATION,
            Permissions.DELETE_HTTUM_CONFIGURATION,
            Permissions.APPROVE_HTTUM_CONFIGURATION
          ] 
        },
        component: HttumConfigComponent 
      },
      { 
        path: 'add',
        canActivate: [AuthGuard], 
        data: { permissions: 
          [
            Permissions.CREATE_HTTUM_CONFIGURATION,
          ] 
        },
        component: AddHttumConfigComponent 
      },
      { 
        path: 'view/:id',
        canActivate: [AuthGuard],
        data: { permissions: 
          [
            Permissions.VIEW_HTTUM_CONFIGURATION 
          ]
        }, 
        component: ViewHttumConfigComponent 
      }
    ]
  },
  {
    path: 'upload-file-config/:mode/:id',
    component: AddHttumConfigComponent,
    data: {permissions: 
      [
        Permissions.EDIT_HTTUM_CONFIGURATION
      ] 
    }
  },
  {
    path: 'upload-file-records',
    canActivate: [AuthGuard],
    data: { permissions: 
      [
        Permissions.APPROVE_HTTUM,
        Permissions.POST_HTTUM
      ] 
    },
    children: [
      { 
        path: '',
        data: { permissions: 
          [
            Permissions.APPROVE_HTTUM,
            Permissions.POST_HTTUM
          ] 
        }, 
        component: HttumRecordsComponent },
      { path: 'add', component: AddHttumRecordsComponent },
      { path: 'view/:id', component: ViewHttumRecordsComponent }
    ]
  },
  {
    path: 'upload-file-records/:mode/:id',
    component: AddHttumRecordsComponent,
    data: {
      title: 'Edit Upload File Records'
    }
  },

  { path: "**", component: Page404Component },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DashboardRoutingModule { }