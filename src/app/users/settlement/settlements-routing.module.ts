import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BranchesConfigsComponent } from './settlement-configs/branches/branches-configs/branches-configs.component';
import { RatesConfigurationsComponent } from './settlement-configs/rate-configs/rates-configurations/rates-configurations.component';
import { TariffsConfigurationsComponent } from './settlement-configs/tariffs/tariffs-configurations/tariffs-configurations.component';
import { GlConfigurationsComponent } from './settlement-configs/gl-configs/gl-configurations/gl-configurations.component';
import { AddRateConfigsComponent } from './settlement-configs/rate-configs/add-rate-configs/add-rate-configs.component';
import { AddBranchesComponent } from './settlement-configs/branches/add-branches/add-branches.component';
import { ViewGlConfigsComponent } from './settlement-configs/gl-configs/view-gl-configs/view-gl-configs.component';
import { AddGlConfigsComponent } from './settlement-configs/gl-configs/add-gl-configs/add-gl-configs.component';
import { ViewRateConfigsComponent } from './settlement-configs/rate-configs/view-rate-configs/view-rate-configs.component';
import { ViewBranchesComponent } from './settlement-configs/branches/view-branches/view-branches.component';
import { AddTariffComponent } from './settlement-configs/tariffs/add-tariff/add-tariff.component';
import { SettlementDashboardComponent } from './settlement/settlement-dashboard/settlement-dashboard.component';
import { ViewTariffComponent } from './settlement-configs/tariffs/view-tariff/view-tariff.component';
import { ParticipantConfigsComponent } from './settlement-configs/participants/participant-configs/participant-configs.component';
import { AddParticipantComponent } from './settlement-configs/participants/add-participant/add-participant.component';
import { ViewParticipantComponent } from './settlement-configs/participants/view-participant/view-participant.component';
import { AuthGuard } from 'src/app/core/guard/auth.guard';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
const Permissions = PermissionsReference;


const routes: Routes = [

{
  path: 'branches',
  children: [
    { path: '', component: BranchesConfigsComponent },
    { path: 'configure', 
      component: AddBranchesComponent, 
      canActivate: [AuthGuard],
        data: { permissions: [
          Permissions.CREATE_BRANCH_CONFIG,
          Permissions.EDIT_BRANCH_CONFIG,
        ]} 
      },
    { path: 'view/:id', 
      component: ViewBranchesComponent,
      canActivate: [AuthGuard],
      data: { permissions: [
        Permissions.VIEW_BRANCH_CONFIG,
      ]}  
    },
    { path: 'edit/:id', 
      component: AddBranchesComponent,
      canActivate: [AuthGuard],
      data: { permissions: [
        Permissions.EDIT_BRANCH_CONFIG,
        Permissions.APPROVE_BRANCH_CONFIG,  
        Permissions.CREATE_BRANCH_CONFIG
      ]}
    },
  ]

  },

  {
  path: 'participants',
  children: [
    { path: '', component: ParticipantConfigsComponent },
    { path: 'configure', component: AddParticipantComponent },
    { path: 'view/:id', component: ViewParticipantComponent },
    { path: 'edit/:id', component: AddParticipantComponent },
  ]
  },

  {
    path: 'tariff-configs',
    children: [
      { path: '', component: TariffsConfigurationsComponent },
      { path: 'add', component: AddTariffComponent },
      { path: 'edit/:id', component: AddTariffComponent },
      { path: 'view/:id', component: ViewTariffComponent }
    ]
  },
  {
    path: 'gl-configs',
    children: [
      { path: '', component: GlConfigurationsComponent },
      { path: 'add', component: AddGlConfigsComponent },
      { path: 'view/:id', component: ViewGlConfigsComponent },
      { path: 'edit/:id', component: AddGlConfigsComponent },
    ]

  },

  {
    path: 'rate-configs',
    children: [
      { path: '', component: RatesConfigurationsComponent },
      { path: 'configure', component: AddRateConfigsComponent },
      { path: 'view/:id', component: ViewRateConfigsComponent },
      { path: 'edit/:id', component: AddRateConfigsComponent },
    ]
  },
  {
    path: 'settlement-dashboard',
    children: [
      { path: '', component: SettlementDashboardComponent },
    ]
  }



];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class SettlementsRoutingModule { }
