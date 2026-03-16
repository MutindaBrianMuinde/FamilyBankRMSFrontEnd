import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedModule } from 'src/app/shared/shared.module';


import { SettlementsRoutingModule } from './settlements-routing.module';
import {BranchesConfigsComponent } from './settlement-configs/branches/branches-configs/branches-configs.component';
import { RateMaintenanceConfigsComponent } from './settlement-configs/rate-maintenance/rate-maintenance-configs/rate-maintenance-configs.component';
import { RatesConfigurationsComponent } from './settlement-configs/rate-configs/rates-configurations/rates-configurations.component';
import { GlConfigurationsComponent } from './settlement-configs/gl-configs/gl-configurations/gl-configurations.component';
import { TariffsConfigurationsComponent } from './settlement-configs/tariffs/tariffs-configurations/tariffs-configurations.component';
import { ComponentsModule } from 'src/app/shared/components/components.module';
// import { MatSelectModule } from '@angular/material/select';


@NgModule({
  declarations: [
    BranchesConfigsComponent,
    RatesConfigurationsComponent,
    GlConfigurationsComponent,
    RateMaintenanceConfigsComponent,
    TariffsConfigurationsComponent


  ],
  imports: [
    CommonModule,
    SettlementsRoutingModule,
    SharedModule,
    ComponentsModule
  ]
})
export class SettlementsModule { }
