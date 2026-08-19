import { Component, OnInit } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ModuleTypeHandlerService } from "../../glconfigs/services/module-type-handler.service";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ReconService } from "../../recon-status/recon.service";
import { PermissionsReference } from "src/app/data/types/permissions-reference";  
import { TokenStorageService } from "src/app/core/service/token-storage.service";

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
    { label: "Recon Type", field: "reconType" },
    { label: "Module Type", field: "moduleName", width: "17ch" },
    { label: "Recon Date", field: "reconDate" },
    { label: "Processing time(s)", field: "processingTimeSeconds" },
    { label: "Retry Count", field: "retryCount" },
    { label: "GL Count", field: "glCount" },
    { label: "Status", field: "status", type: "badge" },
  ];

  columns = [...this.baseColumns];

  recons: any[] = [];
  allUserRecons: any[] = [];
  searchTerm = '';

  isLoading = true;
  totalElements = 0;
  // When the backend returns an overall total (e.g. totalItems), store it here
  serverTotalElements: number | null = null;
  private dashboardModuleTypeId: number | null = null;

  page = 0;
  size = 10;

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
              moduleTypeId: row.moduleTypeId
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
    private route: ActivatedRoute,
    private snackbar: SnackbarService,
    private moduleTypeHandler: ModuleTypeHandlerService,
    private reconService: ReconService,
    private tokenStorage: TokenStorageService,
    private notificationService: NotificationService,
  ) { }

  ngOnInit(): void {
    this.readDashboardNavigationState();

    this.moduleTypeHandler.loadModuleTypes(
      () => {
        if (this.dashboardModuleTypeId !== null) {
          this.page = 0;
          this.selectedModuleTypeId = this.dashboardModuleTypeId;

          this.getAllRecons(this.dashboardModuleTypeId);
        } else {
          this.fetchAllRecons();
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

  private readDashboardNavigationState(): void {
    const navigation = this.router.getCurrentNavigation();

    const moduleTypeId =
      navigation?.extras?.state?.["moduleTypeId"] ??
      history.state?.moduleTypeId ??
      null;

    this.dashboardModuleTypeId =
      moduleTypeId !== null && moduleTypeId !== undefined
        ? Number(moduleTypeId)
        : null;

    console.log(
      "Recon Management received module type ID:",
      this.dashboardModuleTypeId
    );
  }

  private updateColumns(showSession: boolean): void {
    if (showSession) {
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
    this.searchTerm = '';

    this.reconService.getReconsByModuleType(this.page, this.size, moduleTypeId).subscribe({
      next: (res) => this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  private isReconDateSearch(term: string): boolean {
    const trimmed = term.trim();
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  }

  private getCurrentUserFullName(): string {
    const user = this.tokenStorage.getUser();
    return [user?.firstName, user?.lastName]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .map((value) => value.trim())
      .join(' ')
      .trim();
  }

  private handleReconsResponse(res: any) {
    const data = res?.payload || res?.data || [];
    const currentUserFullName = this.getCurrentUserFullName();

    // Filter records by current user
    const filteredData = currentUserFullName
      ? data.filter((recon: any) => {
          const initiatedBy = recon.initiatedBy?.trim().toLowerCase() || '';
          return initiatedBy === currentUserFullName.toLowerCase();
        })
      : data;

    // Store all user's records
    this.allUserRecons = filteredData.map((recon: any) => ({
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
      sessionName: recon.sessionName,
      initiatedBy: recon.initiatedBy,
    }));

    // Prefer server-side total if provided (common keys: totalItems, totalElements, total)
    this.serverTotalElements = res?.totalItems ?? res?.totalElements ?? res?.total ?? null;

    // Set the totalElements used by the pagination UI. If the server provided
    // an overall total, use it; otherwise fall back to the local filtered count.
    this.totalElements = this.serverTotalElements ?? this.allUserRecons.length;

    this.applyPagination();
    this.isLoading = false;
  }

  private searchReconMgt(query: string): void {
    this.isLoading = true;
    this.searchTerm = query;

    const params: any = {
      page: this.page,
      size: this.size,
    };

    if (this.selectedModuleTypeId !== null) {
      params.moduleTypeId = this.selectedModuleTypeId.toString();
    }

    if (this.isReconDateSearch(query)) {
      params.reconDate = query;
    } else {
      params.query = query;
    }

    this.reconService.searchAllReconMgt(params).subscribe({
      next: (res) =>  this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  private applyPagination(): void {
    console.log('Total elements (server or local):', this.totalElements);

    // If the server returned an overall total, assume server-side pagination
    // and that `this.allUserRecons` contains only the records for the current page.
    if (this.serverTotalElements !== null) {
      // Use server page as-is but set a correct index offset for display
      this.recons = this.allUserRecons.map((recon, index) => ({
        ...recon,
        index: this.page * this.size + index + 1,
      }));
    } else {
      // Client-side pagination: slice the full dataset
      const startIdx = this.page * this.size;
      const endIdx = startIdx + this.size;
      const pagedRecords = this.allUserRecons.slice(startIdx, endIdx);

      // Map records with index
      this.recons = pagedRecords.map((recon, index) => ({
        ...recon,
        index: startIdx + index + 1,
      }));
    }

    // Check if any records have sessions
    const hasAnySessions = this.recons.some(r => r.sessionName !== null);
    this.updateColumns(hasAnySessions);
  }

  private handleError(err: any) {
    this.isLoading = false;
    this.recons = [];
    this.allUserRecons = [];
    this.totalElements = 0;
    this.notificationService.alertError(err.error?.message || "Failed to load recons");
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.page = 0;
    this.selectedModuleTypeId = moduleTypeId;

    if (this.searchTerm.trim()) {
      this.searchReconMgt(this.searchTerm);
      return;
    }

    if (moduleTypeId === null) {
      this.fetchAllRecons();
      return;
    }

    this.getAllRecons(moduleTypeId);
  }

  fetchAllRecons(): void {
    this.isLoading = true;
    this.selectedModuleTypeId = null;
    this.searchTerm = '';

    this.reconService.getAllRecons(this.page, this.size).subscribe({
      next: (res) => this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  refresh(): void {
    this.moduleTypeHandler.loadModuleTypes();
  }

  onSearch(searchTerm: string): void {
    this.searchTerm = searchTerm ?? '';
    this.page = 0;
    
    if (this.searchTerm.trim()) {
      this.searchReconMgt(this.searchTerm);
    } else {
      if (this.selectedModuleTypeId !== null) {
        this.getAllRecons(this.selectedModuleTypeId);
      } else {
        this.fetchAllRecons();
      }
    }
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;    
    
    if (this.searchTerm.trim()) {
      this.searchReconMgt(this.searchTerm);
    } else {
      if (this.selectedModuleTypeId !== null) {
        this.getAllRecons(this.selectedModuleTypeId);
      } else {
        this.fetchAllRecons();
      }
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