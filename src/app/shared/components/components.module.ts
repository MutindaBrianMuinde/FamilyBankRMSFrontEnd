import { NgModule } from "@angular/core";
import { FileUploadComponent } from "./file-upload/file-upload.component";
import { BreadcrumbComponent } from "./breadcrumb/breadcrumb.component";
import { SharedModule } from "../shared.module";
import { BaseComponent } from './base/base.component';
import { SpinnerComponent } from "./spinner/spinner.component";
import { DialogErrorComponent } from './dialog-error/dialog-error.component';
import {MatLegacyCardModule as MatCardModule} from "@angular/material/legacy-card";
import {MatLegacyDialogModule as MatDialogModule} from "@angular/material/legacy-dialog";
import { NotificationDialogComponent } from './notification-dialog/notification-dialog.component';
import { ExceptionsVerificationResponseComponent } from './exceptions-verification-response/exceptions-verification-response.component';
import { PostTransactionResponseComponent } from './post-transaction-response/post-transaction-response.component';
import {PerfectScrollbarModule} from "ngx-perfect-scrollbar";
import {MatIconModule} from "@angular/material/icon";
import { VerifyHttumTransactionComponent } from './verify-httum-transaction/verify-httum-transaction.component';
import { ConfirmDialogComponent } from './confirm-dialog/confirm-dialog.component';
import { BalancesComponent } from "./balances/balances.component";
import { ReconMgntTableComponent } from "./recon-mgnt-table/recon-mgnt-table.component";

@NgModule({
  declarations: [
    FileUploadComponent,
    BreadcrumbComponent,
    BaseComponent,
    SpinnerComponent,
    DialogErrorComponent,
    NotificationDialogComponent,
    ExceptionsVerificationResponseComponent,
    PostTransactionResponseComponent,
    VerifyHttumTransactionComponent,
    ConfirmDialogComponent,
    BalancesComponent,
    ReconMgntTableComponent
  ],
  imports: [SharedModule, MatCardModule, MatDialogModule, PerfectScrollbarModule, MatIconModule],
  exports: [FileUploadComponent, BreadcrumbComponent, SpinnerComponent, BalancesComponent,ReconMgntTableComponent],
})
export class ComponentsModule {}
