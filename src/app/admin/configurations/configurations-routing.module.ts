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
import { ViewGlMaintenanceComponent } from "./glconfigs/gl-maintenance/view-gl-maintenance/view-gl-maintenance.component";
import { GlMaintenanceComponent } from "./glconfigs/gl-maintenance/gl-maintenance.component";
import { ViewFileConfigsComponent } from "./glconfigs/file-configs/view-file-configs/view-file-configs.component";
import { AddFileConfigsComponent } from "./glconfigs/file-configs/add-file-configs/add-file-configs.component";
import { FileConfigsComponent } from "./glconfigs/file-configs/file-configs.component";
import { MatchingConfigsListComponent } from "./matching-configs/matching-configs-list/matching-configs-list.component";
import { MatchingRulesConfigListComponent } from "./matching-rules-configs/matching-rules-configs-list/matching-rules-configs-list.component";
import { MatchingConfigurationsComponent } from "./matching-configurations/matching-configurations.component";
import { AddMatchingConfigurationComponent } from "./add-matching-configuration/add-matching-configuration.component";

const routes: Routes = [
  {
    path: "recon_management",
    component: ReconManagementComponent,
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
    path: "view-subsidiary",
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
    path: "view-currency",
    component: ViewCurrencyComponent,
  },
  {
    path: 'module-types',
    children: [
      { path: '', component: ModuleTypesComponent },
      { path: 'add', component: AddModuleTypesComponent },
      { path: 'edit/:id', component: AddModuleTypesComponent },
      { path: 'view/:id', component: AddModuleTypesComponent },
    ]
  },
  {
    path: 'gl-maintenance',
    children: [
      { path: '', component: GlMaintenanceComponent },
      { path: 'add', component: AddGlMaintenanceComponent },
      { path: 'edit/:id', component: AddGlMaintenanceComponent },
      { path: 'view/:id', component: AddGlMaintenanceComponent },
    ]
  },
  // {
  //   path: "file-configs",
  //   component: FileConfigsComponent,
  // },
  // {
  //   path: "file-configs/create-config",
  //   component: AddFileConfigsComponent,
  // },
  {
    path: 'file-configs',
    children: [
      { path: '', component: FileConfigsComponent },
      { path: 'create-config', component: AddFileConfigsComponent },
      { path: 'edit-config/:id', component: AddFileConfigsComponent },
      { path: 'view-config/:id', component: AddFileConfigsComponent },
    ]
  },
  {
    path: 'matching-configs',
    component: MatchingConfigsListComponent,
    data: {
      title: 'Matching Configurations'
    }
  },
  {
    path: 'matching-configurations',
    component: MatchingConfigurationsComponent,
    data: {
      title: 'Matching Configurations Component'
    }
  },
  {
    path: 'matching-configurations/add',
    component: AddMatchingConfigurationComponent,
    data: {
      title: 'Add Matching Configuration'
    }
  },
  {
    path: 'matching-configurations/:mode/:id',
    component: AddMatchingConfigurationComponent,
    data: {
      title: 'Edit/View Matching Configuration'
    }
  },
  {
    path: 'matching-rules-configs',
    component: MatchingRulesConfigListComponent,
    data: {
      title: 'Matching Rule Configurations'
    }
  },
  {
    path: "file-configs/view-config",
    component: ViewFileConfigsComponent,
  },
  { path: 'global-files-reader', loadChildren: () => import('./global-files-reader/global-files-reader.module').then(m => m.GlobalFilesReaderModule) },
  {
    path: 'src-location',
    loadChildren: () => import('./src-location/maintain-src-location.module').then(m => m.MaintainSrcLocationModule)
  },
  {
    path: 'recon-status',
    loadChildren: () => import('./recon-status/recon.module').then(m => m.ReconModule)
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ConfigurationsRoutingModule { }