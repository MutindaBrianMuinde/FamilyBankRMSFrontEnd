import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { AccessPolicyRoutingModule } from './access-policy-routing.module';
import { ViewAccessPoliciesComponent } from './pages/view-access-policies/view-access-policies.component';
import { ManageAccessPolicyComponent } from './pages/manage-access-policy/manage-access-policy.component';
import { ReactiveFormsModule } from '@angular/forms';
import { MaterialModule } from 'src/app/shared/material.module';
import { DynamicTablesComponent } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { NgxMatSelectSearchModule } from 'ngx-mat-select-search';
import { ViewAccessPolicyProfileComponent } from './pages/view-access-policy-profile/view-access-policy-profile.component';
import { SharedModule } from 'src/app/shared/shared.module';

@NgModule({
  declarations: [
    ViewAccessPoliciesComponent,
    ManageAccessPolicyComponent,
    ViewAccessPolicyProfileComponent
  ],
  imports: [
    SharedModule,
    CommonModule,
    AccessPolicyRoutingModule,
    ReactiveFormsModule,
    MaterialModule,
    ComponentsModule,
    NgxMatSelectSearchModule
  ]
})
export class AccessPolicyModule { }
