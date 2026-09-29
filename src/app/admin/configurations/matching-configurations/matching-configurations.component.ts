import { Component, OnInit, OnDestroy } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import {
  MatchingConfigurationsService,
  MatchingConfig,
  MatchingConfigSearchResult,
} from "../matching-configurations.service";
import { MatDialog } from "@angular/material/dialog";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ViewMatchingConfigDialogComponent } from "../add-matching-configuration/view-matching-config-dialog/view-matching-config-dialog.component";
import { Subject, Observable } from "rxjs";
import { debounceTime, distinctUntilChanged, switchMap } from "rxjs/operators";
import { PermissionsReference } from "src/app/data/types/permissions-reference";

interface ModuleType {
  id: number;
  name: string;
}

@Component({
  selector: "app-matching-configurations",
  templateUrl: "./matching-configurations.component.html",
  styleUrls: ["./matching-configurations.component.sass"],
  standalone: false,
})
export class MatchingConfigurationsComponent implements OnInit, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference;
  private searchSubject = new Subject<string>();
  matchingConfigs: MatchingConfig[] = [];
  originalData: MatchingConfig[] = [];
  moduleTypes: ModuleType[] = [];
  isLoading = true;

  currentPage = 0;
  pageSize = 10;
  sortBy = "id";
  sortDirection = "desc";
  columns = [
    { label: "#", field: "index", width: "5ch" },
    // { label: "Rule Name", field: "matchingConfigName" },
    {
      label: "Module Type",
      field: "moduleTypeName",
      formatter: (row: MatchingConfig) => row.moduleTypeName || "N/A"
    },
    {
      label: 'Pair Identifiers',
      field: 'pairIdentifiersCount'
    },
    {
      label: 'Rules',
      field: 'rulesCount'
    },
    {
      label: "Status",
      field: "status",
      type: "badge",
    },
  ];
  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_MATCHING_CONFIGURATION,
      onClick: (row: any) =>
        this.router.navigate([
          "/admin/configurations/matching-configurations/view",
          row.id,
        ]),
    },
    {
      label: "Edit",
      icon: "edit",
      permission: this.PermissionsReference.EDIT_MATCHING_CONFIGURATION,
      onClick: (row: MatchingConfig) => this.editMatchingConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      permission: this.PermissionsReference.DELETE_MATCHING_CONFIGURATION,
      color: "warn",
      onClick: (row: MatchingConfig) => this.deleteMatchingConfig(row),
    },
  ];
  tableHeaderButtons = [
    {
      id: "create",
      label: "Add Matching Config",
      icon: "add",
      variant: "gradient",
    },
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private matchingService: MatchingConfigurationsService,
    private notificationService: NotificationService,
    private dialog: MatDialog,
  ) { }

  ngOnInit(): void {
    this.loadModuleTypes();
    this.onSearch();
  }

  ngOnDestroy(): void {
    this.searchSubject.complete();
  }

  private loadModuleTypes(): void {
    this.matchingService.getAllModuleTypes(0, 1000, "id", "desc").subscribe({
      next: (moduleTypes) => {
        this.moduleTypes = moduleTypes;
        this.loadMatchingConfigs();
      },
      error: (err) => {
        console.error("Failed to load module types", err);
        this.notificationService.alertError("Failed to load module types");
        this.isLoading = false;
      },
    });
  }

  loadMatchingConfigs(): void {
    this.isLoading = true;
    this.matchingService.getAll().subscribe({
      next: (res: MatchingConfig[]) => {
        // Enrich with moduleTypeName
        this.matchingConfigs = res.map((config) => ({
          ...config,
          moduleTypeName:
            this.moduleTypes.find((m) => m.id === config.moduleTypeId)?.name ||
            "Unknown",
          rulesCount: config.rules?.length || 0,
          pairIdentifiersCount: config.pairIdentifiers?.length || 0,
          duplicateKeysCount: config.duplicateKeys ? 1 : 0,
          chargeIdentifiersCount: config.chargeIdentifiers?.length || 0,
        }));
        this.originalData = [...this.matchingConfigs];
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to load matching configurations",
        );
      },
    });
  }

  refresh(): void {
    this.loadMatchingConfigs();
  }

  onSortChange(event: { field: string; direction: 'asc' | 'desc' | null }): void {
    this.sortBy = event.field || 'id';
    this.sortDirection = event.direction || 'desc';
    this.currentPage = 0;
    this.loadMatchingConfigs();
  }

  onSearch(searchTerm?: string): void {
    if (searchTerm !== undefined) {
      this.searchSubject.next(searchTerm);
      return;
    }

    this.searchSubject.pipe(
      debounceTime(400),
      distinctUntilChanged(),
      switchMap(term => {
        this.isLoading = true;
        this.currentPage = 0;

        if (!term?.trim()) {
          return new Observable(observer => {
            this.loadMatchingConfigs();
            observer.complete();
          });
        }

        return this.matchingService.search({
          searchValue: term.trim(),
          page: this.currentPage,
          size: this.pageSize,
          sortBy: this.sortBy,
          direction: this.sortDirection
        });
      })
    ).subscribe({
      next: (result: MatchingConfigSearchResult) => {
        if (!result) return;
        this.matchingConfigs = result.data.map((config) => ({
          ...config,
          moduleTypeName:
            this.moduleTypes.find((m) => m.id === config.moduleTypeId)?.name ||
            "Unknown",
          rulesCount: config.rules?.length || 0,
          pairIdentifiersCount: config.pairIdentifiers?.length || 0,
          duplicateKeysCount: config.duplicateKeys ? 1 : 0,
          chargeIdentifiersCount: config.chargeIdentifiers?.length || 0,
        }));
        this.isLoading = false;
        this.notificationService.alertSuccess(result.message || 'Search completed');
      },
      error: (err) => {
        this.notificationService.alertError(err.error?.message || 'Search failed');
        this.isLoading = false;
      }
    });
  }

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addMatchingConfig();
    }
  }

  addMatchingConfig(): void {
    this.router.navigate(["add"], { relativeTo: this.route });
  }

  viewMatchingConfig(data: MatchingConfig): void {
    this.dialog.open(ViewMatchingConfigDialogComponent, {
      width: '1100px',
      maxWidth: '95vw',
      panelClass: 'app-maker-checker-dialog',
      data: { config: data }
    });
  }

  editMatchingConfig(data: MatchingConfig): void {
    this.router.navigate(["edit", data.id], { relativeTo: this.route });
  }

  deleteMatchingConfig(data: MatchingConfig): void {
    const ruleName = data.rules?.[0]?.matchingRuleName || 'this matching rule';

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "820px",
      maxWidth: "calc(100vw - 32px)",
      maxHeight: "85vh",

      panelClass: "confirm-dialog-panel",

      autoFocus: false,
      restoreFocus: true,
      disableClose: false,

      data: {
        title: "Delete Matching Rule",
        message: `
        Are you sure you want to delete
        "<strong>${ruleName}</strong>"?
        This will delete the matching rule
        configuration from the system. Please ensure you
        no longer need this configuration before proceeding.
      `,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      this.matchingService.delete(data.id!).subscribe({
        next: () => {
          this.notificationService.alertSuccess(
            "Matching Configuration deleted successfully",
          );
          this.refresh();
        },
        error: (err) => {
          this.notificationService.alertError(
            err.error?.message || "Failed to delete Matching Configuration",
          );
        },
      });
    });
  }
}