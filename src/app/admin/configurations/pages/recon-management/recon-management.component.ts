import { Component, OnInit } from "@angular/core";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ConfigshandlerService } from "../../glconfigs/services/configshandler.service";
import { ModuleTypeHandlerService } from "../../glconfigs/services/module-type-handler.service";
import { NotificationService } from "src/app/data/services/notification.service";
import { ReconService } from "../../recon-status/recon.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";  

@Component({
  selector: 'app-recon-management',
  templateUrl: './recon-management.component.html',
  styleUrls: ['./recon-management.component.sass'],
  standalone: false
})
export class ReconManagementComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  selectedModuleTypeId: number | null = null;

  private readonly baseColumns = [
    { label: "#", field: "index" },
    { label: "Process Type", field: "processType" },
    { label: "Recon Type", field: "reconType" },
    { label: "Module Type", field: "moduleName" },
    { label: "Recon Date", field: "reconDate" },
    { label: "Processing time(s)", field: "processingTimeSeconds" },
    { label: "Retry Count", field: "retryCount" },
    { label: "GL Count", field: "glCount" },
    { label: "Status", field: "status", type: "badge" },
  ];

  columns = [...this.baseColumns];

  recons: any[] = [];

  isLoading = true;
  totalElements = 0;

  page = 0;
  size = 10;
  sortBy = "id";
  direction = "desc";

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.VIEW_RECON_MANAGEMENT_RECORDS,
      onClick: (row: any) => {
        this.router.navigate(
          ["/users/reconciliation-dashboard/mgt"],
          {
            state: {
             isManagementView: true,
             isGlReconView: false,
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

    this.router.navigate(['/users/reconciliation-dashboard/mgt'], { state: stateData });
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
  ) { }

  ngOnInit(): void {
    this.moduleTypeHandler.loadModuleTypes(
      () => {
        this.fetchAllRecons();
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

  private updateColumns(showSession: boolean): void {
    if (showSession) {
      // Insert Session column after Recon Date (index 4)
      const cols = [...this.baseColumns];
      cols.splice(5, 0, { label: "Session", field: "sessionName" });
      this.columns = cols;
    } else {
      this.columns = [...this.baseColumns];
    }
  }

  getAllRecons(moduleTypeId: number): void {
    this.isLoading = true;
    this.selectedModuleTypeId = moduleTypeId;

    this.reconService.getReconsByModuleType(this.page, this.size, moduleTypeId).subscribe({
      next: (res) => this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  private handleReconsResponse(res: any) {
    const data = res?.payload || [];
    const list: any[] = Array.isArray(data) ? data : [];

    this.totalElements = res?.totalItems ?? list.length;
    this.page = res?.currentPage ?? this.page;

    this.recons = list.map((recon, index) => {
      let sessionName: string | null = null;
      if (recon.sessions && Array.isArray(recon.sessions) && recon.sessions.length > 0) {
        sessionName = recon.sessions
          .map((s: any) => (typeof s === 'object' ? s.sessionName : s))
          .join(', ');
      } else if (typeof recon.sessionName === 'string' && recon.sessionName.trim()) {
        sessionName = recon.sessionName;
      }

      return {
        index: index + 1 + this.page * this.size,
        reconDate: recon.reconDate,
        reconType: recon.reconType,
        processType: recon.processType,
        moduleName: recon.moduleName,
        processingTimeSeconds: recon.processingTimeSeconds,
        glCount: recon.glCount,
        totalRecords: recon.totalRecords,
        moduleTypeId: recon.moduleTypeId,
        totalMatches: recon.totalMatches || 0,
        totalNonMatched: recon.totalNonMatched || 0,
        manualMatched: recon.manualMatched || 0,
        retryCount: recon.retryCount,
        startTime: recon.startTime,
        endTime: recon.endTime,
        status: recon.status,
        sessionName,  
      };
    });

    // Show session column only if at least one recon has a valid session
    const hasAnySessions = this.recons.some(r => r.sessionName !== null);
    this.updateColumns(hasAnySessions);

    this.isLoading = false;
  }

  private handleError(err: any) {
    this.isLoading = false;
    this.recons = [];
    this.notificationService.alertError(err.error?.message || "Failed to load recons");
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    if (moduleTypeId === null) {
      // "All records" selected — fetch without module type filter
      this.fetchAllRecons();
    } else {
      this.getAllRecons(moduleTypeId);
    }
  }

  fetchAllRecons(): void {
    this.isLoading = true;
    this.selectedModuleTypeId = null;

    this.reconService.getAllRecons(this.page, this.size).subscribe({
      next: (res) => this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  refresh(): void {
    this.moduleTypeHandler.loadModuleTypes()
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;
    if (this.selectedModuleTypeId !== null) {
      this.getAllRecons(this.selectedModuleTypeId);
    } else {
      this.fetchAllRecons();
    }
  }

  gotoRecon(): void {
    this.router.navigate([
      "/users/reconciliation-dashboard",
    ]);
  }

  onHeaderButton(id: string) {
    if (id === "create") this.gotoRecon();
  }
}