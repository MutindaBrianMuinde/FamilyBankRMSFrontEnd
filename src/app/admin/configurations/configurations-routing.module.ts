import { NgModule } from "@angular/core";
import { RouterModule, Routes } from "@angular/router";
import { ReconManagementComponent } from "./pages/recon-management/recon-management.component";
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

const routes: Routes = [
  {
    path: "view",
    component: ReconManagementComponent,
  },
  {
    path: "onboard-exceptions",
    component: ExceptionsComponent,
  },
  {
    path: "subsidiary",
    component: SubsidiaryComponent,
  },
  {
    path: "subsidiary/add",
    component: AddSubsidiaryComponent,
  },
  {
    path: "view-subsidiary/:id",
    component: ViewSubsidiaryComponent,
  },
  {
    path: "glconfigs/currency",
    component: CurrencyComponent,
  },
  {
    path: "glconfigs/currency/add",
    component: AddCurrencyComponent,
  },
  {
    path: "glconfigs/currency/view/:id",
    component: ViewCurrencyComponent,
  },
  {
    path: 'module-types',
    children: [
      { path: '', component: ModuleTypesComponent },
      { path: 'add', component: AddModuleTypesComponent },
      { path: 'edit/:id', component: AddModuleTypesComponent },
      { path: 'view/:id', component: ViewModuleTypesComponent },
    ]
  },
  {
    path: 'gl-maintenance',
    children: [
      { path: '', component: GlMaintenanceComponent },
      { path: 'add', component: AddGlMaintenanceComponent },
      { path: 'edit/:id', component: AddGlMaintenanceComponent },
      { path: 'view/:id', component: ViewGlMaintenanceComponent },


    ]
  },
  {
    path: 'file-configs',
    children: [
      { path: '', component: FileConfigsComponent },
      { path: 'create-config', component: AddFileConfigsComponent },
      { path: 'edit-config/:id', component: AddFileConfigsComponent },
      { path: 'view/:id', component: ViewFileConfigsComponent },
    ]
  },

   {
    path: 'file-scheduler',
    children: [
      { path: '', component: SchedulerComponent },
      { path: 'create-scheduler', component: AddSchedulerComponent },
      { path: 'edit-scheduler/:id', component: EditSchedulerComponent },
      { path: 'view/:id', component: ViewSchedulerComponent },
    ]
  },

  {
    path: 'matching-configurations',
    children: [
      { path: '', component: MatchingConfigurationsComponent },
      { path: 'add', component: AddMatchingConfigurationComponent },
      // { path: 'edit/:id', component: AddMatchingConfigurationComponent },
      { path: 'view/:id', component: ViewMatchingConfigurationComponent } 
    ]
  },
  // {
  //   path: 'matching-configurations',
  //   component: MatchingConfigurationsComponent,
  //   data: {
  //     title: 'Matching Configurations Component'
  //   }
  // },
  // {
  //   path: 'matching-configurations/add',
  //   component: AddMatchingConfigurationComponent,
  //   data: {
  //     title: 'Add Matching Configuration'
  //   }
  // },
  // {
  //   path: 'view-matching/:id',
  //   component: ViewMatchingConfigurationComponent
  // },
  {
    path: 'matching-configurations/:mode/:id',
    component: AddMatchingConfigurationComponent,
    data: {
      title: 'Edit/View Matching Configuration'
    }
  },
  {
    path: "file-configs/view-config",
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
    path: 'recon-status',
    loadChildren: () => import('./recon-status/recon.module').then(m => m.ReconModule)
  },
  {
    path: 'summary',
    component: SummaryListComponent,
    data: {
      title: 'Summary Configurations'
    }
  },
  {
    path: 'summary/add',
    component: AddSummaryComponent,
    data: {
      title: 'Add Summary Configuration'
    }
  },
  {
    path: 'summary/edit/:id',
    component: AddSummaryComponent,
    data: {
      title: 'Edit Summary Configuration'
    }
  },
  {
    path: 'summary/view/:id',
    component: ViewSummaryComponent,
    data: {
      title: 'View Summary Configuration'
    }
  },

];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationsRoutingModule { }