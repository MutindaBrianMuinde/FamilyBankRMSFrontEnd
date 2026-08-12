import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges, ViewChild } from "@angular/core";
import { FormBuilder, FormGroup } from "@angular/forms";
import { MatDialog } from "@angular/material/dialog";
import { debounceTime, distinctUntilChanged } from "rxjs/operators";
import { DateRangePickerComponent } from "../date-range-picker/date-range-picker.component";
import { SnackbarService } from "../../services/snackbar.service";
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { MatTableDataSource } from "@angular/material/table";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { MatchingConfigurationsService, GlMaintenance } from "src/app/admin/configurations/matching-configurations.service";
import { NotificationService } from "src/app/core/service/notification.service";

export interface DashboardFilters {
  subsidiaryId?: number;
  moduleId?: number;
  glAccountId?: number;
  startDate?: string;
  endDate?: string;
}

@Component({
  selector: "app-dashboard-filter",
  templateUrl: "./dashboard-filter.component.html",
  styleUrl: "./dashboard-filter.component.scss",
  standalone: false,
})
export class DashboardFilterComponent implements OnInit, OnChanges {
  @Input() filterConfig: any = {
    filterBySubsidiary: true,
    filterByModuleType: true,
    filterByGlAccount: true,
    filterByDate: true,
  };

  @Input() prefill: DashboardFilters | null = null
  @Input() allowedModules: any[] | null = null;
  @Input() restrictToAllowedModules = false;

  @Output() filtersChanged = new EventEmitter<DashboardFilters>();

  page = 0;
  size = 1000;
  sortBy = "id";
  direction = "desc";

