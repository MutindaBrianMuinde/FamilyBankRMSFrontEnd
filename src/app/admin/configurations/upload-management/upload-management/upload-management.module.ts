import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

// Routing
import { UploadManagementRoutingModule } from './upload-management-routing.module';

// ── File Source components ──────────────────────────────────────────────────
import { MaintainFileSourcesComponent } from './file-source/pages/maintain-file-sources/maintain-file-sources.component';
import { AddFileSourceUpdateComponent } from './file-source/pages/add-file-source/add-file-source.component';
import { ViewsourcesComponent } from './file-source/pages/viewsources/viewsources.component';
import { ReusableSrcLocationComponent } from './file-source/pages/reusable-src-location/reusable-src-location.component';
import { MoveFilesDialogComponent } from './file-source/pages/add-file-source/move-files-dialog/move-files-dialog.component';
import { ProgressDialogComponent } from './file-source/progress-dialog/progress-dialog.component';
import { MoverService } from './file-source/mover.service';

// ── Scheduler components ───────────────────────────────────────────────────
import { SchedulerComponent } from './scheduler/scheduler.component';
import { AddSchedulerComponent } from './scheduler/add-scheduler/add-scheduler.component';
import { ViewSchedulerComponent } from './scheduler/view-scheduler/view-scheduler.component';

// Shared
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';

// Angular Material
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

@NgModule({
  declarations: [
    // File Source
    MaintainFileSourcesComponent,
    AddFileSourceUpdateComponent,
    ViewsourcesComponent,
    ReusableSrcLocationComponent,
    MoveFilesDialogComponent,
    ProgressDialogComponent,

    // Scheduler
    SchedulerComponent,
    AddSchedulerComponent,
    ViewSchedulerComponent,
  ],
  imports: [
    CommonModule,
    UploadManagementRoutingModule,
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
    MatProgressBarModule,
  ],
  providers: [MoverService],
})
export class UploadManagementModule {}
