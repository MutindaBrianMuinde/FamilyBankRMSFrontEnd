import { CdkColumnDef } from "@angular/cdk/table";
import { CommonModule, DatePipe } from "@angular/common";
import { NgModule } from "@angular/core";
import { MatButtonModule } from "@angular/material/button";
import { MatCardModule } from "@angular/material/card";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatDialogModule } from "@angular/material/dialog";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatIconModule } from "@angular/material/icon";
import { MatMenuModule } from "@angular/material/menu";
import { MatPaginatorModule } from "@angular/material/paginator";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { MatRadioModule } from "@angular/material/radio";
import { MatSelectModule } from "@angular/material/select";
import { MatSortModule } from "@angular/material/sort";
import { MatTableModule } from "@angular/material/table";
import { MatTabsModule } from "@angular/material/tabs";
import { MatTooltipModule } from "@angular/material/tooltip";
import { NgApexchartsModule } from "ng-apexcharts";
import { ComponentsModule } from "src/app/shared/components/components.module";
import { SharedModule } from "../../shared/shared.module";
import { DashboardRoutingModule } from "./dashboard-routing.module";
import { AuditingComponent } from "./auditing/components/auditing/auditing.component";
import { LandingComponent } from "./landing/landing.component";
import { MatChipsModule } from '@angular/material/chips';
import { TranslateModule } from "@ngx-translate/core";
import { OrderedKeyValuePipePipe } from "src/app/ordered-key-value-pipe.pipe";
import { SystemMonitoringComponent } from './system-monitoring/system-monitoring.component';


@NgModule({
  declarations: [
    LandingComponent,
    AuditingComponent,
    OrderedKeyValuePipePipe,
    SystemMonitoringComponent,
  ],
  imports: [
    CommonModule,
    MatChipsModule,
    DashboardRoutingModule,
    NgApexchartsModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatTooltipModule,
    MatProgressBarModule,
    ComponentsModule,
    SharedModule,
    MatFormFieldModule,
    MatSelectModule,
    MatTableModule,
    MatTabsModule,
    MatTableModule,
    MatPaginatorModule,
    MatSortModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    MatCardModule,
    MatCheckboxModule,
    MatRadioModule,
    CommonModule,
    TranslateModule
  ],
  providers: [CdkColumnDef, DatePipe],
})
export class AdminDashboardModule { }
