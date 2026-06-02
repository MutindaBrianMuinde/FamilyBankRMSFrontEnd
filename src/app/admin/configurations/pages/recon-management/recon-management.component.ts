import { Component, OnInit } from "@angular/core";
import { Router } from "@angular/router";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { ModuleTypeHandlerService } from "../../glconfigs/services/module-type-handler.service";
import { NotificationService } from "src/app/data/services/notification.service";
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
    // { label: "Process Type", field: "processType" },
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
  allRecons: any[] = [];
  allFilteredRecons: any[] = [];
  searchTerm = '';
  currentSearchQuery = '';

  isLoading = true;
  totalElements = 0;

  page = 0;
  size = 10;
  fetchSize = 1000;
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
    private snackbar: SnackbarService,
    private moduleTypeHandler: ModuleTypeHandlerService,
    private reconService: ReconService,
    private tokenStorage: TokenStorageService,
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

    this.reconService.getReconsByModuleType(this.page, this.fetchSize, moduleTypeId).subscribe({
      next: (res) => this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  private searchReconMgt(query: string): void {
    this.isLoading = true;
    const params: any = {
      page: this.page,
      size: this.fetchSize,
      query: query.trim(),
    };

    if (this.selectedModuleTypeId !== null) {
      params.moduleTypeId = this.selectedModuleTypeId.toString();
    }

    this.reconService.searchAllReconMgt(params).subscribe({
      next: (res) => {
        this.currentSearchQuery = query;
        this.handleReconsResponse(res);
      },
      error: (err) => this.handleError(err),
    });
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
    const data = res?.data || res?.payload || [];
    const list: any[] = Array.isArray(data) ? data : [];
    const currentUserFullName = this.getCurrentUserFullName();
    const filteredRecons = currentUserFullName
      ? list.filter((recon) => {
          const initiatedBy = typeof recon.initiatedBy === 'string' ? recon.initiatedBy.trim().toLowerCase() : '';
          return initiatedBy === currentUserFullName.toLowerCase();
        })
      : list;

    this.allRecons = filteredRecons;
    this.allFilteredRecons = [...filteredRecons];
    this.totalElements = this.allFilteredRecons.length;
    this.applySearchFilter();

    this.isLoading = false;
  }

  private applySearchFilter(): void {
    const term = this.searchTerm.trim().toLowerCase();
    this.allFilteredRecons = !term
      ? [...this.allRecons]
      : this.allRecons.filter((recon) => JSON.stringify(recon).toLowerCase().includes(term));

    this.totalElements = this.allFilteredRecons.length;
    this.loadPagedData();
  }

  private loadPagedData(): void {
    const maxPage = Math.max(0, Math.ceil(this.allFilteredRecons.length / this.size) - 1);
    if (this.page > maxPage) {
      this.page = maxPage;
    }

    const startIdx = this.page * this.size;
    const endIdx = startIdx + this.size;
    const pagedRecons = this.allFilteredRecons.slice(startIdx, endIdx);

    this.recons = pagedRecons.map((recon, index) => {
      let sessionName: string | null = null;
      if (recon.sessions && Array.isArray(recon.sessions) && recon.sessions.length > 0) {
        sessionName = recon.sessions
          .map((s: any) => (typeof s === 'object' ? s.sessionName : s))
          .join(', ');
      } else if (typeof recon.sessionName === 'string' && recon.sessionName.trim()) {
        sessionName = recon.sessionName;
      }

      return {
        index: index + 1 + startIdx,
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
  }

  private handleError(err: any) {
    this.isLoading = false;
    this.recons = [];
    this.notificationService.alertError(err.error?.message || "Failed to load recons");
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.page = 0;
    this.selectedModuleTypeId = moduleTypeId;

    if (moduleTypeId === null) {
      if (this.currentSearchQuery) {
        this.searchReconMgt(this.currentSearchQuery);
      } else {
        this.fetchAllRecons();
      }
    } else {
      if (this.currentSearchQuery) {
        this.searchReconMgt(this.currentSearchQuery);
      } else {
        this.getAllRecons(moduleTypeId);
      }
    }
  }

  fetchAllRecons(): void {
    this.isLoading = true;
    this.selectedModuleTypeId = null;
    this.currentSearchQuery = '';

    this.reconService.getAllRecons(this.page, this.fetchSize).subscribe({
      next: (res) => this.handleReconsResponse(res),
      error: (err) => this.handleError(err),
    });
  }

  refresh(): void {
    this.moduleTypeHandler.loadModuleTypes()
  }

  onSearch(searchTerm: string): void {
    this.searchTerm = searchTerm ?? '';
    this.page = 0;

    if (this.searchTerm.trim()) {
      this.searchReconMgt(this.searchTerm);
    } else if (this.selectedModuleTypeId) {
      this.getAllRecons(this.selectedModuleTypeId);
    } else {
      this.fetchAllRecons();
    }
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.size = event.pageSize;

    if (this.searchTerm.trim()) {
      this.searchReconMgt(this.searchTerm);
    } else if (this.selectedModuleTypeId) {
      this.getAllRecons(this.selectedModuleTypeId);
    } else {
      this.fetchAllRecons();
    }
  }

  applyFilter(event: Event | string): void {
    const value = typeof event === 'string' ? event : (event.target as HTMLInputElement).value;
    this.onSearch(value);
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