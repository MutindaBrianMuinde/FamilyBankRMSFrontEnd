import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';

import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from "@angular/material/icon";
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { ConfigurationsRoutingModule } from './configurations-routing.module';
import { BatchFileDownloadResponseComponent } from './dialogs/batch-file-download-response/batch-file-download-response.component';
import { ReconFileConfigDetailsComponent } from './dialogs/recon-file-config-details/recon-file-config-details.component';
import { ReconManagementTableComponent } from './pages/recon-management/recon-management-table/recon-management-table.component';
import { ReconManagementComponent } from './pages/recon-management/recon-management.component';
import { SubsidiaryComponent } from './glconfigs/subsidiary/subsidiary.component';


@NgModule({
    declarations: [
        ReconFileConfigDetailsComponent,
        BatchFileDownloadResponseComponent,
        ReconManagementComponent,
        ReconManagementTableComponent,
        SubsidiaryComponent

    ],
    imports: [
        CommonModule,
        ConfigurationsRoutingModule,
        MatTableModule,
        MatPaginatorModule,
        MatSortModule,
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
