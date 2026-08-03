import { CdkColumnDef } from "@angular/cdk/table";
import { CommonModule, DatePipe } from "@angular/common";
import { NgModule } from "@angular/core";
import { MatCardModule } from "@angular/material/card";
import { MatDialogModule } from "@angular/material/dialog";
import { MatIconModule } from "@angular/material/icon";
import { MatMenuModule } from "@angular/material/menu";
import { MatPaginatorModule } from "@angular/material/paginator";
import { MatRadioModule } from "@angular/material/radio";
import { MatSortModule } from "@angular/material/sort";
import { MatTableModule } from "@angular/material/table";
import { ReactiveFormsModule } from "@angular/forms";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatButtonModule } from "@angular/material/button";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatDividerModule } from "@angular/material/divider";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { MatSelectModule } from "@angular/material/select";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatSnackBarModule } from "@angular/material/snack-bar";
import { MatStepperModule } from "@angular/material/stepper";
import { MatTooltipModule } from "@angular/material/tooltip";
import { MatTabsModule } from "@angular/material/tabs";
import { ComponentsModule } from "../shared/components/components.module";
import { SharedModule } from "../shared/shared.module";
import { UsersRoutingModule } from "./users-routing.module";
import { ReconciliationDashboardComponent } from "./reconciliation/reconciliation-dashboard/reconciliation-dashboard.component";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatNativeDateModule } from "@angular/material/core";
import { ViewReconComponent } from "./reconciliation/view-recon/view-recon.component";
import { ReconDashboardTableComponent } from "./reconciliation/recon-dashboard-table/recon-dashboard-table.component";
import { ManualTriggersComponent } from "./manual-triggers/manual-triggers/manual-triggers.component";
import { InitiateReconComponent } from "./manual-triggers/initiate-recon/initiate-recon.component";
import { TransactionsLookupComponent } from "./manual-triggers/transactions-lookup/transactions-lookup.component";
import { AddRollbackComponent } from "./rollback/add-rollback/add-rollback.component";
import { RollbackComponent } from "./rollback/rollback.component";
import { RollbackTableComponent } from "./rollback/rollback-table/rollback-table.component";
import { ViewRollbackComponent } from "./rollback/view-rollback/view-rollback.component";
import { ColumnPreferenceModalComponent } from './reconciliation/column-preference-modal/column-preference-modal.component';
import { DragDropModule } from "@angular/cdk/drag-drop";
import { ManualMatchingMakerCheckerComponent } from "./manual-triggers/manual-matching-maker-checker/manual-matching-maker-checker.component";
import { ViewTransactionComponent } from './manual-triggers/view-transaction/view-transaction.component';
import { RejectReasonDialogComponent } from './manual-triggers/view-transaction/reject-reason-dialog.component';
import { TransactionProfileComponent } from './reconciliation/transaction-profile/transaction-profile.component';
import { EngineContextComponent } from "./engine/engine-context/engine-context.component";
import { AddEngineContextComponent } from "./engine/add-engine-context/add-engine-context.component";
import { ViewEngineContextComponent } from "./engine/view-engine-context/view-engine-context.component";
import { GlReconAnalyticsComponent } from './reconciliation/gl-recon-analytics/gl-recon-analytics.component';
import { VarianceProfileComponent } from './reconciliation/variance-profile/variance-profile.component';
import { SummaryPreviewDialogComponent } from "./reconciliation/summary-preview-dialog/summary-preview-dialog.component";
import { NgxMatSelectSearchModule } from "ngx-mat-select-search";
import { MissingFilesDialogComponent } from "./reconciliation/missing-files-dialog/missing-files-dialog.component";

@NgModule({
  declarations: [
    ReconciliationDashboardComponent,
    ViewReconComponent,
    ReconDashboardTableComponent,
    ManualTriggersComponent,
    EngineContextComponent,
    AddEngineContextComponent,
    InitiateReconComponent,
    TransactionsLookupComponent,
    AddRollbackComponent,
    RollbackComponent,
    RollbackTableComponent,
    ViewRollbackComponent,
    ColumnPreferenceModalComponent,
    GlReconAnalyticsComponent,
    ManualMatchingMakerCheckerComponent,
    ViewTransactionComponent,
    RejectReasonDialogComponent,
    TransactionProfileComponent,
    ViewEngineContextComponent,
    VarianceProfileComponent,
    SummaryPreviewDialogComponent,
    MissingFilesDialogComponent
  ],
  imports: [
    DragDropModule,
    CommonModule,
    UsersRoutingModule,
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
    MatTableModule,
    MatSlideToggleModule,
    MatProgressBarModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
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
    NgxMatSelectSearchModule,
],
  providers: [CdkColumnDef, DatePipe],
})
export class UsersModule { }
