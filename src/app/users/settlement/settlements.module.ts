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
<<<<<<< HEAD
import { AddRateConfigsComponent } from './settlement-configs/rate-configs/add-rate-configs/add-rate-configs.component';
import { AddRateMaintenanceComponent } from './settlement-configs/rate-maintenance/add-rate-maintenance/add-rate-maintenance.component';
import { AddBranchesComponent } from './settlement-configs/branches/add-branches/add-branches.component';
// import { MatSelectModule } from '@angular/material/select';
=======
>>>>>>> feature/settlement


@NgModule({
  declarations: [
    BranchesConfigsComponent,
    RatesConfigurationsComponent,
    GlConfigurationsComponent,
    RateMaintenanceConfigsComponent,
<<<<<<< HEAD
    TariffsConfigurationsComponent,
    AddRateConfigsComponent,
    AddRateMaintenanceComponent,
    AddBranchesComponent
=======
    TariffsConfigurationsComponent
>>>>>>> feature/settlement


  ],
  imports: [
    CommonModule,
    SettlementsRoutingModule,
    SharedModule,
    ComponentsModule
  ]
})
export class SettlementsModule { }
