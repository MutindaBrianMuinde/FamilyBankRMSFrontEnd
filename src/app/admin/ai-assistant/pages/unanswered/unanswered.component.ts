import { Component } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import { AiMockDataService } from "../../services/ai-mock-data.service";

@Component({
  selector: "app-ai-unanswered",
  templateUrl: "./unanswered.component.html",
  standalone: false,
})
export class UnansweredComponent {
  unanswered: any[];
  constructor(private toastr: ToastrService, mock: AiMockDataService) {
    this.unanswered = mock.unanswered;
  }

  addToKb(u: any): void {
    this.toastr.info(`"${u.question}" flagged for the KB backlog.`, "Added to backlog");
  }
}
