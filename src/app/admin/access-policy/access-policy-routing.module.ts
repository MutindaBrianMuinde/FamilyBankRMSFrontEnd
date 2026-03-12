import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ViewAccessPoliciesComponent } from './pages/view-access-policies/view-access-policies.component';
import { ManageAccessPolicyComponent } from './pages/manage-access-policy/manage-access-policy.component';
import { ViewAccessPolicyProfileComponent } from './pages/view-access-policy-profile/view-access-policy-profile.component';

const routes: Routes = [
  {
    path: '',
    component: ViewAccessPoliciesComponent
  },

  {
    path: 'view',
    component: ViewAccessPoliciesComponent
  },

  {
    path: 'view-access-policy',
    component: ViewAccessPolicyProfileComponent
  },

  {
    path: 'manage-access-policy',
    component: ManageAccessPolicyComponent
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
