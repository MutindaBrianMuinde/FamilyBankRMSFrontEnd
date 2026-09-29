import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

// Routing
import { MaintainSrcLocationRoutingModule } from './maintain-src-location-routing.module';

// Components
import { MaintainSrcLocationComponent } from './pages/maintain-src-location/maintain-src-location.component';
import { AddSrcLocationComponent } from './pages/add-src-location/add-src-location.component';
import { ReusableSrcLocationComponent } from './pages/reusable-src-location/reusable-src-location.component';
import { MoveFilesDialogComponent } from './pages/add-src-location/move-files-dialog/move-files-dialog.component';
// import { ProgressDialogComponent } from './pages/add-src-location/progress-dialog/progress-dialog.component';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { MatTableModule } from '@angular/material/table';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatSortModule } from '@angular/material/sort';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatIconModule } from '@angular/material/icon';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MoverService } from './pages/mover.service';
import { ProgressDialogComponent } from './progress-dialog/progress-dialog.component';
import { ViewsourcesComponent } from './pages/viewsources/viewsources.component';
import { SchedulerConfigDialogComponent } from './pages/scheduler-config-dialog/scheduler-config-dialog.component';
@NgModule({
  declarations: [
    MaintainSrcLocationComponent,
    AddSrcLocationComponent,
    ReusableSrcLocationComponent,
    MoveFilesDialogComponent,
    ProgressDialogComponent,
    ViewsourcesComponent,
    SchedulerConfigDialogComponent
  ],
  imports: [
    CommonModule,
    MaintainSrcLocationRoutingModule,
    FormsModule,
    ReactiveFormsModule,
    ComponentsModule,
    SharedModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatIconModule,
    MatCheckboxModule,
    MatSlideToggleModule,
    MatAutocompleteModule,
    MatDialogModule,    
    MatButtonModule,       
    MatDatepickerModule,     
    MatNativeDateModule,     
    MatProgressBarModule    
  ],
  providers: [
    MoverService
  ]
})
export class MaintainSrcLocationModule { }