import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { MaintainSrcLocationComponent } from './pages/maintain-src-location/maintain-src-location.component';
import { AddSrcLocationComponent } from './pages/add-src-location/add-src-location.component';
import { ReusableSrcLocationComponent } from './pages/reusable-src-location/reusable-src-location.component';
import { ViewsourcesComponent } from './pages/viewsources/viewsources.component';


// const routes: Routes =[
//   {path: '', component:  MaintainSrcLocationComponent},
//   {path: 'add', component:  AddSrcLocationComponent},
//   {path: 'view', component:  ViewsourcesComponent},
//   {path: 'src-location', component: ReusableSrcLocationComponent}
// ]

const routes: Routes = [
  {
    path: 'file-sources',
    children: [
      { path: '', component: MaintainSrcLocationComponent },
      { path: 'add', component: AddSrcLocationComponent },
      { path: 'add/:id', component: AddSrcLocationComponent }, 
      { path: 'view/:id', component: ViewsourcesComponent },
      { path: 'src-location', component: ReusableSrcLocationComponent }
    ]
  },
]

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class MaintainSrcLocationRoutingModule { }
