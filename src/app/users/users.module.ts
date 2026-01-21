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

@NgModule({
  declarations: [
    ReconciliationDashboardComponent,
    ViewReconComponent,
    ReconDashboardTableComponent,
    ManualTriggersComponent,
    InitiateReconComponent,
    TransactionsLookupComponent,
    AddRollbackComponent,
    RollbackComponent,
    RollbackTableComponent
  ],
  imports: [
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
  ],
  providers: [CdkColumnDef, DatePipe],
})
export class UsersModule {}
