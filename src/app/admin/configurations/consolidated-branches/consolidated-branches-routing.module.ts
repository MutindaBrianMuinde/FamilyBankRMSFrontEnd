import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { AuthGuard } from 'src/app/core/guard/auth.guard';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { BranchesListComponent } from './branches-list/branches-list.component';
import { ManageBranchComponent } from './manage-branch/manage-branch.component';
import { ViewBranchComponent } from './view-branch/view-branch.component';

const Permissions = PermissionsReference;

const routes: Routes = [
  {
    path: '',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_FLOAT_BRANCH_CONFIG,
        Permissions.READ_RECON_BRANCH,
      ],
    },
    component: BranchesListComponent,
  },
  {
    path: 'add',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FLOAT_BRANCH_CONFIG,
        Permissions.CREATE_RECON_BRANCH,
      ],
    },
    component: ManageBranchComponent,
  },
  {
    path: 'edit/:id',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.EDIT_FLOAT_BRANCH_CONFIG,
        Permissions.UPDATE_RECON_BRANCH,
      ],
    },
    component: ManageBranchComponent,
  },
  {
    path: 'view/:id',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_FLOAT_BRANCH_CONFIG,
        Permissions.READ_RECON_BRANCH,
      ],
    },
    component: ViewBranchComponent,
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConsolidatedBranchesRoutingModule {}
