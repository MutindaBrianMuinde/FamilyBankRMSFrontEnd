import { NgModule } from "@angular/core";
import { CommonModule } from "@angular/common";
import { NgbModule } from "@ng-bootstrap/ng-bootstrap";
import { MatTabsModule } from "@angular/material/tabs";
import { PageLoaderComponent } from "./page-loader/page-loader.component";
@NgModule({
  imports: [CommonModule, NgbModule, MatTabsModule],
  declarations: [

  ],
  exports:[PageLoaderComponent]
})
export class LayoutModule { }
