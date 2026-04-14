import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ViewAccessPoliciesComponent } from './pages/view-access-policies/view-access-policies.component';
import { ManageAccessPolicyComponent } from './pages/manage-access-policy/manage-access-policy.component';
import { ViewAccessPolicyProfileComponent } from './pages/view-access-policy-profile/view-access-policy-profile.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { AuthGuard } from 'src/app/core/guard/auth.guard';


const Permissions = PermissionsReference;
const routes: Routes = [
  {
    path: '',
    component: ViewAccessPoliciesComponent,
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.CREATE_POLICY,
      Permissions.VIEW_POLICY, 
      Permissions.EDIT_POLICY,
      Permissions.DELETE_POLICY,
      Permissions.APPROVE_POLICY,
      Permissions.REJECT_POLICY  
    
    ] },
  },

  {
    path: 'view',
    component: ViewAccessPoliciesComponent,

    canActivate: [AuthGuard],
    data: { permissions: [
    Permissions.VIEW_POLICY,]},
  },

  {
    path: 'view-access-policy',
    component: ViewAccessPolicyProfileComponent,
    canActivate: [AuthGuard],
    data: { permissions: [
    Permissions.VIEW_POLICY,]},
  },

  {
    path: 'manage-access-policy',
    component: ManageAccessPolicyComponent,
    canActivate: [AuthGuard],
    data: { permissions: [
    Permissions.CREATE_POLICY,
    Permissions.EDIT_POLICY
  ] },
  },
  {
    path: '**',
    redirectTo: 'view'
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AccessPolicyRoutingModule { }
