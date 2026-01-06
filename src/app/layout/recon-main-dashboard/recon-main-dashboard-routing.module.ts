import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReconMainDashboardComponent } from './recon-main-dashboard/recon-main-dashboard.component';
import { IntermidiateDashboardComponent } from './intermidiate-dashboard/intermidiate-dashboard.component';
import { NgChartsModule } from 'ng2-charts';


const routes: Routes = [
  {
    path: 'home', component: ReconMainDashboardComponent,
  },
  {
    path: 'home/dashboard-home', component: IntermidiateDashboardComponent,
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReconMainDashboardRoutingModule { }
