import { Component, OnInit } from "@angular/core";
import { DirectionService } from "src/app/core/service/direction.service";
import { SidebarStateService } from "src/app/core/service/sidebar-state.service";

@Component({
  selector: "app-main-layout",
  templateUrl: "./main-layout.component.html",
  styleUrls: [],
  standalone: false,
})
export class MainLayoutComponent implements OnInit {
  direction: string;
  public config: any = {};

  constructor(
    private directoryService: DirectionService,
    public sidebarStateService: SidebarStateService,
  ) {
    this.directoryService.currentData.subscribe((currentData) => {
      if (currentData) {
        this.direction = currentData;
      } else {
        if (sessionStorage.getItem("isRtl")) {
          this.direction = sessionStorage.getItem("isRtl") === "true" ? "rtl" : "ltr";
        } else {
          this.direction = this.config.layout?.rtl ? "rtl" : "ltr";
        }
      }
    });
  }

  ngOnInit(): void { }
}
