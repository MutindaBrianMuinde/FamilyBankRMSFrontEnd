import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AccessPolicyRoutingModule } from './access-policy-routing.module';
import { ViewAccessPoliciesComponent } from './pages/view-access-policies/view-access-policies.component';
import { ManageAccessPolicyComponent } from './pages/manage-access-policy/manage-access-policy.component';
import { ReactiveFormsModule } from '@angular/forms';
import { MaterialModule } from 'src/app/shared/material.module';


@NgModule({
  declarations: [
    ViewAccessPoliciesComponent,
    ManageAccessPolicyComponent
  ],
  imports: [
    CommonModule,
    AccessPolicyRoutingModule,
    ReactiveFormsModule,
    MaterialModule
  ]
})
export class AccessPolicyModule { }
