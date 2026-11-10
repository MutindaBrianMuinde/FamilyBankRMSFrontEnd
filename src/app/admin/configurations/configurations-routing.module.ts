import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { ReconManagementComponent } from "./pages/recon-management/recon-management.component";
import { ManagementReportsComponent } from "./pages/management-reports/management-reports.component";
import { ViewManagementReportComponent } from "./pages/management-reports/view-management-report/view-management-report.component";
import { SubsidiaryComponent } from "./glconfigs/subsidiary/subsidiary.component";
import { AddSubsidiaryComponent } from "./glconfigs/subsidiary/add-subsidiary/add-subsidiary.component";
import { ViewSubsidiaryComponent } from "./glconfigs/subsidiary/view-subsidiary/view-subsidiary.component";
import { CurrencyComponent } from "./glconfigs/currency/currency/currency.component";
import { ViewCurrencyComponent } from "./glconfigs/currency/view-currency/view-currency.component";
import { AddCurrencyComponent } from "./glconfigs/currency/add-currency/add-currency.component";
import { ModuleTypesComponent } from "./glconfigs/module-types/module-types.component";
import { AddModuleTypesComponent } from "./glconfigs/module-types/add-module-types/add-module-types.component";
import { ViewModuleTypesComponent } from "./glconfigs/module-types/view-module-types/view-module-types.component";
import { AddGlMaintenanceComponent } from "./glconfigs/gl-maintenance/add-gl-maintenance/add-gl-maintenance.component";
import { GlMaintenanceComponent } from "./glconfigs/gl-maintenance/gl-maintenance.component";
import { ViewFileConfigsComponent } from "./glconfigs/file-configs/view-file-configs/view-file-configs.component";
import { AddFileConfigsComponent } from "./glconfigs/file-configs/add-file-configs/add-file-configs.component";
import { FileConfigsComponent } from "./glconfigs/file-configs/file-configs.component";
import { MatchingConfigurationsComponent } from "./matching-configurations/matching-configurations.component";
import { AddMatchingConfigurationComponent } from "./add-matching-configuration/add-matching-configuration.component";
import { ViewGlMaintenanceComponent } from "./glconfigs/gl-maintenance/view-gl-maintenance/view-gl-maintenance.component";
import { SummaryListComponent } from "./summary/summary-list/summary-list.component";
import { AddSummaryComponent } from "./summary/add-summary/add-summary.component";
import { ExceptionsComponent } from "./pages/exceptions/exceptions.component";
import { ViewMatchingConfigurationComponent } from "./view-matching-configuration/view-matching-configuration.component";
import { ViewSummaryComponent } from "./summary/view-summary/view-summary.component";
import { SchedulerComponent } from "./glconfigs/scheduler/scheduler/scheduler.component";
import { AddSchedulerComponent } from "./glconfigs/scheduler/add-scheduler/add-scheduler.component";
import { EditSchedulerComponent } from "./glconfigs/scheduler/edit-scheduler/edit-scheduler.component";
import { ViewSchedulerComponent } from "./glconfigs/scheduler/view-scheduler/view-scheduler.component";
import { AuthGuard } from "src/app/core/guard/auth.guard";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

import { ManualBalanceComponent } from "./manual-balances/manual-balance.component";
import { ManualBalancesComponent } from "./manual-balances/manual-balances.component";
import { ViewManualBalanceComponent } from "./manual-balances/view-manual-balance/view-manual-balance.component";
import { BulkUploadManualBalanceComponent } from "./manual-balances/bulk-upload-manual-balance/bulk-upload-manual-balance.component";

