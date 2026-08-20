import { NgModule } from "@angular/core";
import { Routes, RouterModule } from "@angular/router";
import { Page404Component } from "./authentication/page404/page404.component";
import { AuthGuard } from "./core/guard/auth.guard";
import { AuthLayoutComponent } from "./layout/app-layout/auth-layout/auth-layout.component";
import { MainLayoutComponent } from "./layout/app-layout/main-layout/main-layout.component";
import { ChangePasswordComponent } from "./admin/users/pages/change-password/change-password.component";
import { MainDashboardComponent } from "./layout/app-layout/main-layout/main-dashboard/main-dashboard.component";
import { Page403Component } from "./authentication/page403/page403.component";
const routes: Routes = [
  {
    path: "",
    component: MainLayoutComponent,
    canActivate: [AuthGuard],
    children: [
      { path: "", redirectTo: "/authentication/signin", pathMatch: "full" },
      {
        path: "admin",
        canActivate: [AuthGuard],
        loadChildren: () =>
          import("./admin/admin.module").then((m) => m.AdminModule),
      },
      {
        path: "users", 
        loadChildren: () =>
          import("./users/users.module").then((m) => m.UsersModule),
      },
      // {
      //   path: "settlements", 
      //   loadChildren: () =>
      //     import("./settlements/settlement.module").then((m) => m.SettlementModule),
      // },
    ],
  },
  {
    path: "authentication",
    component: AuthLayoutComponent,
    loadChildren: () =>
      import("./authentication/authentication.module").then(
        (m) => m.AuthenticationModule
      ),
  },
  // {
  //   path: "users",
  //   component: AuthLayoutComponent,
  //   loadChildren: () =>
  //     import("./users/users.module").then((m) => m.UsersModule),
  // },
  {
    path: "change-password",
    component: ChangePasswordComponent,
    canActivate: [AuthGuard],
  },
  {
    path: "recon-dashboard",
    component: MainDashboardComponent,
    canActivate: [AuthGuard],
    loadChildren: () =>
      import("./layout/recon-main-dashboard/recon-main-dashboard.module").then(
        (m) => m.ReconMainDashboardModule
      ),
  },
  { path: 'unauthorized', component: Page403Component, canActivate: [AuthGuard] },
  // Wildcard: any unknown page. Guarded so unauthenticated users are sent to the
  // Auth Page instead of seeing the 404 page.
  { path: "**", component: Page404Component, canActivate: [AuthGuard] },
];
@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule],
})
export class AppRoutingModule {}
