import { NgModule } from "@angular/core";
import { CommonModule, DatePipe } from "@angular/common";

import { UsersRoutingModule } from "./users-routing.module";
import { ActiveAccountsComponent } from "./pages/active-accounts/active-accounts.component";
import { LockedAccountsComponent } from "./pages/locked-accounts/locked-accounts.component";
import { AddAccountComponent } from "./pages/add-account/add-account.component";
import { ActivateAccountComponent } from "./pages/activate-account/activate-account.component";
import { DeleteAccountComponent } from "./pages/delete-account/delete-account.component";
import { DeletedAccountsComponent } from "./pages/deleted-accounts/deleted-accounts.component";
import { InactiveAccountsComponent } from "./pages/inactive-accounts/inactive-accounts.component";
import { UpdateAccountComponent } from "./pages/update-account/update-account.component";
import { AccountDetailsComponent } from "./pages/account-details/account-details.component";
import { MatLegacyTableModule as MatTableModule } from "@angular/material/legacy-table";
import { MatSortModule } from "@angular/material/sort";
import { MatLegacyPaginatorModule as MatPaginatorModule } from "@angular/material/legacy-paginator";
import { MatTableExporterModule } from "mat-table-exporter";
import { SharedModule } from "src/app/shared/shared.module";
import { ComponentsModule } from "src/app/shared/components/components.module";
import { MatLegacyMenuModule as MatMenuModule } from "@angular/material/legacy-menu";
import { MatIconModule } from "@angular/material/icon";
import { MatLegacyDialogModule as MatDialogModule } from "@angular/material/legacy-dialog";
import { RestoreAccountComponent } from "./pages/restore-account/restore-account.component";
import { MatLegacyProgressSpinnerModule as MatProgressSpinnerModule } from "@angular/material/legacy-progress-spinner";
import { MatLegacyFormFieldModule as MatFormFieldModule } from "@angular/material/legacy-form-field";
import { MatLegacySelectModule as MatSelectModule } from "@angular/material/legacy-select";
import { ModifyAccountComponent } from "./pages/modify-account/modify-account.component";
import { AccountLogsComponent } from "./pages/account-logs/account-logs.component";
import { MatDatepickerModule } from "@angular/material/datepicker";
import { UserWidgetsComponent } from "./pages/user-widgets/user-widgets.component";
import { MatLegacyProgressBarModule as MatProgressBarModule } from "@angular/material/legacy-progress-bar";
import { UnlockAccountComponent } from './pages/unlock-account/unlock-account.component';
import { LockAccountComponent } from './pages/lock-account/lock-account.component';
import { VerifyAccountComponent } from './pages/verify-account/verify-account.component';
import { RolesLookupComponent } from './pages/dialogs/roles-lookup/roles-lookup.component';
import { MatLegacyCardModule as MatCardModule } from "@angular/material/legacy-card";
import { PerfectScrollbarModule } from "ngx-perfect-scrollbar";
import { UsersComponent } from "./pages/users/users.component";
import { AdminUpdateUserPasswordComponent } from './pages/dialogs/admin-update-user-password/admin-update-user-password.component';
import { MatLegacyCheckboxModule as MatCheckboxModule } from "@angular/material/legacy-checkbox";
import { ChangePasswordComponent } from './pages/change-password/change-password.component';
import { ResetPasswordComponent } from './pages/reset-password/reset-password.component';

@NgModule({
  declarations: [
    ActiveAccountsComponent,
    LockedAccountsComponent,
    AddAccountComponent,
    ActivateAccountComponent,
    DeleteAccountComponent,
    DeletedAccountsComponent,
    InactiveAccountsComponent,
    UpdateAccountComponent,
    AccountDetailsComponent,
    RestoreAccountComponent,
    ModifyAccountComponent,
    UserWidgetsComponent,
    AccountLogsComponent,
    UnlockAccountComponent,
    LockAccountComponent,
    VerifyAccountComponent,
    RolesLookupComponent,
    UsersComponent,
    AdminUpdateUserPasswordComponent,
    ChangePasswordComponent,
    ResetPasswordComponent
  ],
  imports: [
    CommonModule,
    UsersRoutingModule,
    MatTableModule,
    MatSortModule,
    MatPaginatorModule,
    MatTableExporterModule,
    SharedModule,
    ComponentsModule,
    MatMenuModule,
    MatIconModule,
    MatFormFieldModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    MatDialogModule,
    MatDatepickerModule,
    MatProgressBarModule,
    MatCardModule,
    PerfectScrollbarModule,
    MatCheckboxModule
  ],
  providers: [
    DatePipe
  ]
})
export class UsersModule {}
