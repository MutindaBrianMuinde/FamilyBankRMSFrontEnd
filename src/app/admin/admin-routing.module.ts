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
  {
    path: "ai-assistant",
    loadChildren: () =>
      import("./ai-assistant/ai-assistant.module").then((m) => m.AiAssistantModule),
  },

  //Access Policy Module
  {
    path: 'access-policies',
    loadChildren: () => 
      import('./access-policy/access-policy.module').then(m => m.AccessPolicyModule)
  },

  // AI Dashboards (MANAGE_AI_DASHBOARDS permission)
  {
    path: 'ai-dashboards',
    loadChildren: () =>
      import('./ai-dashboards/ai-dashboards.module').then(m => m.AiDashboardsModule),
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AdminRoutingModule { }
