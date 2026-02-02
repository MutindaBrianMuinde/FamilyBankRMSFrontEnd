import { CdkColumnDef } from "@angular/cdk/table";
import { CommonModule, DatePipe } from "@angular/common";
import { NgModule,CUSTOM_ELEMENTS_SCHEMA } from "@angular/core";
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
// import { TranslateModule } from "@ngx-translate/core";
import { OrderedKeyValuePipePipe } from "src/app/ordered-key-value-pipe.pipe";
import { SystemMonitoringComponent } from './system-monitoring/system-monitoring.component';
import { FeatherIconsModule } from "src/app/shared/feather-icons.module";
import { Activity, AlertCircle, BarChart2, CheckCircle, Clock, Cpu, Database, Globe, HardDrive, LucideAngularModule, Mail, RefreshCw, Server, TrendingUp, XCircle, Zap } from "lucide-angular";
import { AirtimeReconComponent } from "./airtime/airtime-recon/airtime-recon.component";
import { AirtimeTableComponent } from "./airtime/airtime-table/airtime-table.component";
import { B2cImtReconComponent } from "./b2c-imt/b2c-imt-recon/b2c-imt-recon.component";
import { B2cImtTableComponent } from "./b2c-imt/b2c-imt-table/b2c-imt-table.component";
import { B2cExcelComponent } from "./b2c-imt/dialogs/b2c-excel/b2c-excel.component";
import { FormsModule } from "@angular/forms";
import { B2cImtViewRecordsComponent } from "./b2c-imt/dialogs/b2c-imt-view-records/b2c-imt-view-records.component";
import { AddHttumConfigComponent } from "./httum-configurations/add-httum-config/add-httum-config.component";
import { HttumConfigComponent } from "./httum-configurations/httum-config/httum-config.component";
import { HttumConfigTableComponent } from "./httum-configurations/httum-config-table/httum-config-table.component";
import { ViewHttumConfigComponent } from "./httum-configurations/view-httum-config/view-httum-config.component";
import { HttumRecordsTableComponent } from "./httum-records/httum-records-table/httum-records-table.component";
import { HttumRecordsComponent } from "./httum-records/httum-records/httum-records.component";
import { AddHttumRecordsComponent } from "./httum-records/dialogs/add-httum-records/add-httum-records.component";
import { ViewHttumRecordsComponent } from "./httum-records/dialogs/view-httum-records/view-httum-records.component";
import { ExcelHttumRecordsComponent } from "./httum-records/dialogs/excel-httum-records/excel-httum-records.component";
import { VerifyHttumComponent } from "./httum-records/dialogs/verify-httum/verify-httum.component";


@NgModule({
  declarations: [
    LandingComponent,
    AuditingComponent,
    OrderedKeyValuePipePipe,
    SystemMonitoringComponent,
    AirtimeReconComponent,
    AirtimeTableComponent,
    B2cImtReconComponent,
    B2cImtTableComponent,
    B2cExcelComponent,
    B2cImtViewRecordsComponent,
    HttumConfigComponent,
    HttumConfigTableComponent,
    AddHttumConfigComponent,
    ViewHttumConfigComponent,
    HttumRecordsTableComponent,
    ViewHttumRecordsComponent,
    HttumRecordsComponent,
    AddHttumRecordsComponent,
    ExcelHttumRecordsComponent,
    VerifyHttumComponent
  ],
  imports: [
    CommonModule,
    FormsModule,
    MatChipsModule,
    DashboardRoutingModule,
    NgApexchartsModule,
    MatIconModule,
    FeatherIconsModule,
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
    LucideAngularModule.pick({ 
      Activity, Database, Mail, HardDrive, Cpu, Clock, 
      TrendingUp, Globe, AlertCircle, CheckCircle, XCircle, 
      RefreshCw, Zap, Server, BarChart2 
    })
  ],
  providers: [CdkColumnDef, DatePipe],
  exports: [LucideAngularModule]  
})
export class AdminDashboardModule { }
