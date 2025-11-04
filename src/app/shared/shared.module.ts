import {ErrorHandler, NgModule} from "@angular/core";
import {CommonModule} from "@angular/common";
import {FormsModule, ReactiveFormsModule} from "@angular/forms";
import {RouterModule} from "@angular/router";
import {NgbModule} from "@ng-bootstrap/ng-bootstrap";

import {MaterialModule} from "./material.module";
import {FeatherIconsModule} from "./components/feather-icons/feather-icons.module";
import {MatSnackBarModule} from "@angular/material/snack-bar";
import {RoleFilterDirective} from "../directivies/role-filter.directive";
import {GlobalErrorHandlerService} from "./services/global-error-handler.service";
import {MatDialogModule} from "@angular/material/dialog";
import {WeakRoleFilterDirective} from "../directivies/weak-role-filter.directive";
import {MatIconModule} from "@angular/material/icon";
import {MatTableModule} from "@angular/material/table";
import {MatTableExporterModule} from "mat-table-exporter";
import {ComponentsModule} from "./components/components.module";
import {MatSortModule} from "@angular/material/sort";
import {MatPaginatorModule} from "@angular/material/paginator";
import {MatMenuModule} from "@angular/material/menu";
import {MatTabsModule} from "@angular/material/tabs";
import {MatRadioModule} from "@angular/material/radio";
import {AdminDashboardModule} from "../admin/dashboard/dashboard.module";
import {MatCardModule} from "@angular/material/card";
import {MatFormFieldModule} from "@angular/material/form-field";
import {MatSelectModule} from "@angular/material/select";
import {MatProgressSpinnerModule} from "@angular/material/progress-spinner";
import {MatCheckboxModule} from "@angular/material/checkbox";
import {PerfectScrollbarModule} from "ngx-perfect-scrollbar";
import {MatChipsModule} from "@angular/material/chips";
import { TranslateModule } from "@ngx-translate/core";

@NgModule({
    declarations: [RoleFilterDirective, WeakRoleFilterDirective],
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        RouterModule,
        NgbModule,
    ],
    exports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        RouterModule,
        NgbModule,
        PerfectScrollbarModule,
        MaterialModule,
        FeatherIconsModule,
        MatSnackBarModule,
        RoleFilterDirective,
        WeakRoleFilterDirective,
        MatIconModule,
        MatMenuModule,
        MatRadioModule,
        MatFormFieldModule,
        MatSelectModule,
        MatTabsModule,
        MatTableModule,
        MatPaginatorModule,
        MatSortModule,
        MatDialogModule,
        MatTableExporterModule,
        MatProgressSpinnerModule,
        MatCardModule,
        MatCheckboxModule,
        MatChipsModule,
        TranslateModule
    ],
    providers: [],
})
export class SharedModule {
}
