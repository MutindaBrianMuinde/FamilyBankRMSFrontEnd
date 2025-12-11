import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { AddStatusConditionsComponent } from './pages/add-status-conditions/add-status-conditions.component';
import { ReconStatusComponent } from './pages/recon-status/recon-status.component';



const routes: Routes =[
  {path: '', component:  AddStatusConditionsComponent},
  {path: 'view', component:  ReconStatusComponent},
]

@NgModule({
 imports: [RouterModule.forChild(routes)],
   exports: [RouterModule]
})
export class ReconRoutingModule { }
