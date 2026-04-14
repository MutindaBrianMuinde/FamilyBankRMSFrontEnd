import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedModule } from 'src/app/shared/shared.module';


import { SettlementsRoutingModule } from './settlements-routing.module';
import { BranchesConfigsComponent } from './settlement-configs/branches/branches-configs/branches-configs.component';
import { RatesConfigurationsComponent } from './settlement-configs/rate-configs/rates-configurations/rates-configurations.component';
import { GlConfigurationsComponent } from './settlement-configs/gl-configs/gl-configurations/gl-configurations.component';
import { AddGlConfigsComponent } from './settlement-configs/gl-configs/add-gl-configs/add-gl-configs.component';
import { ViewGlConfigsComponent } from './settlement-configs/gl-configs/view-gl-configs/view-gl-configs.component';
import { TariffsConfigurationsComponent } from './settlement-configs/tariffs/tariffs-configurations/tariffs-configurations.component';
import { ComponentsModule } from 'src/app/shared/components/components.module';

import { AddRateConfigsComponent } from './settlement-configs/rate-configs/add-rate-configs/add-rate-configs.component';
import { ViewRateConfigsComponent } from './settlement-configs/rate-configs/view-rate-configs/view-rate-configs.component';
import { AddBranchesComponent } from './settlement-configs/branches/add-branches/add-branches.component';
import { SettlementDashboardComponent } from './settlement/settlement-dashboard/settlement-dashboard.component';
import { SettlementsDashboardTableComponent } from './settlement/settlements-dashboard-table/settlements-dashboard-table.component';
import { AddTariffComponent } from './settlement-configs/tariffs/add-tariff/add-tariff.component';
import { ViewBranchesComponent } from './settlement-configs/branches/view-branches/view-branches.component';
import { MakerCheckerComponent } from './settlement-configs/tariffs/maker-checker/maker-checker.component';
import { ViewTariffComponent } from './settlement-configs/tariffs/view-tariff/view-tariff.component';
import { SettlementProfileComponent } from './settlement/settlement-profile/settlement-profile.component';
import { AddParticipantComponent } from './settlement-configs/participants/add-participant/add-participant.component';
import { ViewParticipantComponent } from './settlement-configs/participants/view-participant/view-participant.component';
import { ParticipantConfigsComponent } from './settlement-configs/participants/participant-configs/participant-configs.component';
// import { MatSelectModule } from '@angular/material/select';



@NgModule({
  declarations: [
    BranchesConfigsComponent,
    RatesConfigurationsComponent,
    GlConfigurationsComponent,
    AddGlConfigsComponent,
    ViewGlConfigsComponent,
    TariffsConfigurationsComponent,
    AddRateConfigsComponent,
    AddBranchesComponent,
    SettlementDashboardComponent,
    SettlementsDashboardTableComponent,
    AddTariffComponent,
    ViewRateConfigsComponent,
    ViewBranchesComponent,
    MakerCheckerComponent,
    ViewTariffComponent,
    SettlementProfileComponent,
    AddParticipantComponent,
    ViewParticipantComponent,
    ParticipantConfigsComponent,
  ],
  imports: [
    CommonModule,
    SettlementsRoutingModule,
    SharedModule,
    ComponentsModule
  ]
})
export class SettlementsModule { }