  subsidiaries: any[] = [];
  moduleTypes: any[] = [];
  allModules: any[] = [];
  glAccounts: GlMaintenance[] = [];
  totalElements: number = 0;
  placeholdername: string = "Select Subsidiary";
  filterForm!: FormGroup;
  isLoading = false;

  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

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
      if (this.allowedModules) {
        this.applySubsidiariesFromAllowedModules();
      } else if (!this.restrictToAllowedModules) {
        this.loadSubsidiaries();
      }
    }
    if (this.filterConfig.filterByModuleType) {
      if (this.allowedModules) {
        this.applyAllowedModules();
      } else if (!this.restrictToAllowedModules) {
        this.getModules();
      }
    }
    if (this.filterConfig.filterByGlAccount) {
      this.loadGLAccounts();
    }

    this.filterForm.get('moduleType')?.valueChanges.subscribe((selectedModuleName: string) => {
      this.filterGLAccountsByModule(selectedModuleName);
      this.filterForm.patchValue({ glAccount: '' }, { emitEvent: false });
      this.syncDateToSelectedModule(selectedModuleName);
    });


    this.filterForm.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe(() => this.emitFilters());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['allowedModules'] && this.allowedModules) {
      if (this.filterConfig?.filterByModuleType) {
        this.applyAllowedModules();
      }
      if (this.filterConfig?.filterBySubsidiary) {
        this.applySubsidiariesFromAllowedModules();
      }
    }
  }

  private applySubsidiariesFromAllowedModules(): void {
    const modules = this.allowedModules || [];
    const subsidiariesById = new Map<number, string>();
    modules.forEach((m: any) => {
      if (m.subsidiaryId != null && !subsidiariesById.has(m.subsidiaryId)) {
        subsidiariesById.set(m.subsidiaryId, m.subsidiaryName);
      }
    });
    this.subsidiaries = Array.from(subsidiariesById, ([id, name]) => ({ id, name }));

    if (this.subsidiaries.length === 1) {
      this.filterForm.patchValue({ subsidiary: this.subsidiaries[0].name });
    }

    this.applyPrefill();
  }

  private applyAllowedModules(searchTerm?: string): void {
    const modules = this.allowedModules || [];
    this.allModules = modules.map((m: any) => ({
      id: m.id,
      moduleName: m.name,
      status: true,
      glMaintenances: (m.gls || []).map((gl: any) => ({
        id: gl.id,
        glName: gl.name,
        glNumber: gl.account,
        status: true,
      })),
    }));

    let visibleModules = this.allModules;
    if (searchTerm && searchTerm.trim()) {
      const term = searchTerm.trim().toLowerCase();
      visibleModules = visibleModules.filter((m: any) => (m.moduleName || '').toLowerCase().includes(term));
    }
    this.moduleTypes = visibleModules.map((m: any) => ({ moduleName: m.moduleName, id: m.id }));

    if (!searchTerm) {
      this.applyPrefill();
    }
  }

  private emitFilters(): void {
    const values = this.filterForm.value;

    const subsidiaryId = this.subsidiaries.find((s) => s.name === values.subsidiary)?.id;
    const moduleId = this.moduleTypes.find((m) => m.moduleName === values.moduleType)?.id;
    const glAccountId = (this.glAccounts as any[]).find((g) => g.glName === values.glAccount)?.id;

    this.filtersChanged.emit({
      subsidiaryId,
      moduleId,
      glAccountId,
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
    });
  }

  // Each module has its own latest successful recon date
  private syncDateToSelectedModule(selectedModuleName: string): void {
    if (!selectedModuleName) {
      return;
    }

    const moduleId = this.moduleTypes.find((m) => m.moduleName === selectedModuleName)?.id;
    const latestReconDate = this.allowedModules?.find((m: any) => m.id === moduleId)?.latestSuccessfulReconDate;

    this.filterForm.patchValue({ startDate: latestReconDate || '', endDate: '' });
  }

  openDatePicker() {
    const dialogRef = this.dialog.open(DateRangePickerComponent, {
      maxHeight: "85vh",
      data: {
        mode: "single-date",
        initialDate: this.filterForm.get('startDate')?.value || undefined,
        initialEndDate: this.filterForm.get('endDate')?.value || undefined,
      },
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
    sortBy: string = "subsidiaryName",
    direction: string = "asc",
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
          this.applyPrefill();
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

  private subsidiaryPrefillApplied = false;
  private modulePrefillApplied = false;
  private datePrefillApplied = false;

  // `prefill` seeds the form once on arrival (e.g. from the dashboard's "Get Started"
  // navigation state). It never changes afterward, but this method gets re-invoked every
  // time `allowedModules` is reassigned (e.g. on dashboard refresh) — so each piece is
  // applied at most once, otherwise it would keep stomping the user's own later selections
  // (notably collapsing a manually-picked date range back to the original single date).
  private applyPrefill(): void {
    if (!this.prefill) {
      return;
    }

    if (!this.subsidiaryPrefillApplied && this.subsidiaries.length && this.prefill.subsidiaryId != null) {
      const subsidiaryName = this.subsidiaries.find((s) => s.id === this.prefill!.subsidiaryId)?.name;
      if (subsidiaryName) {
        this.filterForm.patchValue({ subsidiary: subsidiaryName }, { emitEvent: false });
        this.subsidiaryPrefillApplied = true;
      }
    }

    if (!this.modulePrefillApplied && this.moduleTypes.length && this.prefill.moduleId != null) {
      const moduleName = this.moduleTypes.find((m) => m.id === this.prefill!.moduleId)?.moduleName;
      if (moduleName) {
        this.filterForm.patchValue({ moduleType: moduleName }, { emitEvent: false });
        this.modulePrefillApplied = true;

        if (this.prefill.glAccountId != null) {
          const glName = (this.glAccounts as any[]).find((g) => g.id === this.prefill!.glAccountId)?.glName;
          if (glName) {
            this.filterForm.patchValue({ glAccount: glName }, { emitEvent: false });
          }
        }
      }
    }

    if (!this.datePrefillApplied && this.prefill.startDate) {
      this.filterForm.patchValue(
        { startDate: this.prefill.startDate, endDate: this.prefill.endDate || "" },
        { emitEvent: false },
      );
      this.datePrefillApplied = true;
    }
  }

  getModules(searchTerm?: string): void {
    if (this.restrictToAllowedModules) {
      this.applyAllowedModules(searchTerm);
      return;
    }

    this.isLoading = true;
    this.configService
      .getAllModuleTypes(this.page, this.size, 'moduleName', 'asc')
      .subscribe({
        next: (res: any) => {
          this.allModules = res?.result?.data || res || [];
          let activeModules = this.allModules.filter((module: any) => module.status === true);
          if (searchTerm && searchTerm.trim()) {
            const term = searchTerm.trim().toLowerCase();
            activeModules = activeModules.filter((module: any) => (module.moduleName || '').toLowerCase().includes(term));
          }
          this.moduleTypes = activeModules.map((module: any) => ({
            moduleName: module.moduleName,
            id: module.id
          }));
          this.isLoading = false;
          this.applyPrefill();
        },
        error: (err) => {
          this.snackbar.alertError("Failed to load Module Types" + err.message);
          this.isLoading = false;
        },
      });
  }

  loadGLAccounts(): void {
    this.isLoading = true;

    this.matchingService.getAllGlMaintenances(0, 1000, 'glName', 'asc').subscribe({
      next: (res) => {
        const allGLAccounts = res || [];
        const activeGlAccounts = allGLAccounts.filter((sub: any) => sub.status === true);

        const selectedModuleName = this.filterForm.get('moduleType')?.value;
        if (selectedModuleName) {
          this.filterGLAccountsByModule(selectedModuleName);
        } else {
          this.glAccounts = activeGlAccounts;
        }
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
        this.snackbar.alertError(errorMsg);
      },
    });
  }

  filterGLAccountsByModule(selectedModuleName: string): void {
    if (!selectedModuleName || selectedModuleName.trim() === '') {
      this.glAccounts = [];
      return;
    }

    const selectedModule = this.allModules.find(
      (module: any) => module.moduleName === selectedModuleName
    );

    if (selectedModule && selectedModule.glMaintenances) {
      this.glAccounts = selectedModule.glMaintenances.filter(
        (gl: any) => gl.status === true
      );
    } else {
      this.glAccounts = [];
    }
  }

  checkGlAccountsOnClick() {
    if (this.glAccounts.length === 0) {
      this.snackbar.alertError('No GL accounts found for this module type');
    }
  }
}