import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AccessPolicyRoutingModule } from './access-policy-routing.module';
import { ViewAccessPoliciesComponent } from './pages/view-access-policies/view-access-policies.component';
import { ManageAccessPolicyComponent } from './pages/manage-access-policy/manage-access-policy.component';


@NgModule({
  declarations: [
    ViewAccessPoliciesComponent,
    ManageAccessPolicyComponent
  ],
  imports: [
    CommonModule,
    AccessPolicyRoutingModule
  ]
})
export class AccessPolicyModule { }
