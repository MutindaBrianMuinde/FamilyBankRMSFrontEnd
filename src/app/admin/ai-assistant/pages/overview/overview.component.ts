import { Component, OnInit } from "@angular/core";
import { AiAdminService } from "../../services/ai-admin.service";

@Component({
  selector: "app-ai-overview",
  templateUrl: "./overview.component.html",
  standalone: false,
})
export class OverviewComponent implements OnInit {
  o: any = null;
  loading = true;
  error = "";

  constructor(private api: AiAdminService) {}

  ngOnInit(): void {
    this.api.getOverview().subscribe({
      next: (d) => {
        this.o = this.toView(d);
        this.loading = false;
      },
      error: () => {
        this.error = "Could not load overview.";
        this.loading = false;
      },
    });
  }

  /** Map the flat backend OverviewDto into the shape this template renders. */
  private toView(d: any) {
    return {
      activeProfileName: d.activeProfileName,
      activeProfileStatus: d.activeProfileStatus,
      chunkCount: d.chunkCount,
      documentCount: d.documentCount,
      lastIngestion: d.lastIngestion,
      questionsLast7Days: d.questionsLast7Days,
      belowFloorPct: d.belowFloorPct,
      chatProvider: d.chatProvider,
      embeddingProvider: d.embeddingProvider,
      rebuildInFlight: {
        active: d.rebuildInFlight,
        profileName: d.rebuildProfileName,
        status: "BUILDING",
        progressPct: d.rebuildProgressPct,
        chunksDone: 0,
        chunksTotal: d.chunkCount,
        startedBy: "—",
        etaMinutes: 0,
      },
    };
  }
}
