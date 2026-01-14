import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';

import { MatCardModule } from '@angular/material/card';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatCheckbox, MatCheckboxModule } from "@angular/material/checkbox";
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatSlideToggleModule } from '@angular/material/slide-toggle'; 
import { MatProgressBarModule } from '@angular/material/progress-bar'; 
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { ConfigurationsRoutingModule } from './configurations-routing.module';
import { BatchFileDownloadResponseComponent } from './dialogs/batch-file-download-response/batch-file-download-response.component';
import { ReconFileConfigDetailsComponent } from './dialogs/recon-file-config-details/recon-file-config-details.component';
import { ReconManagementTableComponent } from './pages/recon-management/recon-management-table/recon-management-table.component';
import { ReconManagementComponent } from './pages/recon-management/recon-management.component';
import { SubsidiaryComponent } from './glconfigs/subsidiary/subsidiary.component';
import { AddSubsidiaryComponent } from './glconfigs/subsidiary/add-subsidiary/add-subsidiary.component';
import { ViewSubsidiaryComponent } from './glconfigs/subsidiary/view-subsidiary/view-subsidiary.component';
import { AddAccountComponent } from '../users/pages/add-account/add-account.component';
import { CurrencyComponent } from './glconfigs/currency/currency/currency.component';
import { ViewCurrencyComponent } from './glconfigs/currency/view-currency/view-currency.component';
import { AddCurrencyComponent } from './glconfigs/currency/add-currency/add-currency.component';
import { ModuleTypesComponent } from './glconfigs/module-types/module-types.component';
import { AddModuleTypesComponent } from './glconfigs/module-types/add-module-types/add-module-types.component';
import { EditModuleTypeComponent } from './glconfigs/module-types/edit-module-type/edit-module-type.component';
import { ViewModuleTypesComponent } from './glconfigs/module-types/view-module-types/view-module-types.component';
import { GlMaintenanceComponent } from './glconfigs/gl-maintenance/gl-maintenance.component';
import { AddGlMaintenanceComponent } from './glconfigs/gl-maintenance/add-gl-maintenance/add-gl-maintenance.component';
import { ViewGlMaintenanceComponent } from './glconfigs/gl-maintenance/view-gl-maintenance/view-gl-maintenance.component';
import { MatStepperModule } from '@angular/material/stepper';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { EditGlMaintenanceComponent } from './glconfigs/gl-maintenance/edit-gl-maintenance/edit-gl-maintenance.component';
import { AddFileConfigsComponent } from './glconfigs/file-configs/add-file-configs/add-file-configs.component';
import { ViewFileConfigsComponent } from './glconfigs/file-configs/view-file-configs/view-file-configs.component';
import { FileConfigsComponent } from './glconfigs/file-configs/file-configs.component';
import { MatchingConfigsListComponent } from './matching-configs/matching-configs-list/matching-configs-list.component';
import { AddMatchingConfigsComponent } from './matching-configs/add-matching-configs/add-matching-configs.component';
import { MatchingRulesConfigListComponent } from './matching-rules-configs/matching-rules-configs-list/matching-rules-configs-list.component';
import { AddMatchingRulesConfigComponent } from './matching-rules-configs/add-matching-rules-config/add-matching-rules-config.component';
import { MatchingConfigurationsComponent } from './matching-configurations/matching-configurations.component';
import { AddMatchingConfigurationComponent } from './add-matching-configuration/add-matching-configuration.component';
@NgModule({
    declarations: [
        ReconFileConfigDetailsComponent,
        BatchFileDownloadResponseComponent,
        ReconManagementComponent,
        ReconManagementTableComponent,
        SubsidiaryComponent,
        AddSubsidiaryComponent,
        ViewSubsidiaryComponent,
        CurrencyComponent,
        AddCurrencyComponent,
        ViewCurrencyComponent,
        ModuleTypesComponent,
        AddModuleTypesComponent,
        EditModuleTypeComponent,
        ViewModuleTypesComponent,
        GlMaintenanceComponent,
        AddGlMaintenanceComponent,
        ViewGlMaintenanceComponent,
        EditGlMaintenanceComponent,
        FileConfigsComponent,
        AddFileConfigsComponent,
        ViewFileConfigsComponent, 
        MatchingConfigsListComponent,
        AddMatchingConfigsComponent,
        MatchingRulesConfigListComponent,
        AddMatchingRulesConfigComponent,
        MatchingConfigurationsComponent,
        AddMatchingConfigurationComponent,


    ],
    imports: [
        CommonModule,
        ConfigurationsRoutingModule,
        MatTableModule,
        MatSlideToggleModule,
        MatProgressBarModule,
        MatPaginatorModule,
        MatSortModule,
        ComponentsModule,
        SharedModule,
        MatCardModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatIconModule,
        MatCheckboxModule,
        MatStepperModule,
        MatAutocompleteModule,
         MatSelectModule,
         MatProgressSpinnerModule,
        MatDividerModule,
        MatTooltipModule,
        ReactiveFormsModule,
        MatButtonModule, 
        MatSnackBarModule,
        MatDialogModule
    ]
})
export class ConfigurationsModule {
}
