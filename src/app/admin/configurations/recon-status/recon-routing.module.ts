import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { AddStatusConditionsComponent } from './pages/add-status-conditions/add-status-conditions.component';
import { ReconStatusComponent } from './pages/recon-status/recon-status.component';
import { ViewReconStatusComponent } from './pages/view-recon-status/view-recon-status.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { AuthGuard } from 'src/app/core/guard/auth.guard';
const Permissions = PermissionsReference;

const routes: Routes = [

  {
    path: 'recon-configurations',
    canActivate: [AuthGuard],
    data: { permissions: [
      Permissions.CREATE_STATUS_CLASSIFICATION,
      Permissions.VIEW_STATUS_CLASSIFICATION,
      Permissions.EDIT_STATUS_CLASSIFICATION,
      Permissions.DELETE_STATUS_CLASSIFICATION,
      Permissions.RESTORE_STATUS_CLASSIFICATION,
      Permissions.APPROVE_STATUS_CLASSIFICATION,
      Permissions.DEACTIVATE_STATUS_CLASSIFICATION
    ]},
    children: [
      { path: '', component: ReconStatusComponent },
      { path: 'add',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.CREATE_STATUS_CLASSIFICATION] },
        component: AddStatusConditionsComponent },
      // { path: 'edit/:id', component: AddMatchingConfigurationComponent },
      { path: 'view/:id',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.VIEW_STATUS_CLASSIFICATION] },
        component: ViewReconStatusComponent } // ✅ put view here
    ]
  },
  {
    path: 'recon-configurations/:mode/:id',
    canActivate: [AuthGuard],
    component: AddStatusConditionsComponent,
    data: {
      title: 'Edit/View Status Configuration',
      permissions: [
        Permissions.EDIT_STATUS_CLASSIFICATION,
      ]
    }
  },
]

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ReconRoutingModule { }
