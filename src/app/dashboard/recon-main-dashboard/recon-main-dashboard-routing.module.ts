import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ReconMainDashboardComponent } from './recon-main-dashboard/recon-main-dashboard.component';
import { NgChartsModule } from 'ng2-charts';


const routes: Routes = [
  {
    path: 'home', component: ReconMainDashboardComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReconMainDashboardRoutingModule { }
