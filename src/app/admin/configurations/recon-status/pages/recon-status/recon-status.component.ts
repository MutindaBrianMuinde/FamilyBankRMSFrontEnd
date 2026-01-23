import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { MatDialog } from "@angular/material/dialog";
import { NotificationService } from "src/app/data/services/notification.service";
import { ReconService, StatusCondition, OperationType, ConditionCategory } from "../../recon.service";
import { ConfirmDialogComponent } from "src/app/shared/components/confirm-dialog/confirm-dialog.component";
import { ModuleTypeOption } from "src/app/shared/components/dynamic-tables/dynamic-tables.component";

interface ModuleType {
  id: number;
  name: string;
}

@Component({
  selector: 'app-recon-status',
  templateUrl: './recon-status.component.html',
  styleUrls: ['./recon-status.component.scss'],
  standalone: false,
})
export class ReconStatusComponent implements OnInit {
  statusConditions: StatusCondition[] = [];
  originalData: StatusCondition[] = [];
  moduleTypes: ModuleType[] = [];
  moduleTypeOptions: ModuleTypeOption[] = [];
  selectedModuleTypeId: number | null = null;
  isLoading = true;
  
  columns = [
    { label: "ID", field: "index" },
    { label: "Status Name", field: "statusName" },
    { label: "Reason", field: "reason" },
    { label: "Priority", field: "priority" },
    { 
      label: "Module Type", 
      field: "moduleTypeName",
      formatter: (row: StatusCondition) => row.moduleTypeName || "N/A"
    },
    { 
      label: "Carried Forward", 
      field: "isCarriedForward",
      formatter: (row: StatusCondition) => ({
        text: row.isCarriedForward ? "Yes" : "No",
        badgeClass: row.isCarriedForward ? "badge-success" : "badge-warning",
      })
    },
    { 
      label: "Manual Matching", 
      field: "hasManualMatching",
      formatter: (row: StatusCondition) => ({
        text: row.hasManualMatching ? "Yes" : "No",
        badgeClass: row.hasManualMatching ? "badge-info" : "badge-secondary",
      })
    },
    { 
      label: "Status", 
      field: "status",
      type: "badge",
      formatter: (row: StatusCondition) => ({
        text: row.status ? "Active" : "Inactive",
        badgeClass: row.status ? "badge-success" : "badge-warning",
      })
    },
    { 
      label: "Conditions Count", 
      field: "conditionsCount",
      formatter: (row: StatusCondition) => row.conditions?.length || 0
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: StatusCondition) => this.viewStatusCondition(row),
    },
    {
      label: "Edit",
      icon: "edit",
      onClick: (row: StatusCondition) => this.editStatusCondition(row),
    },
    {
      label: "Delete",
      icon: "delete",
      color: "warn",
      onClick: (row: StatusCondition) => this.deleteStatusCondition(row),
    },
  ];

  tableHeaderButtons = [
    { id: "create", label: "Add Status Condition", icon: "add", variant: "gradient" },
  ];

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private reconService: ReconService,
    private notificationService: NotificationService,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    console.log('ReconStatusComponent initialized');
    console.log('Route path:', this.route.routeConfig?.path);
    console.log('Route snapshot:', this.route.snapshot);
    this.loadModuleTypes();
  }

  // private loadModuleTypes(): void {
  //   this.reconService.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
  //     next: (moduleTypes) => {
  //       this.moduleTypes = moduleTypes;
  //       this.loadStatusConditions();
  //     },
  //     error: (err) => {
  //       console.error('Failed to load module types', err);
  //       this.notificationService.alertError('Failed to load module types');
  //       this.isLoading = false;
  //     }
  //   });
  // }



  loadModuleTypes(): void {
  this.reconService.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
    next: (moduleTypes) => {
      this.moduleTypes = moduleTypes;
      this.prepareModuleTypeOptions();
      this.loadStatusConditions(); // initial load = all
    },
    error: (err) => {
        console.error('Failed to load module types', err);
        this.notificationService.alertError('Failed to load module types');
        this.isLoading = false;
      }
  });
}


  private prepareModuleTypeOptions() {
  this.moduleTypeOptions = this.moduleTypes.map(m => ({
    id: m.id,
    name: m.name
  }));
}
// Update loadStatusConditions to accept optional param
loadStatusConditions(moduleTypeId: number | null = null): void {
  this.isLoading = true;
  this.selectedModuleTypeId = moduleTypeId;

  // Decide which endpoint / params to use
  if (moduleTypeId === null) {
    // Get ALL
    this.reconService.getAllStatusConditions(0, 1000).subscribe({
      next: (res) => this.handleStatusConditionsResponse(res),
      error: (err) => this.handleError(err),
    });
  } else {
    // Get filtered by moduleTypeId
    this.reconService.getReconStatusByModuleType(0, 1000, moduleTypeId).subscribe({
      next: (res) => this.handleStatusConditionsResponse(res),
      error: (err) => this.handleError(err),
    });
  }
}

private handleStatusConditionsResponse(res: StatusCondition[]) {
  this.statusConditions = res.map(condition => ({
    ...condition,
    moduleTypeName: this.moduleTypes.find(m => m.id === condition.moduleTypeId)?.name || "Unknown",
    conditionsCount: condition.conditions?.length || 0,
    status: condition.status ?? condition.isActive ?? true,
  }));
  this.originalData = [...this.statusConditions];
  this.isLoading = false;
}


private handleError(err: any) {
  this.isLoading = false;
  this.notificationService.alertError(err.error?.message || "Failed to load status conditions");
}

// New handler
onModuleTypeFilterChange(moduleTypeId: number | null): void {
  this.loadStatusConditions(moduleTypeId);
}




  refresh(): void {
    this.loadStatusConditions();
  }

  applyFilter(event: Event): void {
    const value = (event.target as HTMLInputElement).value.toLowerCase();
    if (!value) {
      this.statusConditions = [...this.originalData];
      return;
    }
    this.statusConditions = this.originalData.filter((item) =>
      item.statusName?.toLowerCase().includes(value) ||
      item.reason?.toLowerCase().includes(value) ||
      item.moduleTypeName?.toLowerCase().includes(value)
    );
  }

  onHeaderButton(id: string): void {
    if (id === "create") {
      this.addStatusCondition();
    }
  }

  addStatusCondition(): void {
    console.log('Navigating to add...');
    this.router.navigate(['add'], { relativeTo: this.route })
      .then(success => console.log('Add navigation successful:', success))
      .catch(error => console.error('Add navigation failed:', error));
  }

 viewStatusCondition(row: StatusCondition): void {
  console.log('View clicked for row:', row);
  if (row.id) {
    this.router.navigate(['view', row.id], { 
      relativeTo: this.route,
      state: { statusCondition: row }
    });
  } else {
    console.error('Row ID is undefined');
    this.notificationService.alertError('Cannot view: Status condition ID is missing');
  }
}

editStatusCondition(data: StatusCondition): void {
  console.log('Navigating to edit with data:', data);
  this.router.navigate(['edit', data.id], { 
    relativeTo: this.route,
    state: { statusCondition: data }
  });
}
  deleteStatusCondition(data: StatusCondition): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: "520px",
      data: {
        title: "Delete Status Condition",
        message: `Are you sure you want to delete "${data.statusName}"? This action cannot be undone.`,
        confirmText: "Delete",
        cancelText: "Cancel",
      },
    });

    dialogRef.afterClosed().subscribe((confirmed: boolean) => {
      if (confirmed && data.id) {
        this.reconService.deleteStatusCondition(data.id).subscribe({
          next: () => {
            this.notificationService.alertSuccess(
              "Status Condition deleted successfully"
            );
            this.refresh();
          },
          error: (err) => {
            this.notificationService.alertError(
              err.error?.message || "Failed to delete Status Condition"
            );
          },
        });
      }
    });
  }

  getPriorityClass(priority: number): string {
    if (priority <= 3) return 'badge-danger';
    if (priority <= 6) return 'badge-warning';
    return 'badge-info';
  }
}