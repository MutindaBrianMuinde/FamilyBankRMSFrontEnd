import { Component, OnInit } from "@angular/core";
import { AiAdminService } from "../../services/ai-admin.service";

@Component({
  selector: "app-ai-audit-log",
  templateUrl: "./audit-log.component.html",
  standalone: false,
})
export class AuditLogComponent implements OnInit {
  entries: any[] = [];
  loading = true;

  constructor(private api: AiAdminService) {}

  ngOnInit(): void {
    this.api.listAudit().subscribe({
      next: (list) => {
        this.entries = list || [];
        this.loading = false;
      },
      error: () => (this.loading = false),
    });
  }
}
