import { CommonModule, DatePipe } from '@angular/common';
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
import { NgApexchartsModule } from 'ng-apexcharts';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { SharedModule } from 'src/app/shared/shared.module';
import { ConfigurationsRoutingModule } from './configurations-routing.module';
import { BatchFileDownloadResponseComponent } from './dialogs/batch-file-download-response/batch-file-download-response.component';
import { ReconFileConfigDetailsComponent } from './dialogs/recon-file-config-details/recon-file-config-details.component';
import { ReconManagementComponent } from './pages/recon-management/recon-management.component';
import { ManagementReportsComponent } from './pages/management-reports/management-reports.component';
import { ViewManagementReportComponent } from './pages/management-reports/view-management-report/view-management-report.component';
import { SubsidiaryComponent } from './glconfigs/subsidiary/subsidiary.component';
import { AddSubsidiaryComponent } from './glconfigs/subsidiary/add-subsidiary/add-subsidiary.component';
import { ViewSubsidiaryComponent } from './glconfigs/subsidiary/view-subsidiary/view-subsidiary.component';
import { AddAccountComponent } from '../users/pages/add-account/add-account.component';
import { CurrencyComponent } from './glconfigs/currency/currency/currency.component';
import { ViewCurrencyComponent } from './glconfigs/currency/view-currency/view-currency.component';
import { AddCurrencyComponent } from './glconfigs/currency/add-currency/add-currency.component';
import { ModuleTypesComponent } from './glconfigs/module-types/module-types.component';
import { AddModuleTypesComponent } from './glconfigs/module-types/add-module-types/add-module-types.component';
import { ViewModuleTypesComponent } from './glconfigs/module-types/view-module-types/view-module-types.component';
import { ModuleTypeImportDialogComponent } from './glconfigs/module-types/module-type-import-dialog/module-type-import-dialog.component';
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
import { NgxMatSelectSearchModule } from 'ngx-mat-select-search';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { AddFileConfigsComponent } from './glconfigs/file-configs/add-file-configs/add-file-configs.component';
import { ViewFileConfigsComponent } from './glconfigs/file-configs/view-file-configs/view-file-configs.component';
import { FileConfigsComponent } from './glconfigs/file-configs/file-configs.component';
import { MatchingConfigurationsComponent } from './matching-configurations/matching-configurations.component';
import { AddMatchingConfigurationComponent } from './add-matching-configuration/add-matching-configuration.component';
import { ViewMatchingConfigDialogComponent } from './add-matching-configuration/view-matching-config-dialog/view-matching-config-dialog.component';
import { ExceptionsComponent } from './pages/exceptions/exceptions.component';
import { ViewMatchingConfigurationComponent } from './view-matching-configuration/view-matching-configuration.component';

import { SummaryListComponent } from './summary/summary-list/summary-list.component';
import { AddSummaryComponent } from './summary/add-summary/add-summary.component';
import { WorksheetCellConfigDialogComponent } from './summary/add-summary/worksheet-cell-config-dialog.component';
import { ViewSummaryComponent } from './summary/view-summary/view-summary.component';
import { SchedulerComponent } from './glconfigs/scheduler/scheduler/scheduler.component';
import { AddSchedulerComponent } from './glconfigs/scheduler/add-scheduler/add-scheduler.component';
import { ViewSchedulerComponent } from './glconfigs/scheduler/view-scheduler/view-scheduler.component';
import { EditSchedulerComponent } from './glconfigs/scheduler/edit-scheduler/edit-scheduler.component';
import { ManualBalanceComponent } from './manual-balances/manual-balance.component';
import { ManualBalancesComponent } from './manual-balances/manual-balances.component';
import { ViewManualBalanceComponent } from './manual-balances/view-manual-balance/view-manual-balance.component';
import { BulkUploadManualBalanceComponent } from './manual-balances/bulk-upload-manual-balance/bulk-upload-manual-balance.component';
import { BulkRejectReasonDialogComponent } from './manual-balances/bulk-reject-reason-dialog/bulk-reject-reason-dialog.component';

import { BranchMaintenanceListComponent } from './branch-maintenance/branch-maintenance-list/branch-maintenance-list.component';
import { AddBranchMaintenanceComponent } from './branch-maintenance/add-branch-maintenance/add-branch-maintenance.component';
import { ViewBranchMaintenanceComponent } from './branch-maintenance/view-branch-maintenance/view-branch-maintenance.component';
import { ManageReconBranchComponent } from './recon-branch-maintenance/manage-recon-branch/manage-recon-branch.component';
import { ViewReconBranchComponent } from './recon-branch-maintenance/view-recon-branch/view-recon-branch.component';
import { ReconBranchProfileComponent } from './recon-branch-maintenance/recon-branch-profile/recon-branch-profile.component';
import { AddReconSchedulerComponent } from './recon-scheduler/add-recon-scheduler/add-recon-scheduler.component';
import { ReconSchedulerComponent } from './recon-scheduler/recon-scheduler/recon-scheduler.component';
import { ViewReconSchedulerComponent } from './recon-scheduler/view-recon-scheduler/view-recon-scheduler.component';


@NgModule({
    declarations: [
        ReconFileConfigDetailsComponent,
        BatchFileDownloadResponseComponent,
        ReconManagementComponent,
        ManagementReportsComponent,
        ViewManagementReportComponent,
        ExceptionsComponent,
        SubsidiaryComponent,
        AddSubsidiaryComponent,
        ViewSubsidiaryComponent,
        CurrencyComponent,
        AddCurrencyComponent,
        ViewCurrencyComponent,
        ModuleTypesComponent,
        AddModuleTypesComponent,
        ViewModuleTypesComponent,
        ModuleTypeImportDialogComponent,
        GlMaintenanceComponent,
        AddGlMaintenanceComponent,
        ViewGlMaintenanceComponent,
        FileConfigsComponent,
        AddFileConfigsComponent,
        ViewFileConfigsComponent,
        MatchingConfigurationsComponent,
        AddMatchingConfigurationComponent,
        ViewMatchingConfigDialogComponent,
        ViewMatchingConfigurationComponent,


        SummaryListComponent,
        AddSummaryComponent,
        WorksheetCellConfigDialogComponent,
        ViewSummaryComponent,
        SchedulerComponent,
        AddSchedulerComponent,
        ViewSchedulerComponent,
        EditSchedulerComponent,

        ManualBalancesComponent,
        ManualBalanceComponent,
        ViewManualBalanceComponent,
        BulkUploadManualBalanceComponent,
        BulkRejectReasonDialogComponent,

        BranchMaintenanceListComponent,
        AddBranchMaintenanceComponent,
        ViewBranchMaintenanceComponent,
        ManageReconBranchComponent,
        ViewReconBranchComponent,
        ReconBranchProfileComponent,

        ReconSchedulerComponent,
        AddReconSchedulerComponent,
        ViewReconSchedulerComponent

    ],
    imports: [
        CommonModule,
        ConfigurationsRoutingModule,
        MatTableModule,
        MatSlideToggleModule,
        MatProgressBarModule,
        NgApexchartsModule,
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
        MatDialogModule,
        NgxMatSelectSearchModule,
        DragDropModule
    ],
    providers: [
        DatePipe
    ]
})
export class ConfigurationsModule {
}
