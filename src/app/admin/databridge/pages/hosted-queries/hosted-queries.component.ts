import { Component, OnInit, OnDestroy } from "@angular/core";
import { MatDialog } from "@angular/material/dialog";
import { Subject } from "rxjs";
import { takeUntil } from "rxjs/operators";

import { DatabridgeService, IngestionProfile } from "../../databridge.service";
import { QueryEditorDialogComponent } from "../../dialogs/query-editor-dialog/query-editor-dialog.component";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";

@Component({
  standalone: false,
  selector: "app-hosted-queries",
  templateUrl: "./hosted-queries.component.html",
  styleUrls: ["./hosted-queries.component.scss"],
})
export class HostedQueriesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  queries: IngestionProfile[] = [];
  filteredQueries: IngestionProfile[] = [];
  searchTerm = "";

  columns = [
    { label: "#", field: "index", width: "5ch" },
    { label: "Query Name", field: "name", width: "18ch" },
    { label: "GL Account", field: "glName", width: "16ch" },
    { label: "File Config", field: "fileConfigName", width: "14ch" },
    { label: "Source Type", field: "sourceType", width: "10ch" },
    { label: "Stub", field: "stubName", width: "16ch" },
    { label: "Last Run", field: "lastRunAt", type: "date", width: "13ch" },
    { label: "Last Rows", field: "lastRunRowCount", width: "8ch" },
    { label: "Status", field: "lastRunStatus", type: "badge", width: "9ch" },
  ];

  actions = [
    {
      label: "Edit Query",
      icon: "edit",
      onClick: (row: IngestionProfile) => this.openEditor(row, "edit"),
    },
    {
      label: "Run Query",
      icon: "play_arrow",
      onClick: (row: IngestionProfile) => this.openEditorToRun(row),
    },
  ];

  headerActions = [
    {
      icon: "add",
      label: "New Query",
      tooltip: "Create a new hosted query",
      onClick: () => this.openEditor(null, "add"),
    },
  ];

  constructor(
    private svc: DatabridgeService,
    private dialog: MatDialog,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void {
    this.loadQueries();
  }
  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadQueries(): void {
    this.isLoading = true;
    this.svc
      .getQueries()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (qs) => {
          this.queries = qs.map((q, i) => ({ ...q, index: i + 1 }));
          this.applyFilter();
          this.isLoading = false;
        },
        error: () => {
          this.toast.alertError("Failed to load hosted queries");
          this.isLoading = false;
        },
      });
  }

  applyFilter(): void {
    if (!this.searchTerm.trim()) {
      this.filteredQueries = [...this.queries];
      return;
    }
    const t = this.searchTerm.toLowerCase();
    this.filteredQueries = this.queries.filter(
      (q) =>
        q.name.toLowerCase().includes(t) ||
        (q.glName ?? "").toLowerCase().includes(t) ||
        (q.stubName ?? "").toLowerCase().includes(t),
    );
  }

  openEditor(query: IngestionProfile | null, mode: "add" | "edit"): void {
    const ref = this.dialog.open(QueryEditorDialogComponent, {
      width: "1000px",
      maxWidth: "96vw",
      maxHeight: "94vh",
      panelClass: "app-databridge-dialog",
      disableClose: true,
      data: { query, mode },
    });

    ref.afterClosed().subscribe((result: Partial<IngestionProfile> | null) => {
      if (!result) return;
      if (mode === "edit" && query?.id) {
        this.svc
          .updateQuery(query.id, result)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.toast.alertSuccess("Query updated");
              this.loadQueries();
            },
            error: () => this.toast.alertError("Failed to update query"),
          });
      } else {
        this.svc
          .createQuery(result)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: () => {
              this.toast.alertSuccess("Query created");
              this.loadQueries();
            },
            error: () => this.toast.alertError("Failed to create query"),
          });
      }
    });
  }

  openEditorToRun(query: IngestionProfile): void {
    // Open editor in edit mode — user can run from there
    this.openEditor(query, "edit");
  }

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      SUCCESS: "text-[#2A5CAA] bg-[#2A5CAA]/10",
      FAILED: "text-red-400 bg-[#2A5CAA]/10",
      RUNNING: "text-white bg-[#2A5CAA]",
      PENDING: "text-white bg-[#2A5CAA]",
      DRAFT: "text-yellow-600 bg-yellow-100",
    };
    return map[status] ?? "bg-gray-100 text-gray-500";
  }
}
