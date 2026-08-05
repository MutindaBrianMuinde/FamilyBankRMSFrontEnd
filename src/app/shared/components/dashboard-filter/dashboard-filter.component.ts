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

  // Optional initial selection (by id) applied once the corresponding lookup list has loaded —
  // e.g. prefilling from "the module with the latest recon date" without the caller needing to
  // know the name-string values this form's controls are actually keyed by.
  @Input() prefill: DashboardFilters | null = null;

  // When provided, the module dropdown is restricted to exactly this list instead of fetching
  // every module the config API knows about — e.g. only modules the current user has a specific
  // permission on. Shape matches the backend's ModuleNameIdDTO: { id, name, gls: [{id, name, account}] }.
  @Input() allowedModules: any[] | null = null;

  // Explicit opt-in so ngOnInit can tell "allowedModules hasn't arrived yet, but it's coming"
  // apart from "this caller never uses allowedModules at all" — allowedModules itself is always
  // null at ngOnInit time for the former case too, since it's populated from an async parent call.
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
      this.loadSubsidiaries();
    }
    if (this.filterConfig.filterByModuleType) {
      if (this.allowedModules) {
        this.applyAllowedModules();
      } else if (!this.restrictToAllowedModules) {
        this.getModules();
      }
      // else: restrictToAllowedModules is set but allowedModules hasn't arrived yet — wait for
      // ngOnChanges instead of fetching every module and flashing the wrong list first.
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

    // Emit whenever any filter changes, debounced so rapid selections
    // (e.g. picking a date range) don't fire a burst of requests.
    this.filterForm.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      )
      .subscribe(() => this.emitFilters());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['allowedModules'] && this.allowedModules && this.filterConfig?.filterByModuleType) {
      this.applyAllowedModules();
    }
  }

  // Maps the backend's ModuleNameIdDTO shape ({ id, name, gls: [{id, name, account}] }) into the
  // { moduleName, glMaintenances: [{glName, glNumber}] } shape this form/template already expects
  // from getModules()'s own fetch, then populates the dropdown from it instead of calling
  // getAllModuleTypes() — the module list here is scoped to exactly whatever list the caller
  // passed in (e.g. modules the current user has a specific permission on), not every module.
  private applyAllowedModules(searchTerm?: string): void {
    const modules = this.allowedModules || [];
    // allModules always holds the FULL restricted list — filterGLAccountsByModule looks a
    // selected module up in here, and it must still be found after the user clears a search.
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
    // Assumes GlMaintenance has an `id` field — adjust if it's named differently.
    const glAccountId = (this.glAccounts as any[]).find((g) => g.glName === values.glAccount)?.id;

    this.filtersChanged.emit({
      subsidiaryId,
      moduleId,
      glAccountId,
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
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

  // Resolves the id-based `prefill` input into the name-string values this form's controls are
  // actually keyed by, then patches them in. Safe to call more than once (e.g. once per lookup
  // list finishing its own load, in whatever order they resolve) — each section only patches
  // once its own list is populated, and re-patching the same value is a no-op.
  private applyPrefill(): void {
    if (!this.prefill) {
      return;
    }

    if (this.subsidiaries.length && this.prefill.subsidiaryId != null) {
      const subsidiaryName = this.subsidiaries.find((s) => s.id === this.prefill!.subsidiaryId)?.name;
      if (subsidiaryName) {
        this.filterForm.patchValue({ subsidiary: subsidiaryName }, { emitEvent: false });
      }
    }

    if (this.moduleTypes.length && this.prefill.moduleId != null) {
      const moduleName = this.moduleTypes.find((m) => m.id === this.prefill!.moduleId)?.moduleName;
      if (moduleName) {
        // Not emitEvent:false — this needs to fire the moduleType valueChanges listener so
        // glAccounts gets recomputed for the selected module before we resolve glAccount below.
        this.filterForm.patchValue({ moduleType: moduleName });

        if (this.prefill.glAccountId != null) {
          const glName = (this.glAccounts as any[]).find((g) => g.id === this.prefill!.glAccountId)?.glName;
          if (glName) {
            this.filterForm.patchValue({ glAccount: glName }, { emitEvent: false });
          }
        }
      }
    }

    if (this.prefill.startDate) {
      this.filterForm.patchValue(
        { startDate: this.prefill.startDate, endDate: this.prefill.endDate || "" },
        { emitEvent: false },
      );
    }
  }

  getModules(searchTerm?: string): void {
    // The search box calls this on every keystroke — when the module list is restricted, filter
    // the already-loaded restricted list locally instead of hitting the unfiltered fetch below,
    // which would otherwise bypass allowedModules entirely and show every module while typing.
    if (this.restrictToAllowedModules) {
      this.applyAllowedModules(searchTerm);
      return;
    }

    this.isLoading = true;
    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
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

    this.matchingService.getAllGlMaintenances(0, 1000, 'id', 'desc').subscribe({
      next: (res) => {
        const allGLAccounts = res || [];
        const activeGlAccounts = allGLAccounts.filter((sub: any) => sub.status === true);

        // This fetch runs independently of module selection/prefill, and can resolve after a
        // module has already been picked (narrowing glAccounts via filterGLAccountsByModule) —
        // don't clobber that back to every GL account in the system just because this happened
        // to finish last. Re-derive the module-filtered list instead when a module is selected.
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