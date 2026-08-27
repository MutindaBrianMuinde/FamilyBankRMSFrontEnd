import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";

const routes: Routes = [
  {
    path: "dashboard",
    loadChildren: () =>
      import("./dashboard/dashboard.module").then(
        (m) => m.AdminDashboardModule,
      ),
  },
  {
    path: "roles",
    loadChildren: () =>
      import("./roles/roles.module").then((m) => m.RolesModule),
  },
  {
    path: "user-accounts",
    loadChildren: () =>
      import("./users/users.module").then((m) => m.UsersModule),
  },
  {
    path: "configurations",
    loadChildren: () =>
      import("./configurations/configurations.module").then(
        (m) => m.ConfigurationsModule,
      ),
  },

  //Access Policy Module
  {
    path: "access-policies",
    loadChildren: () =>
      import("./access-policy/access-policy.module").then(
        (m) => m.AccessPolicyModule,
      ),
  },

  // DataBridge — Data Extraction, Staging & ETL Framework
  {
    path: "databridge",
    loadChildren: () =>
      import("./databridge/databridge.module").then((m) => m.DatabridgeModule),
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule {}
