import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MaintainGfrConfigurationComponent } from './pages/maintain-gfr-configuration/maintain-gfr-configuration.component';
import { AddGfrConfigurationComponent } from './pages/add-gfr-configuration/add-gfr-configuration.component';
 
const routes: Routes = [
  { path: '', component:  AddGfrConfigurationComponent},
  { path: 'view', component:  MaintainGfrConfigurationComponent},
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class GlobalFilesReaderRoutingModule { }
