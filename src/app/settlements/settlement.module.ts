import { NgModule } from "@angular/core";
import { SettlementRoutingModule } from "./settlement-routing.module";
import { SettlementDashboardComponent } from "./settlement/settlement-dashboard/settlement-dashboard.component";
import { DragDropModule } from "@angular/cdk/drag-drop";
import { CommonModule, DatePipe } from "@angular/common";
import { SharedModule } from "../shared/shared.module";
import { CdkColumnDef } from "@angular/cdk/table";
import { MatIconModule } from "@angular/material/icon";
import { MatTableModule } from "@angular/material/table";
import { ComponentsModule } from "../shared/components/components.module";
import { MatSortModule } from "@angular/material/sort";
import { MatPaginatorModule } from "@angular/material/paginator";
import { MatMenuModule } from "@angular/material/menu";
import { MatTabsModule } from "@angular/material/tabs";
import { MatDialogModule } from "@angular/material/dialog";
import { MatRadioModule } from "@angular/material/radio";
import { MatCardModule } from "@angular/material/card";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { MatNativeDateModule } from "@angular/material/core";
import { MatSlideToggleModule } from "@angular/material/slide-toggle";
import { MatProgressBarModule } from "@angular/material/progress-bar";
import { MatFormFieldModule } from "@angular/material/form-field";
import { MatInputModule } from "@angular/material/input";
import { MatSelectModule } from "@angular/material/select";
import { MatCheckboxModule } from "@angular/material/checkbox";
import { MatStepperModule } from "@angular/material/stepper";
import { MatAutocompleteModule } from "@angular/material/autocomplete";
import { MatProgressSpinnerModule } from "@angular/material/progress-spinner";
import { MatDividerModule } from "@angular/material/divider";
import { MatTooltipModule } from "@angular/material/tooltip";
import { FormControl, FormGroup, ReactiveFormsModule } from "@angular/forms";
import { MatButtonModule } from "@angular/material/button";
import { MatSnackBarModule } from "@angular/material/snack-bar";
import { Feather } from "angular-feather/icons";
import { SettlementsDashboardTableComponent } from './settlement/settlements-dashboard-table/settlements-dashboard-table.component';

@NgModule({
    declarations: [
        SettlementDashboardComponent,
        SettlementsDashboardTableComponent
    ],
    imports: [
        SettlementRoutingModule,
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
        MatTableModule,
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
    ],
    providers: [CdkColumnDef, DatePipe],
})
export class SettlementModule { }
