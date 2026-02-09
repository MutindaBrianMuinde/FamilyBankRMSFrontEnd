import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { AddStatusConditionsComponent } from './pages/add-status-conditions/add-status-conditions.component';
import { ReconStatusComponent } from './pages/recon-status/recon-status.component';
import { ViewReconStatusComponent } from './pages/view-recon-status/view-recon-status.component';



const routes: Routes = [
  { path: 'recon-configurations/add', component: AddStatusConditionsComponent },

  {
    path: 'recon-configurations',
    children: [
      { path: '', component: ReconStatusComponent },
      { path: 'add', component: AddStatusConditionsComponent },
      // { path: 'edit/:id', component: AddMatchingConfigurationComponent },
      { path: 'view/:id', component: ViewReconStatusComponent } // ✅ put view here
    ]
  },
  {
    path: 'recon-configurations/:mode/:id',
    component: AddStatusConditionsComponent,
    data: {
      title: 'Edit/View Status Configuration'
    }
  },
  { path: 'recon-configurations', component: ReconStatusComponent },
]

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReconRoutingModule { }
