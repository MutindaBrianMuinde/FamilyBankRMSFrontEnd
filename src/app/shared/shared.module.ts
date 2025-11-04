import {ErrorHandler, NgModule} from "@angular/core";
import {CommonModule} from "@angular/common";
import {FormsModule, ReactiveFormsModule} from "@angular/forms";
import {RouterModule} from "@angular/router";
import {NgbModule} from "@ng-bootstrap/ng-bootstrap";

import {MaterialModule} from "./material.module";
import {FeatherIconsModule} from "./components/feather-icons/feather-icons.module";
import {MatLegacySnackBarModule as MatSnackBarModule} from "@angular/material/legacy-snack-bar";
import {RoleFilterDirective} from "../directivies/role-filter.directive";
import {GlobalErrorHandlerService} from "./services/global-error-handler.service";
import {MatLegacyDialogModule as MatDialogModule} from "@angular/material/legacy-dialog";
import {WeakRoleFilterDirective} from "../directivies/weak-role-filter.directive";
import {MatIconModule} from "@angular/material/icon";
import {MatLegacyTableModule as MatTableModule} from "@angular/material/legacy-table";
import {MatTableExporterModule} from "mat-table-exporter";
import {ComponentsModule} from "./components/components.module";
import {MatSortModule} from "@angular/material/sort";
import {MatLegacyPaginatorModule as MatPaginatorModule} from "@angular/material/legacy-paginator";
import {MatLegacyMenuModule as MatMenuModule} from "@angular/material/legacy-menu";
import {MatLegacyTabsModule as MatTabsModule} from "@angular/material/legacy-tabs";
import {MatLegacyRadioModule as MatRadioModule} from "@angular/material/legacy-radio";
import {AdminDashboardModule} from "../admin/dashboard/dashboard.module";
import {MatLegacyCardModule as MatCardModule} from "@angular/material/legacy-card";
import {MatLegacyFormFieldModule as MatFormFieldModule} from "@angular/material/legacy-form-field";
import {MatLegacySelectModule as MatSelectModule} from "@angular/material/legacy-select";
import {MatLegacyProgressSpinnerModule as MatProgressSpinnerModule} from "@angular/material/legacy-progress-spinner";
import {MatLegacyCheckboxModule as MatCheckboxModule} from "@angular/material/legacy-checkbox";
import {PerfectScrollbarModule} from "ngx-perfect-scrollbar";
import {MatLegacyChipsModule as MatChipsModule} from "@angular/material/legacy-chips";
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
