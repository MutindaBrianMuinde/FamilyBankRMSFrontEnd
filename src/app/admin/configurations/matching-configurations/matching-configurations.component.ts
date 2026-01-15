import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { MatchingConfigurationsService, MatchingConfig } from "../matching-configurations.service";
import { MatDialog } from '@angular/material/dialog';
import { DeleteConfirmationDialogComponent } from "src/app/shared/components/delete-confirmation-dialog/delete-confirmation-dialog.component";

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
export class MatchingConfigurationsComponent implements OnInit {
  matchingConfigs: MatchingConfig[] = [];
  originalData: MatchingConfig[] = [];
  moduleTypes: ModuleType[] = [];
  isLoading = true;
  columns = [
    { label: "Config Name", field: "matchingConfigName" },
    {
      label: "Module Type",
      field: "moduleTypeName",
      formatter: (row: MatchingConfig) => row.moduleTypeName || "N/A",
    },
    {
      label: "Status",
      field: "status",
      formatter: (row: MatchingConfig) => ({
        text: row.status ? "Active" : "Inactive",
        badgeClass: row.status ? "badge-success" : "badge-warning",
      }),
    },
    {
      label: "Rules Count",
      field: "rulesCount",
    },
    {
      label: "Pair Identifiers Count",
      field: "pairIdentifiersCount",
    },
  ];
  actions = [
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: MatchingConfig) => this.editMatchingConfig(row),
    },
    {
      label: "View",
      icon: "visibility",
      onClick: (row: MatchingConfig) => this.viewMatchingConfig(row),
    },
    {
      label: "Delete",
      icon: "delete",
      color: "warn",
      onClick: (row: MatchingConfig) => this.deleteMatchingConfig(row),
    },
  ];
  tableHeaderButtons = [
    { id: "create", label: "Add Matching Config", icon: "add", variant: "gradient" },
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private matchingService: MatchingConfigurationsService,
    private notificationService: NotificationService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.loadModuleTypes();
  }

  private loadModuleTypes(): void {
    this.matchingService.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
      next: (moduleTypes) => {
        this.moduleTypes = moduleTypes;
        this.loadMatchingConfigs();
      },
      error: (err) => {
        console.error('Failed to load module types', err);
        this.notificationService.alertError('Failed to load module types');
        this.isLoading = false;
      }
    });
  }

  loadMatchingConfigs(): void {
    this.isLoading = true;
    this.matchingService.getAll().subscribe({
      next: (res: MatchingConfig[]) => {
        // Enrich with moduleTypeName
        this.matchingConfigs = res.map(config => ({
          ...config,
          moduleTypeName: this.moduleTypes.find(m => m.id === config.moduleTypeId)?.name || "Unknown",
          rulesCount: config.rules?.length || 0,
          pairIdentifiersCount: config.pairIdentifiers?.length || 0
        }));
        this.originalData = [...this.matchingConfigs];
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.notificationService.alertError(
          err.error?.message || "Failed to load matching configurations"
        );
      },
    });
  }

  refresh(): void {
    this.loadMatchingConfigs();
  }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    if (!value) {
      this.matchingConfigs = [...this.originalData];
      return;
    }
    this.matchingConfigs = this.originalData.filter((item) =>
      item.matchingConfigName?.toLowerCase().includes(value) ||
      item.moduleTypeName?.toLowerCase().includes(value)
    );
  }

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addMatchingConfig();
    }
  }

  addMatchingConfig(): void {
    this.router.navigate(['add'], { relativeTo: this.route });
  }

  viewMatchingConfig(data: MatchingConfig): void {
    this.router.navigate(['view', data.id], { relativeTo: this.route });
  }

  editMatchingConfig(data: MatchingConfig): void {
    this.router.navigate(['edit', data.id], { relativeTo: this.route });
  }

deleteMatchingConfig(data: MatchingConfig): void {
    const dialogRef = this.dialog.open(DeleteConfirmationDialogComponent, {
      disableClose: true,
      width: '420px',
      maxWidth: '90vw',
      panelClass: 'delete-confirmation-dialog',
      data: {
        title: 'Delete Matching Configuration',
        message: 'Are you sure you want to delete this matching configuration?',
        itemName: data.matchingConfigName || 'Unnamed Configuration',
        confirmButtonText: 'Delete Configuration',
        cancelButtonText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (!confirmed) return;

      // User confirmed deletion
      this.matchingService.delete(data.id!).subscribe({
        next: () => {
          this.notificationService.alertSuccess(
            "Matching Configuration deleted successfully"
          );
          this.refresh();
        },
        error: (err) => {
          this.notificationService.alertError(
            err.error?.message || "Failed to delete Matching Configuration"
          );
        },
      });
    });
  }
}