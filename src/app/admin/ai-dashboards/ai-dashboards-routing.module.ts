import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ManageDashboardsComponent } from './pages/manage-dashboards/manage-dashboards.component';

const routes: Routes = [
  { path: '', component: ManageDashboardsComponent },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class AiDashboardsRoutingModule {}
