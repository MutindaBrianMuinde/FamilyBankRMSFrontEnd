import { Component, OnInit } from "@angular/core";
import { ToastrService } from "ngx-toastr";
import { AiAdminService } from "../../services/ai-admin.service";

@Component({
  selector: "app-ai-behaviour",
  templateUrl: "./behaviour.component.html",
  standalone: false,
})
export class BehaviourComponent implements OnInit {
  b: any = null;
  loading = true;
  saved = false;
  saving = false;

  // Illustrative prompt history (server-side prompt versioning is a later step in 10.13).
  promptHistory = [
    { version: 3, changedBy: "s.kariuki", changedAt: "recent", note: "Tightened citation requirement" },
    { version: 2, changedBy: "s.kariuki", changedAt: "earlier", note: "Added no-guessing clause" },
    { version: 1, changedBy: "system", changedAt: "seed", note: "Initial production prompt" },
  ];

  constructor(private toastr: ToastrService, private api: AiAdminService) {}

  ngOnInit(): void {
    this.api.getRuntimeProfile().subscribe({
      next: (p) => {
        this.b = p;
        this.loading = false;
      },
      error: () => {
        this.toastr.error("Could not load behaviour settings.", "Error");
        this.loading = false;
      },
    });
  }

  save(): void {
    if (!this.b) return;
    this.saving = true;
    this.api.saveRuntimeProfile(this.b).subscribe({
      next: (p) => {
        this.b = p;
        this.saving = false;
        this.saved = true;
        setTimeout(() => (this.saved = false), 2500);
      },
      error: () => {
        this.saving = false;
        this.toastr.error("Save failed.", "Error");
      },
    });
  }

  revert(h: any): void {
    this.b.systemPrompt =
      `[Reverted to v${h.version}] ${h.note}. ` + (this.b.systemPrompt || "").replace(/^\[Reverted[^\]]*\]\s*/, "");
    this.toastr.info(`System prompt reverted to v${h.version}. Save to apply.`, "Reverted");
  }
}
