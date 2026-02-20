import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ViewAccessPoliciesComponent } from './pages/view-access-policies/view-access-policies.component';
import { ManageAccessPolicyComponent } from './pages/manage-access-policy/manage-access-policy.component';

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