import { BranchMaintenanceListComponent } from "./branch-maintenance/branch-maintenance-list/branch-maintenance-list.component";
import { AddBranchMaintenanceComponent } from "./branch-maintenance/add-branch-maintenance/add-branch-maintenance.component";
import { ViewBranchMaintenanceComponent } from "./branch-maintenance/view-branch-maintenance/view-branch-maintenance.component";
import { ViewReconBranchComponent } from "./recon-branch-maintenance/view-recon-branch/view-recon-branch.component";
import { ManageReconBranchComponent } from "./recon-branch-maintenance/manage-recon-branch/manage-recon-branch.component";
import { ReconBranchProfileComponent } from "./recon-branch-maintenance/recon-branch-profile/recon-branch-profile.component";
import { AddReconSchedulerComponent } from "./recon-scheduler/add-recon-scheduler/add-recon-scheduler.component";
import { ReconSchedulerComponent } from "./recon-scheduler/recon-scheduler/recon-scheduler.component";
import { ViewReconSchedulerComponent } from "./recon-scheduler/view-recon-scheduler/view-recon-scheduler.component";


const Permissions = PermissionsReference;

const routes: Routes = [
  {
    path: "view",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_RECON_MANAGEMENT_RECORDS,
        Permissions.MANAGEMENT_REPORTS
      ]
    },
    component: ReconManagementComponent,
  },
  {
    path: "management-reports",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.MANAGEMENT_REPORTS
      ]
    },
    children: [
      { path: '', component: ManagementReportsComponent },
      {
        path: 'view/:id',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.MANAGEMENT_REPORTS] },
        component: ViewManagementReportComponent,
      },
    ]
  },
  {
    path: "onboard-exceptions",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.ONBOARD_EXCEPTION
      ]
    },
    component: ExceptionsComponent,
  },
  {
    path: "subsidiary",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_SUBSIDIARY,
      ]
    },
    component: SubsidiaryComponent,
  },
  {
    path: "subsidiary/add",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_SUBSIDIARY,
      ]
    },
    component: AddSubsidiaryComponent,
  },
  {
    path: "view-subsidiary/:id",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_SUBSIDIARY,
      ]
    },
    component: ViewSubsidiaryComponent,
  },
  {
    path: "glconfigs/currency",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_CURRENCY
      ]
    },
    component: CurrencyComponent,
  },
  {
    path: "glconfigs/currency/add",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_CURRENCY
      ]
    },
    component: AddCurrencyComponent,
  },
  {
    path: "glconfigs/currency/view/:id",
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_CURRENCY
      ]
    },
    component: ViewCurrencyComponent,
  },
  {
    path: 'module-types',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_MODULE_TYPE,
        Permissions.VIEW_MODULE_TYPE,
        Permissions.EDIT_MODULE_TYPE,
        Permissions.DELETE_MODULE_TYPE,
        Permissions.REJECT_MODULE_TYPE,
        Permissions.APPROVE_MODULE_TYPE
      ]
    },
    children: [
      { path: '', component: ModuleTypesComponent },
      { path: 'add', canActivate: [AuthGuard], data: { permissions: [Permissions.CREATE_MODULE_TYPE] }, component: AddModuleTypesComponent },
      { path: 'edit/:id', canActivate: [AuthGuard], data: { permissions: [Permissions.EDIT_MODULE_TYPE] }, component: AddModuleTypesComponent },
      { path: 'view/:id', canActivate: [AuthGuard], data: { permissions: [Permissions.VIEW_MODULE_TYPE] }, component: ViewModuleTypesComponent },
    ]
  },
  {
    path: 'gl-maintenance',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_GL_MAINTENANCE,
        Permissions.EDIT_GL_MAINTENANCE,
        Permissions.VIEW_GL_MAINTENANCE,
        Permissions.DELETE_GL_MAINTENANCE,
        Permissions.REJECT_GL_MAINTENANCE,
        Permissions.APPROVE_GL_MAINTENANCE
      ]
    },
    children: [
      { path: '', component: GlMaintenanceComponent },
      { path: 'add', canActivate: [AuthGuard], data: { permissions: [Permissions.CREATE_GL_MAINTENANCE] }, component: AddGlMaintenanceComponent },
      { path: 'edit/:id', canActivate: [AuthGuard], data: { permissions: [Permissions.EDIT_GL_MAINTENANCE] }, component: AddGlMaintenanceComponent },
      { path: 'view/:id', canActivate: [AuthGuard], data: { permissions: [Permissions.VIEW_GL_MAINTENANCE] }, component: ViewGlMaintenanceComponent },


    ]
  },
  {
    path: 'file-configs',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FILE_CONFIGURATION,
        Permissions.EDIT_FILE_CONFIGURATION,
        Permissions.VIEW_FILE_CONFIGURATION,
        Permissions.DELETE_FILE_CONFIGURATION,
        Permissions.REJECT_FILE_CONFIGURATION,
        Permissions.APPROVE_FILE_CONFIGURATION
      ]
    },
    children: [
      { path: '', component: FileConfigsComponent },
      { path: 'create-config', canActivate: [AuthGuard], data: { permissions: [Permissions.CREATE_FILE_CONFIGURATION] }, component: AddFileConfigsComponent },
      { path: 'edit-config/:id', canActivate: [AuthGuard], data: { permissions: [Permissions.EDIT_FILE_CONFIGURATION] }, component: AddFileConfigsComponent },
      { path: 'view/:id', canActivate: [AuthGuard], data: { permissions: [Permissions.VIEW_FILE_CONFIGURATION] }, component: ViewFileConfigsComponent },
    ]
  },

  {
    path: 'file-scheduler',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FILE_SCHEDULER,
        Permissions.EDIT_FILE_SCHEDULER,
        Permissions.VIEW_FILE_SCHEDULER,
        Permissions.DELETE_FILE_SCHEDULER,
        Permissions.REJECT_FILE_SCHEDULER,
        Permissions.APPROVE_FILE_SCHEDULER
      ]
    },
    children: [
      { path: '', component: SchedulerComponent },
      { path: 'create-scheduler', component: AddSchedulerComponent },
      { path: 'edit-scheduler/:id', component: AddSchedulerComponent },
      { path: 'view/:id', component: ViewSchedulerComponent },
    ]
  },

  {
    path: 'matching-configurations',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_MATCHING_CONFIGURATION,
        Permissions.VIEW_MATCHING_CONFIGURATION,
        Permissions.EDIT_MATCHING_CONFIGURATION,
        Permissions.DELETE_MATCHING_CONFIGURATION,
        Permissions.REJECT_MATCHING_CONFIGURATION,
        Permissions.APPROVE_MATCHING_CONFIGURATION
      ]
    },
    children: [
      { path: '', component: MatchingConfigurationsComponent },
      {
        path: 'add',
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.CREATE_MATCHING_CONFIGURATION
          ]
        },
        component: AddMatchingConfigurationComponent
      },
      // { path: 'edit/:id', component: AddMatchingConfigurationComponent },
      {
        path: 'view/:id',
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.VIEW_MATCHING_CONFIGURATION
          ]
        },
        component: ViewMatchingConfigurationComponent
      }
    ]
  },
  {
    path: 'manual-balances',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_MANUAL_BALANCE,
        Permissions.EDIT_MANUAL_BALANCE,
        Permissions.VIEW_MANUAL_BALANCE,
        Permissions.DELETE_MANUAL_BALANCE,
        Permissions.APPROVE_MANUAL_BALANCE,
        Permissions.REJECT_MANUAL_BALANCE
      ]
    },
    children: [
      { path: '', component: ManualBalancesComponent },
      {
        path: 'add',
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.CREATE_MANUAL_BALANCE
          ]
        },
        component: ManualBalanceComponent
      },
      {
        path: 'bulk-upload',
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.CREATE_MANUAL_BALANCE
          ]
        },
        component: BulkUploadManualBalanceComponent
      },
      {
        path: 'view/:id',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.VIEW_MANUAL_BALANCE] }, component: ViewManualBalanceComponent
      },
      {
        path: 'edit/:id',
        canActivate: [AuthGuard],
        data: { permissions: [Permissions.EDIT_MANUAL_BALANCE] }, component: ManualBalanceComponent
      },
    ]
  },
  {
    path: 'matching-configurations/:mode/:id',
    canActivate: [AuthGuard],
    component: AddMatchingConfigurationComponent,
    data: {
      title: 'Edit/View Matching Configuration',
      permissions: [
        Permissions.EDIT_MATCHING_CONFIGURATION,
        Permissions.VIEW_MATCHING_CONFIGURATION
      ]
    }
  },
  {
    path: "file-configs/view-config",
    canActivate: [AuthGuard],
    data: {
      permissions: [Permissions.VIEW_FILE_CONFIGURATION]
    },
    component: ViewFileConfigsComponent,
  },
  {
    path: 'global-files-reader',
    loadChildren: () => import('./global-files-reader/global-files-reader.module').then(m => m.GlobalFilesReaderModule)
  },
  {
    path: 'src-location',
    loadChildren: () => import('./src-location/maintain-src-location.module').then(m => m.MaintainSrcLocationModule)
  },
  {
    path: 'settlement',
    loadChildren: () =>
      import('../../users/settlement/settlements.module')
        .then(m => m.SettlementsModule)
  },
  {
    path: 'recon-status',
    loadChildren: () => import('./recon-status/recon.module').then(m => m.ReconModule)
  },
  {
    path: 'summary',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_SUMMARY_CONFIGURATION
      ]
    },
    component: SummaryListComponent,
  },
  {
    path: 'summary/add',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_SUMMARY_CONFIGURATION
      ]
    },
    component: AddSummaryComponent,
  },

  {
    path: 'settlement',
    loadChildren: () =>
      import('../../users/settlement/settlements.module')
        .then(m => m.SettlementsModule)
  },
  {
    path: 'summary/edit/:id',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.EDIT_SUMMARY_CONFIGURATION
      ]
    },
    component: AddSummaryComponent,
  },
  {
    path: 'summary/view/:id',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.VIEW_SUMMARY_CONFIGURATION
      ]
    },
    component: ViewSummaryComponent,
  },
  {
    path: 'branch-maintenance',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FLOAT_BRANCH_CONFIG,
        Permissions.EDIT_FLOAT_BRANCH_CONFIG,
        Permissions.VIEW_FLOAT_BRANCH_CONFIG,
        Permissions.DELETE_FLOAT_BRANCH_CONFIG
      ]
    },
    children: [
      { path: '', component: BranchMaintenanceListComponent },
      { path: 'add', component: AddBranchMaintenanceComponent },
      { path: 'edit/:id', component: AddBranchMaintenanceComponent },
      { path: 'view/:id', component: ViewBranchMaintenanceComponent }
    ]
  },
  {
    path: 'recon-branch-maintenance',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_RECON_BRANCH,
        Permissions.READ_RECON_BRANCH,
        Permissions.UPDATE_RECON_BRANCH,
        Permissions.DELETE_RECON_BRANCH
      ]
    },
    children: [
      { path: '', component: ViewReconBranchComponent },
      {
        path: 'create',
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.CREATE_RECON_BRANCH,
          ]
        },
        component: ManageReconBranchComponent
      },
      {
        path: 'edit/:id',
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.UPDATE_RECON_BRANCH
          ]
        },
        component: ManageReconBranchComponent
      },
      { path: 'view/:id', 
        canActivate: [AuthGuard],
        data: {
          permissions: [
            Permissions.READ_RECON_BRANCH,
          ]
        },
        component: ReconBranchProfileComponent }
    ]
  },
  {
    path: 'recon-scheduler',
    canActivate: [AuthGuard],
    data: {
      permissions: [
        Permissions.CREATE_FLOAT_BRANCH_CONFIG,
        Permissions.EDIT_FLOAT_BRANCH_CONFIG,
        Permissions.VIEW_FLOAT_BRANCH_CONFIG,
        Permissions.DELETE_FLOAT_BRANCH_CONFIG
      ]
    },
    children: [
      { path: '', component: ReconSchedulerComponent },
      { path: 'add', component: AddReconSchedulerComponent },
      { path: 'edit/:id', component: AddReconSchedulerComponent },
      { path: 'view/:id', component: ViewReconSchedulerComponent }
    ]
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationsRoutingModule { }
