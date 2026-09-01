import { Component } from "@angular/core";
import { AiMockDataService } from "../../services/ai-mock-data.service";

@Component({
  selector: "app-ai-retrieval-playground",
  templateUrl: "./retrieval-playground.component.html",
  standalone: false,
})
export class RetrievalPlaygroundComponent {
  question = "How do I extract balances from a fixed-width file?";
  floor: number;
  results: any[];
  compare = false;
  loading = false;
  ran = false;

  constructor(mock: AiMockDataService) {
    this.results = mock.retrievalResults;
    this.floor = mock.behaviour.similarityFloor;
  }

  run(): void {
    if (!this.question.trim()) return;
    this.loading = true;
    this.ran = false;
    setTimeout(() => {
      this.loading = false;
      this.ran = true;
    }, 550);
  }

  /** draft profile scores a touch differently, for the compare column */
  draftScore(score: number): number {
    return Math.round(Math.min(0.99, score + 0.04) * 100) / 100;
  }
}
