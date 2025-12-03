import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MaintainSrcLocationComponent } from './pages/maintain-src-location/maintain-src-location.component';
import { AddSrcLocationComponent } from './pages/add-src-location/add-src-location.component';
import { MaintainSrcLocationRoutingModule } from './maintain-src-location-routing.module';



@NgModule({
  declarations: [
    MaintainSrcLocationComponent,
    AddSrcLocationComponent
  ],
  imports: [
    CommonModule,
    MaintainSrcLocationRoutingModule


  ]
})
export class MaintainSrcLocationModule { }
