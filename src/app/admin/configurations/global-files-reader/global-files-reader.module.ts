import { NgModule } from '@angular/core';
import { AsyncPipe, CommonModule } from '@angular/common';

import { GlobalFilesReaderRoutingModule } from './global-files-reader-routing.module';
import { MaintainGfrConfigurationComponent } from './pages/maintain-gfr-configuration/maintain-gfr-configuration.component';
import { AddGfrConfigurationComponent } from './pages/add-gfr-configuration/add-gfr-configuration.component';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort'; 
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { FormsModule, ReactiveFormsModule } from '@angular/forms'; 
import {MatAutocompleteModule} from '@angular/material/autocomplete';
import { PreviewconfigDialogComponent } from './dialogs/previewconfig-dialog/previewconfig-dialog.component';
import { ViewGfrConfigurationComponent } from './pages/view-gfr-configuration/view-gfr-configuration.component';


@NgModule({
  declarations: [

    MaintainGfrConfigurationComponent, AddGfrConfigurationComponent, PreviewconfigDialogComponent, ViewGfrConfigurationComponent
  ],
  imports: [
    CommonModule,
    GlobalFilesReaderRoutingModule,  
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
    ReactiveFormsModule,
    FormsModule,
    MatCheckboxModule,
    MatSlideToggleModule, 
    MatAutocompleteModule, 
  ]
})
export class GlobalFilesReaderModule { }
