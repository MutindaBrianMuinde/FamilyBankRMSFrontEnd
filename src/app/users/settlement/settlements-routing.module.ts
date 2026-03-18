import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BranchesConfigsComponent } from './settlement-configs/branches/branches-configs/branches-configs.component';
import { RateMaintenanceConfigsComponent } from './settlement-configs/rate-maintenance/rate-maintenance-configs/rate-maintenance-configs.component';
import { RatesConfigurationsComponent } from './settlement-configs/rate-configs/rates-configurations/rates-configurations.component';
import { TariffsConfigurationsComponent } from './settlement-configs/tariffs/tariffs-configurations/tariffs-configurations.component';
import { GlConfigurationsComponent } from './settlement-configs/gl-configs/gl-configurations/gl-configurations.component';
import { AddRateConfigsComponent } from './settlement-configs/rate-configs/add-rate-configs/add-rate-configs.component';
import { AddRateMaintenanceComponent } from './settlement-configs/rate-maintenance/add-rate-maintenance/add-rate-maintenance.component';
import { AddBranchesComponent } from './settlement-configs/branches/add-branches/add-branches.component';
import { ViewGlConfigsComponent} from './settlement-configs/gl-configs/view-gl-configs/view-gl-configs.component';
import { AddGlConfigsComponent } from './settlement-configs/gl-configs/add-gl-configs/add-gl-configs.component';
import { ViewRateConfigsComponent } from './settlement-configs/rate-configs/view-rate-configs/view-rate-configs.component';
import { AddTariffComponent } from './settlement-configs/tariffs/add-tariff/add-tariff.component';
import { SettlementDashboardComponent } from './settlement/settlement-dashboard/settlement-dashboard.component';



const routes: Routes = [

{
  path: 'branches',
  children: [
    { path: '', component: BranchesConfigsComponent },
    { path: 'configure', component: AddBranchesComponent },
  ]

  },

  {
    path: 'tariff-configs',
    children: [
      { path: '', component: TariffsConfigurationsComponent },
      { path: 'add-tariff', component: AddTariffComponent }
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
    path: 'rate-maintenance',
    children: [
      { path: '', component: RateMaintenanceConfigsComponent },
      { path: 'configure', component: AddRateMaintenanceComponent },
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
