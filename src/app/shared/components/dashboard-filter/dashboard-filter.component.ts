import { Component, Input, ViewChild } from "@angular/core";
import { FormBuilder, FormGroup } from "@angular/forms";
import { MatDialog } from "@angular/material/dialog";
import { DateRangePickerComponent } from "../date-range-picker/date-range-picker.component";
import { SnackbarService } from "../../services/snackbar.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { MatTableDataSource } from "@angular/material/table";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { MatchingConfigurationsService, GlMaintenance } from "src/app/admin/configurations/matching-configurations.service";
import { Subject, finalize, takeUntil } from "rxjs";

@Component({
  selector: "app-dashboard-filter",
  templateUrl: "./dashboard-filter.component.html",
  styleUrl: "./dashboard-filter.component.scss",
  standalone: false,
})
export class DashboardFilterComponent {
  @Input() filterConfig: any = {
    filterBySubsidiary: true,
    filterByModuleType: true,
    filterByGlAccount: true,
    filterByDate: true,
  };

  page = 0;
  size = 1000;
  sortBy = "id";
  direction = "desc";

  subsidiaries: any[] = [];
  moduleTypes: any[] = [];
  allModules: any[] = [];
  selectedModule: any | null = null;
  glAccounts: GlMaintenance[] = [];
  totalElements: number = 0;
  placeholdername: string = "Select Subsidiary";
  filterForm!: FormGroup;
  isLoading = false;
  loadingModuleTypes = false;

  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  private destroy$ = new Subject<void>();

  constructor(
    private formBuilder: FormBuilder,
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private snackbar: SnackbarService,
    private notificationService: NotificationService,
  ) {
    this.filterForm = this.formBuilder.group({
      subsidiary: [""],
      moduleType: [""],
      glAccount: [""],
      startDate: [""],
      endDate: [""],
    });
  }

  ngOnInit() {
    if (this.filterConfig.filterBySubsidiary) {
      this.loadSubsidiaries();
    }
    if (this.filterConfig.filterByModuleType) {
      this.getModules();
    }
    if (this.filterConfig.filterByGlAccount) {
      this.loadGLAccounts();
    }

    // Listen to module type selection changes to filter GL accounts
    this.filterForm.get('moduleType')?.valueChanges.subscribe((selectedModuleName: string) => {
      this.filterGLAccountsByModule(selectedModuleName);
      // Reset GL account selection when module changes
      this.filterForm.patchValue({ glAccount: '' }, { emitEvent: false });
    });
  }

  openDatePicker() {
    const dialogRef = this.dialog.open(DateRangePickerComponent, {
      maxHeight: "85vh",
      data: { mode: "single-date" },
    });

    dialogRef.afterClosed().subscribe((result: any) => {
      if (!result) return;

      if (result.date) {
        this.filterForm.patchValue({ startDate: result.date, endDate: "" });
      } else if (result.start && result.end) {
        this.filterForm.patchValue({
          startDate: result.start,
          endDate: result.end,
        });
      }
    });
  }

  loadSubsidiaries(
    page: number = 0,
    size: number = 50,
    sortBy: string = "",
    direction: string = "desc",
  ) {
    this.isLoading = true;

    this.configService
      .getAllSubsidiaries(page, size, sortBy, direction)
      .subscribe({
        next: (res: any) => {
          const data = res.result?.data || [];
          const activeSubsidiaries = data.filter((sub: any) => sub.status);
          this.subsidiaries = activeSubsidiaries.map((sub: any) => ({
            id: sub.id,
            name: sub.subsidiaryName,
          }));
          if (this.subsidiaries.length === 1) {
            this.filterForm.patchValue({
              subsidiary: this.subsidiaries[0].name,
            });
          }

          this.isLoading = false;
        },
        error: (err: any) => {
          console.error("Error fetching subsidiaries:", err);
          this.isLoading = false;
          this.snackbar.alertError(
            "Failed to load subsidiaries: " + err.message,
          );
        },
      });
  }

  getModules(searchTerm?: string) {
    this.loadingModuleTypes = true;

    const params = {
      page: 0,
      size: 1000,
      direction: 'desc',
      sortBy: 'id',
      keyword: searchTerm ? searchTerm : ''
    };

    this.configService
      .searchAllModuleTypes(params)
      .pipe(
        finalize(() => {
          this.loadingModuleTypes = false;
        }),
        takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          // Store full module objects with their glMaintenances
          this.allModules = res?.data || res || [];
          // Create moduleTypes array with just the module names for display
          this.moduleTypes = this.allModules.filter((module: any) => module.status === true).map((module: any) => ({
            moduleName: module.moduleName,
            id: module.id
          }));
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError("Failed to load Module Types" + err.message);
          this.isLoading = false;
        },
      });
  }

  onModuleChange(moduleId: number): void {
    this.selectedModule = this.moduleTypes.find(m => m.id === moduleId) || null;
  }

  loadGLAccounts(): void {
    this.isLoading = true;

    this.matchingService.getAllGlMaintenances(0, 1000, 'id', 'desc').subscribe({
      next: (res) => {
        const allGLAccounts = res || [];
        this.glAccounts = allGLAccounts.filter((sub: any) => sub.status === true);
        this.totalElements = this.glAccounts.length;

        this.dataSource.data = this.glAccounts;

        setTimeout(() => {
          if (this.paginator) {
            this.dataSource.paginator = this.paginator;
          }
          if (this.sort) {
            this.dataSource.sort = this.sort;
          }
        });

        this.isLoading = false;
      },
      error: (err) => {
        console.error("Error fetching GL accounts:", err);
        this.isLoading = false;
        const errorMsg = err.error?.message || err.message || "Failed to load GL accounts";
        this.notificationService.alertError(errorMsg);
      },
    });
  }

  filterGLAccountsByModule(selectedModuleName: string): void {
    if (!selectedModuleName || selectedModuleName.trim() === '') {
      // If no module is selected, show all GL accounts
      this.glAccounts = [];
      return;
    }

    // Find the selected module in the allModules array
    const selectedModule = this.allModules.find(
      (module: any) => module.moduleName === selectedModuleName
    );

    if (selectedModule && selectedModule.glMaintenances) {
      // Filter GL accounts to only show those associated with the selected module
      this.glAccounts = selectedModule.glMaintenances.filter(
        (gl: any) => gl.status === true
      );
    } else {
      // If module not found or has no GL accounts, show empty
      this.glAccounts = [];
    }
  }

  checkGlAccountsOnClick() {
    if (this.glAccounts.length === 0) {
      this.snackbar.alertError('No GL accounts found for this module type');
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
