import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Routes } from '@angular/router';
import { MaintainSrcLocationComponent } from './pages/maintain-src-location/maintain-src-location.component';
import { AddSrcLocationComponent } from './pages/add-src-location/add-src-location.component';
import { ReusableSrcLocationComponent } from './pages/reusable-src-location/reusable-src-location.component';
import { ViewsourcesComponent } from './pages/viewsources/viewsources.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { AuthGuard } from 'src/app/core/guard/auth.guard';
const Permissions = PermissionsReference;

// const routes: Routes =[
//   {path: '', component:  MaintainSrcLocationComponent},
//   {path: 'add', component:  AddSrcLocationComponent},
//   {path: 'view', component:  ViewsourcesComponent},
//   {path: 'src-location', component: ReusableSrcLocationComponent}
// ]

const routes: Routes = [
  {
    path: 'file-sources',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FILE_SOURCE,
        Permissions.VIEW_FILE_SOURCE,
        Permissions.EDIT_FILE_SOURCE,
        Permissions.DELETE_FILE_SOURCE,
        Permissions.APPROVE_FILE_SOURCE,
        Permissions.REJECT_FILE_SOURCE,
        Permissions.DOWNLOAD_FILE_SOURCE
      ]
    },
    children: [
      { path: '', 
        component: MaintainSrcLocationComponent },
      { path: 'add', 
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.CREATE_FILE_SOURCE] }, 
        component: AddSrcLocationComponent 
      },
      { path: 'add/:id', 
        canActivate: [AuthGuard], 
        data: { permissions: [Permissions.EDIT_FILE_SOURCE] },
        component: AddSrcLocationComponent
      },
      { path: 'view/:id', 
        canActivate: [AuthGuard], 
        data: { permissions: [Permissions.VIEW_FILE_SOURCE] }, 
        component: ViewsourcesComponent
      },
      { path: 'src-location', canActivate: [AuthGuard], data: { permissions: [Permissions.VIEW_FILE_SOURCE] }, component: ReusableSrcLocationComponent }
    ]
  },
]

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class MaintainSrcLocationRoutingModule { }
