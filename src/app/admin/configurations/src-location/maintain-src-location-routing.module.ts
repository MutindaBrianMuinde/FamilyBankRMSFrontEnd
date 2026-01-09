import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { MaintainSrcLocationComponent } from './pages/maintain-src-location/maintain-src-location.component';
import { AddSrcLocationComponent } from './pages/add-src-location/add-src-location.component';
import { ApiSrcLocationComponent } from './pages/api-src-location/api-src-location.component';
import { ReusableSrcLocationComponent } from './pages/reusable-src-location/reusable-src-location.component';


const routes: Routes =[
  {path: 'add', component:  AddSrcLocationComponent},
  {path: 'view', component:  MaintainSrcLocationComponent},
  {path: 'api-src-location', component: ApiSrcLocationComponent},
  {path: 'src-location', component: ReusableSrcLocationComponent}
]

@NgModule({
 imports: [RouterModule.forChild(routes)],
   exports: [RouterModule]
})
export class MaintainSrcLocationRoutingModule { }
