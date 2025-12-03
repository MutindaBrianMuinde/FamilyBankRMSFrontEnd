import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { MaintainSrcLocationComponent } from './pages/maintain-src-location/maintain-src-location.component';
import { AddSrcLocationComponent } from './pages/add-src-location/add-src-location.component';


const routes: Routes =[
  {path: '', component:  AddSrcLocationComponent},
  {path: 'view', component:  MaintainSrcLocationComponent},
]

@NgModule({
 imports: [RouterModule.forChild(routes)],
   exports: [RouterModule]
})
export class MaintainSrcLocationRoutingModule { }
