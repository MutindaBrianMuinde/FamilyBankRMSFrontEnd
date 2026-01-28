import { Component, OnInit, ViewChild } from "@angular/core";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
import { ModuleTypeHandlerService } from "../../glconfigs/services/module-type-handler.service";
import { NotificationService } from "src/app/data/services/notification.service";
import { ReconService } from "../../recon-status/recon.service";

@Component({
    selector: 'app-recon-management',
    templateUrl: './recon-management.component.html',
    styleUrls: ['./recon-management.component.sass'],
    standalone: false
})
export class ReconManagementComponent implements OnInit {


    selectedModuleTypeId: number | null = null;

  columns = [
    { label: "ID", field: "index" },
    { label: "Recon Date", field: "reconDate" },
    { label: "Process Type", field: "processType" },
    { label: "Processed Time", field: "processingTimeSeconds"},
    { label: "ReconType", field: "reconType"},
    { label: "Module", field: "moduleName"},
    { label: "Total Records", field: "totalRecords" },
    { label: "Total Matched", field: "totalMatches" },
    { label: "Total Unmatched", field: "totalNonMatched" },
    { label: "Manual Matches", field: "manualMatched" },
    { label: "Retry Count", field: "retryCount" },
    { label: "Start Time", field: "startTime" },
  { label: "End Time", field: "endTime" },
    { label: "Status", field: "status", type: "badge" },
  ];
  recons: any[] = [];


  isLoading = true;

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

actions = [
  {
    label: "View",
    icon: "visibility",
    onClick: (row: any) => {
      this.router.navigate(
        ["/users/reconciliation-dashboard"],
        {
          state: {
            reconType: row.reconType,
            moduleName: row.moduleName,
            reconDate: row.reconDate,
            moduleTypeId: row.moduleTypeId // if you have this in your data
          }
        }
      );
    },
  },
];

viewRecon(row: any) {
  const stateData = {
    reconType: row.reconType,
    moduleName: row.moduleName,
    reconDate: row.reconDate,
  };

  this.router.navigate(['/users/reconciliation-dashboard'], { state: stateData });
}

  tableHeaderButtons = [
    { id: "create", label: "Add", icon: "add", variant: "gradient" },
  ];




  

  constructor(
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService,
    private moduleTypeHandler: ModuleTypeHandlerService,
    private reconService: ReconService,
    private notificationService: NotificationService,
  ) {}


  
ngOnInit(): void {
  this.moduleTypeHandler.loadModuleTypes(
    () => {
      if (this.moduleTypes.length > 0) {
        this.selectedModuleTypeId = this.moduleTypes[0].id;
        this.getAllRecons(this.moduleTypes[0].id);
      } else {
        this.isLoading = false;
      }
    },
    (err) => {
      this.snackbar.alertError('Failed to load module types');
      this.isLoading = false;
    }
  );
}





get moduleTypes() {
    return this.moduleTypeHandler.moduleTypes;
  }
  
  get moduleTypeOptions() {
    return this.moduleTypeHandler.moduleTypeOptions;
  }

// Update getAllRecons method
getAllRecons(moduleTypeId: number | null): void {
  if (!moduleTypeId) {
    this.isLoading = false;
    this.recons = [];
    return;
  }
  
  this.isLoading = true;
  this.selectedModuleTypeId = moduleTypeId;

  this.reconService.getReconsByModuleType(this.page, this.size, moduleTypeId).subscribe({
    next: (res) => this.handleReconsResponse(res),
    error: (err) => this.handleError(err),
  });
}

// Add response handler
private handleReconsResponse(res: any[]) {
  this.recons = res.map((recon, index) => ({
    index: index + 1,
    reconDate: recon.reconDate,
    reconType: recon.reconType,
    processType: recon.processType,
    moduleName: recon.moduleName,
    processingTimeSeconds: recon.processingTimeSeconds,
    totalRecords: recon.totalRecords,
     moduleTypeId: recon.moduleTypeId, // Add this if available
    totalMatches: recon.totalMatches || 0,
    totalNonMatched: recon.totalNonMatched || 0,
    manualMatched: recon.manualMatched || 0,
    retryCount: recon.retryCount,
    startTime: recon.startTime,
    endTime: recon.endTime,
    status: recon.status,
  }));

  this.isLoading = false;
}

// Update handleError to use notificationService
private handleError(err: any) {
  this.isLoading = false;
  this.recons = [];
  this.notificationService.alertError(err.error?.message || "Failed to load recons");
}


// Update filter change handler
onModuleTypeFilterChange(moduleTypeId: number | null): void {
  if (moduleTypeId) {
    this.getAllRecons(moduleTypeId);
  }
}


  refresh(): void {
    this.moduleTypeHandler.loadModuleTypes()
  }


  gotoRecon(): void {
    this.router.navigate([
      "/users/reconciliation-dashboard",
    ]);
  }

  onHeaderButton(id: string) {
    if (id === "create") this.gotoRecon();
  }

  confirmDelete(row: any): void {
    const confirmed = confirm(
      `Are you sure you want to delete "${row.moduleName}"?`
    );

    if (!confirmed) return;

    // this.configService.deleteModuleType(row.id).subscribe({
    //   next: () => {
    //     this.snackbar.alertSuccess("Module Type deleted successfully");
    //     this.refresh();
    //   },
    //   error: () => {
    //     this.snackbar.alertError("Failed to delete Module Type");
    //   },
    // });
  }
}
