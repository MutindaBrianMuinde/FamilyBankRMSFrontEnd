import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AddRoleComponent } from './pages/add-role/add-role.component';
import { RolesComponent } from './pages/roles/roles.component';
import { ViewRoleComponent } from './pages/view-role/view-role.component';
import { AuthGuard } from 'src/app/core/guard/auth.guard';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

const Permissions = PermissionsReference;

const routes: Routes = [
  {
    path: "add",
    component: AddRoleComponent,
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.CREATE_ROLE, Permissions.EDIT_ROLE] },
  },
   {
    path: "edit/:id",
    component: AddRoleComponent,
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.EDIT_ROLE] },

  },
  {
    path: "view",
    component: RolesComponent,
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.VIEW_ROLE] },
  },
  {
    path: "view-role/:id",
    component: ViewRoleComponent,
    canActivate: [AuthGuard],
    data: { permissions: [Permissions.VIEW_ROLE] },
  }
];


@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class RolesRoutingModule { }
