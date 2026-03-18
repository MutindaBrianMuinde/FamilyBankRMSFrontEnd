import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SharedModule } from 'src/app/shared/shared.module';


import { SettlementsRoutingModule } from './settlements-routing.module';
import { BranchesConfigsComponent } from './settlement-configs/branches/branches-configs/branches-configs.component';
import { RateMaintenanceConfigsComponent } from './settlement-configs/rate-maintenance/rate-maintenance-configs/rate-maintenance-configs.component';
import { RatesConfigurationsComponent } from './settlement-configs/rate-configs/rates-configurations/rates-configurations.component';
import { GlConfigurationsComponent } from './settlement-configs/gl-configs/gl-configurations/gl-configurations.component';
import { TariffsConfigurationsComponent } from './settlement-configs/tariffs/tariffs-configurations/tariffs-configurations.component';
import { SettlementDashboardComponent } from './settlement/settlement-dashboard/settlement-dashboard.component';
import { SettlementsDashboardTableComponent } from './settlement/settlements-dashboard-table/settlements-dashboard-table.component';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { MatIconModule } from '@angular/material/icon';
import { MatTableModule } from '@angular/material/table';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { MatSortModule } from '@angular/material/sort';
import { MatPaginatorModule } from '@angular/material/paginator';
import { MatMenuModule } from '@angular/material/menu';
import { MatTabsModule } from '@angular/material/tabs';
import { MatDialogModule } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';
import { MatCardModule } from '@angular/material/card';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input'; 
import { MatSelectModule } from '@angular/material/select';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatStepperModule } from '@angular/material/stepper';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { AddTariffComponent } from './settlement-configs/tariffs/add-tariff/add-tariff.component';


@NgModule({
  declarations: [
    BranchesConfigsComponent,
    RatesConfigurationsComponent,
    RatesConfigurationsComponent,
    GlConfigurationsComponent,
    RateMaintenanceConfigsComponent,
    TariffsConfigurationsComponent,
    SettlementDashboardComponent,
    SettlementsDashboardTableComponent,
    AddTariffComponent,
  ],
  imports: [
    CommonModule,
    SettlementsRoutingModule,
    SharedModule,
    DragDropModule,
    CommonModule,
    SharedModule,
    MatIconModule,
    MatTableModule,
    ComponentsModule,
    MatSortModule,
    MatPaginatorModule,
    MatMenuModule,
    MatTabsModule,
    MatDialogModule,
    MatRadioModule,
    MatCardModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatCheckboxModule,
    MatStepperModule,
    MatAutocompleteModule,
    MatProgressSpinnerModule,
    MatDividerModule,
    MatTooltipModule,
    ReactiveFormsModule,
    MatButtonModule,
    MatSnackBarModule,
  ]
})
export class SettlementsModule { }
