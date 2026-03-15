import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { BranchesConfigsComponent } from './settlement-configs/branches/branches-configs/branches-configs.component';
import { RateMaintenanceConfigsComponent } from './settlement-configs/rate-maintenance/rate-maintenance-configs/rate-maintenance-configs.component';
import { RatesConfigurationsComponent } from './settlement-configs/rate-configs/rates-configurations/rates-configurations.component';
import { TariffsConfigurationsComponent } from './settlement-configs/tariffs/tariffs-configurations/tariffs-configurations.component';
import { GlConfigurationsComponent } from './settlement-configs/gl-configs/gl-configurations/gl-configurations.component';

const routes: Routes = [

{
  path: 'branches',
  children: [
    { path: '', component: BranchesConfigsComponent },
  ]

},

{
  path: 'tariff-configs',
  children: [
    { path: '', component: TariffsConfigurationsComponent },
  ]

},
{
  path: 'gl-configs',
  children: [
    { path: '', component: GlConfigurationsComponent },
  ]

},
{
  path: 'rate-maintenance',
  children: [
    { path: '', component: RateMaintenanceConfigsComponent },
  ]

},
{
  path: 'rate-configs',
  children: [
    { path: '', component: RatesConfigurationsComponent },
  ]

},



];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class SettlementsRoutingModule { }
