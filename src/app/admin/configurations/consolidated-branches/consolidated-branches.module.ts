import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatAutocompleteModule } from '@angular/material/autocomplete';

import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';

import { ConsolidatedBranchesRoutingModule } from './consolidated-branches-routing.module';
import { BranchesListComponent } from './branches-list/branches-list.component';
import { ManageBranchComponent } from './manage-branch/manage-branch.component';
import { ViewBranchComponent } from './view-branch/view-branch.component';
import { BranchTypePickerDialogComponent } from './branch-type-picker-dialog/branch-type-picker-dialog.component';

@NgModule({
  declarations: [
    BranchesListComponent,
    ManageBranchComponent,
    ViewBranchComponent,
    BranchTypePickerDialogComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    ConsolidatedBranchesRoutingModule,
    // ComponentsModule must come before SharedModule — it exports app-dynamic-tables,
    // app-view-details, and ConfirmDialogComponent used across all three views.
    ComponentsModule,
    SharedModule,
    MatProgressBarModule,
    MatIconModule,
    MatSelectModule,
    MatDialogModule,
    MatButtonModule,
    MatTooltipModule,
    MatAutocompleteModule,
  ],
})
export class ConsolidatedBranchesModule { }
