import { NgModule } from "@angular/core";
import { CommonModule } from "@angular/common";
import { NgbModule } from "@ng-bootstrap/ng-bootstrap";
import { MatTabsModule } from "@angular/material/tabs";
import { PageLoaderComponent } from "./page-loader/page-loader.component";
import { LoadingBarModule } from '@ngx-loading-bar/core';
import { SharedModule } from "../shared/shared.module";

@NgModule({
  imports: [CommonModule, NgbModule, MatTabsModule, LoadingBarModule, SharedModule],
  declarations: [
    PageLoaderComponent
  ],
  exports: [PageLoaderComponent]
})
export class LayoutModule { }
