import { Component } from "@angular/core";
import { AiMockDataService } from "../../services/ai-mock-data.service";

@Component({
  selector: "app-ai-usage-cost",
  templateUrl: "./usage-cost.component.html",
  standalone: false,
})
export class UsageCostComponent {
  u: any;
  maxCost: number;
  constructor(mock: AiMockDataService) {
    this.u = mock.usageCost;
    this.maxCost = Math.max(...this.u.byDay.map((d: any) => d.cost));
  }
}
