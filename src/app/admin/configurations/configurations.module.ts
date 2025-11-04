import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';

import { MatLegacyCardModule as MatCardModule } from '@angular/material/legacy-card';
import { MatLegacyCheckboxModule as MatCheckboxModule } from "@angular/material/legacy-checkbox";
import { MatLegacyDialogModule as MatDialogModule } from '@angular/material/legacy-dialog';
import { MatLegacyFormFieldModule as MatFormFieldModule } from '@angular/material/legacy-form-field';
import { MatIconModule } from "@angular/material/icon";
import { MatLegacyInputModule as MatInputModule } from '@angular/material/legacy-input';
import { MatLegacyPaginatorModule as MatPaginatorModule } from '@angular/material/legacy-paginator';
import { MatLegacySelectModule as MatSelectModule } from '@angular/material/legacy-select';
import { MatSortModule } from '@angular/material/sort';
import { MatLegacyTableModule as MatTableModule } from '@angular/material/legacy-table';
import { MatTableExporterModule } from 'mat-table-exporter';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { ConfigurationsRoutingModule } from './configurations-routing.module';
import { AddAtmConfigComponent } from './dialogs/add-atm-config/add-atm-config.component';
import { AddConfigurationComponent } from './dialogs/add-configuration/add-configuration.component';
import { AddReconFileConfigComponent } from './dialogs/add-recon-file-config/add-recon-file-config.component';
import { AddReconFileConfigurationComponent } from './dialogs/add-recon-file-configuration/add-recon-file-configuration.component';
import { BatchFileDownloadResponseComponent } from './dialogs/batch-file-download-response/batch-file-download-response.component';
import { ConfigurationDetailsComponent } from './dialogs/configuration-details/configuration-details.component';
import { DeleteReconFileConfigComponent } from './dialogs/delete-recon-file-config/delete-recon-file-config.component';
import { ReconFileConfigDetailsComponent } from './dialogs/recon-file-config-details/recon-file-config-details.component';
import { UpdateAtmConfigDetailsComponent } from './dialogs/update-atm-config-details/update-atm-config-details.component';
import { UpdateAtmConfigStatusComponent } from './dialogs/update-atm-config-status/update-atm-config-status.component';
import { UpdateConfigurationComponent } from './dialogs/update-configuration/update-configuration.component';
import { UpdateReconFileConfigComponent } from './dialogs/update-recon-file-config/update-recon-file-config.component';
import { ConfigurationsComponent } from './pages/configurations/configurations.component';
import { ReconFileConfigurationComponent } from './pages/recon-file-configuration/recon-file-configuration.component';
import { ReconFilesManagementComponent } from "./pages/recon-files-management/recon-files-management.component";
import { ReconManagementTableComponent } from './pages/recon-management/recon-management-table/recon-management-table.component';
import { ReconManagementComponent } from './pages/recon-management/recon-management.component';


@NgModule({
    declarations: [
        ConfigurationsComponent,
        AddConfigurationComponent,
        UpdateConfigurationComponent,
        ConfigurationDetailsComponent,
        AddAtmConfigComponent,
        UpdateAtmConfigDetailsComponent,
        UpdateAtmConfigStatusComponent, 
        ReconFilesManagementComponent,
        ReconFileConfigurationComponent,
        AddReconFileConfigComponent,
        UpdateReconFileConfigComponent,
        DeleteReconFileConfigComponent,
        ReconFileConfigDetailsComponent,
        BatchFileDownloadResponseComponent,
        AddReconFileConfigurationComponent,
        ReconManagementComponent,
        ReconManagementTableComponent,

    ],
    imports: [
        CommonModule,
        ConfigurationsRoutingModule,
        MatTableModule,
        MatPaginatorModule,
        MatSortModule,
        MatTableExporterModule,
        ComponentsModule,
        SharedModule,
        MatCardModule,
        MatFormFieldModule,
        MatInputModule,
        MatSelectModule,
        MatIconModule,
        MatCheckboxModule
    ]
})
export class ConfigurationsModule {
}
