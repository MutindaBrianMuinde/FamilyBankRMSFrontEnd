import { Component } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import { AiMockDataService } from "../../services/ai-mock-data.service";

@Component({
  selector: "app-ai-golden-set",
  templateUrl: "./golden-set.component.html",
  standalone: false,
})
export class GoldenSetComponent {
  g: any;
  running = false;

  constructor(private toastr: ToastrService, mock: AiMockDataService) {
    this.g = mock.goldenSet;
  }

  importQuestions(): void {
    this.toastr.info("Import a CSV of questions with expected source sections.", "Import");
  }

  run(): void {
    this.running = true;
    this.toastr.info(`Running ${this.g.questionCount} questions against the active profile…`, "Golden set");
    setTimeout(() => {
      this.running = false;
      this.g.lastRun = new Date().toISOString().slice(0, 16).replace("T", " ");
      this.toastr.success(`Recall@k ${this.g.recallAtK} · MRR ${this.g.mrr}`, "Run complete");
    }, 1200);
  }
}
