import { NgModule } from "@angular/core";
import { FileUploadComponent } from "./file-upload/file-upload.component";
import { BreadcrumbComponent } from "./breadcrumb/breadcrumb.component";
import { SharedModule } from "../shared.module";
import { BaseComponent } from "./base/base.component";
import { SpinnerComponent } from "./spinner/spinner.component";
import { DialogErrorComponent } from "./dialog-error/dialog-error.component";
import { MatCardModule } from "@angular/material/card";
import { MatDialogModule } from "@angular/material/dialog";
import { NotificationDialogComponent } from "./notification-dialog/notification-dialog.component";
import { ExceptionsVerificationResponseComponent } from "./exceptions-verification-response/exceptions-verification-response.component";
// import { PerfectScrollbarModule } from "ngx-perfect-scrollbar";
import { MatIconModule } from "@angular/material/icon";
import { VerifyHttumTransactionComponent } from "./verify-httum-transaction/verify-httum-transaction.component";
import { ConfirmDialogComponent } from "./confirm-dialog/confirm-dialog.component";
import { DynamicTablesComponent } from "./dynamic-tables/dynamic-tables.component";
import { CardComponent } from "./card/card.component";
import { DashboardBannerComponent } from "./dashboard-banner/dashboard-banner.component";
import { CommonModule } from "@angular/common";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { DashboardFilterComponent } from "./dashboard-filter/dashboard-filter.component";
import { MaterialModule } from "../material.module";
import { BreakdownCardComponent } from "./breakdown-card/breakdown-card.component";
import { DateRangePickerComponent } from "./date-range-picker/date-range-picker.component";
import { ProgressBarComponent } from "./progress-bar/progress-bar.component";
import { MakerCheckerComponent } from "./maker-checker/maker-checker.component";
import { ReconDashboardCardComponent } from "./recon-dashboard-card/recon-dashboard-card.component";
import { DataIngestionTrendsComponent } from "./data-ingestion-trends/data-ingestion-trends.component";
import { ViewDetailsComponent } from './view-details/view-details.component';
import { CardInputComponent } from './card-input/card-input.component';
import { DynamicTablesInbuiltSearchComponent } from './dynamic-tables-inbuilt-search/dynamic-tables-inbuilt-search.component';
import { IdleWarningComponent } from "./idle-warning/idle-warning.component";
import { GenerateExcelConfirmDialogComponent } from "./generate-excel-confirm-dialog/generate-excel-confirm-dialog.component";
import { RealtimeNotificationToastComponent } from "./realtime-notification-toast/realtime-notification-toast.component";
import { SegmentedBarComponent } from "./segmented-bar/segmented-bar.component";
import { KpiCardComponent } from "./kpi-card/kpi-card.component";
import { GlMatchRateComponent } from "./gl-match-rate/gl-match-rate.component";
import { OpenItemsTrendComponent } from "./open-items-trend/open-items-trend.component";
@NgModule({
  declarations: [
    IdleWarningComponent,
    FileUploadComponent,
    BreadcrumbComponent,
    BaseComponent,
    SpinnerComponent,
    DialogErrorComponent,
    NotificationDialogComponent,
    ExceptionsVerificationResponseComponent,
    VerifyHttumTransactionComponent,
    ConfirmDialogComponent,
    GenerateExcelConfirmDialogComponent,
    DashboardFilterComponent,
    DashboardBannerComponent,
    BreakdownCardComponent,
    DateRangePickerComponent,
    ProgressBarComponent,
    DynamicTablesComponent,
    MakerCheckerComponent,
    DataIngestionTrendsComponent,
    ViewDetailsComponent,
    CardInputComponent,
    DynamicTablesInbuiltSearchComponent,
    RealtimeNotificationToastComponent,
    SegmentedBarComponent,
    GlMatchRateComponent,
    OpenItemsTrendComponent,
  ],
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    SharedModule,
    MatCardModule,
    MatDialogModule,
    MatIconModule,
    CardComponent,
    ReconDashboardCardComponent,
    KpiCardComponent,
    MaterialModule,
    FormsModule,
  ],
  exports: [
    FileUploadComponent,
    BreadcrumbComponent,
    SpinnerComponent,
    DynamicTablesComponent,
    ReconDashboardCardComponent,
    CardComponent,
    GenerateExcelConfirmDialogComponent,
    DashboardBannerComponent,
    DashboardFilterComponent,
    BreakdownCardComponent,
    ProgressBarComponent,
    DataIngestionTrendsComponent,
    ViewDetailsComponent,
    CardInputComponent,
    DynamicTablesInbuiltSearchComponent,
    IdleWarningComponent,
    SegmentedBarComponent,
    KpiCardComponent,
    GlMatchRateComponent,
    OpenItemsTrendComponent,
  ],
})
export class ComponentsModule { }
