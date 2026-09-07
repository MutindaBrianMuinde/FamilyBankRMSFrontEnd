import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from 'src/app/core/guard/auth.guard';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

import { MaintainFileSourcesComponent } from './file-source/pages/maintain-file-sources/maintain-file-sources.component';
import { AddFileSourceComponent } from './file-source/pages/add-file-source/add-file-source.component';
import { ViewsourcesComponent } from './file-source/pages/viewsources/viewsources.component';
import { ReusableSrcLocationComponent } from './file-source/pages/reusable-src-location/reusable-src-location.component';

import { SchedulerComponent } from './scheduler/scheduler.component';
import { AddSchedulerComponent } from './scheduler/add-scheduler/add-scheduler.component';
import { ViewSchedulerComponent } from './scheduler/view-scheduler/view-scheduler.component';

const Permissions = PermissionsReference;

const routes: Routes = [
  // ── File Sources ────────────────────────────────────────────────────────────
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
        Permissions.DOWNLOAD_FILE_SOURCE,
      ],
    },
    children: [
      { path: '', component: MaintainFileSourcesComponent },
      {
        path: 'add',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.CREATE_FILE_SOURCE] },
        component: AddFileSourceComponent,
      },
      {
        path: 'add/:id',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.EDIT_FILE_SOURCE] },
        component: AddFileSourceComponent,
      },
      {
        path: 'view/:id',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.VIEW_FILE_SOURCE] },
        component: ViewsourcesComponent,
      },
      {
        path: 'src-location',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.VIEW_FILE_SOURCE] },
        component: ReusableSrcLocationComponent,
      },
    ],
  },

  // ── Upload Scheduler ────────────────────────────────────────────────────────
  {
    path: 'scheduler',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FILE_SCHEDULER,
        Permissions.EDIT_FILE_SCHEDULER,
        Permissions.VIEW_FILE_SCHEDULER,
        Permissions.DELETE_FILE_SCHEDULER,
        Permissions.REJECT_FILE_SCHEDULER,
        Permissions.APPROVE_FILE_SCHEDULER,
      ],
    },
    children: [
      { path: '', component: SchedulerComponent },
      { path: 'create', component: AddSchedulerComponent },
      { path: 'edit/:id', component: AddSchedulerComponent },
      { path: 'view/:id', component: ViewSchedulerComponent },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class UploadManagementRoutingModule {}
