import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { MaintainGfrConfigurationComponent } from './pages/maintain-gfr-configuration/maintain-gfr-configuration.component';
import { AddGfrConfigurationComponent } from './pages/add-gfr-configuration/add-gfr-configuration.component';
import { ViewGfrConfigurationComponent } from './pages/view-gfr-configuration/view-gfr-configuration.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { AuthGuard } from 'src/app/core/guard/auth.guard';
const Permissions = PermissionsReference;
const routes: Routes = [
  { path: '',
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.CREATE_GLOBAL_FILE_READER,
      Permissions.EDIT_GLOBAL_FILE_READER,
    ]},
    component:  AddGfrConfigurationComponent},
  { 
    path: 'view',
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.VIEW_GLOBAL_FILE_READER,
      Permissions.EDIT_GLOBAL_FILE_READER,
      Permissions.CREATE_GLOBAL_FILE_READER,
      Permissions.DELETE_GLOBAL_FILE_READER,
      Permissions.REJECT_GLOBAL_FILE_READER,
      Permissions.APPROVE_GLOBAL_FILE_READER
    ]},
    component:  MaintainGfrConfigurationComponent
  },
  { path: 'view-details/:gpcId',
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.VIEW_GLOBAL_FILE_READER,
    ]},
    component: ViewGfrConfigurationComponent},
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class GlobalFilesReaderRoutingModule { }
