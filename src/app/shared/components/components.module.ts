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
import { DynamicTableHeadersComponent } from "./dynamic-table-headers/dynamic-table-headers.component";
import { FormsModule } from "@angular/forms";

@NgModule({
  declarations: [
    FileUploadComponent,
    BreadcrumbComponent,
    BaseComponent,
    SpinnerComponent,
    DialogErrorComponent,
    NotificationDialogComponent,
    ExceptionsVerificationResponseComponent,
    VerifyHttumTransactionComponent,
    ConfirmDialogComponent,
    DynamicTablesComponent,
    DynamicTableHeadersComponent,
  ],
  imports: [SharedModule, MatCardModule, MatDialogModule, MatIconModule, FormsModule],
  exports: [
    FileUploadComponent,
    BreadcrumbComponent,
    SpinnerComponent,
    DynamicTablesComponent,
    DynamicTableHeadersComponent,
  ],
})
export class ComponentsModule {}
