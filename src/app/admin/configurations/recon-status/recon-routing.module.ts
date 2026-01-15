import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AddStatusConditionsComponent } from './pages/add-status-conditions/add-status-conditions.component';
import { ReconStatusComponent } from './pages/recon-status/recon-status.component';

const routes: Routes = [
  {
    path: 'recon-configurations',
    component: ReconStatusComponent,
    children: [
      { path: 'add', component: AddStatusConditionsComponent },
      { path: 'edit/:id', component: AddStatusConditionsComponent },
      { path: 'view/:id', component: AddStatusConditionsComponent }
    ]
  },
  // Keep the old routes for backward compatibility if needed
  { path: 'recon-configurations/:mode/:id', redirectTo: 'recon-configurations/:mode/:id' }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReconRoutingModule { }