import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";

const routes: Routes = [
  {
    path: "dashboard",
    loadChildren: () =>
      import("./dashboard/dashboard.module").then(
        (m) => m.AdminDashboardModule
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
      import("./configurations/configurations.module").then((m) => m.ConfigurationsModule),
  },

  //Access Policy Module
  {
    path: 'access-policies',
    loadChildren: () =>
      import('./access-policy/access-policy.module').then(m => m.AccessPolicyModule)
  },

  // Notification Center v2 (second implementation — runs alongside existing header popup)
  {
    path: 'notification-centre',
    loadChildren: () =>
      import('./notifications-v2/notifications-v2.module').then(m => m.NotificationsV2Module)
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule { }
