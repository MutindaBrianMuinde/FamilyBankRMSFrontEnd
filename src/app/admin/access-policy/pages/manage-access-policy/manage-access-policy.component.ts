import { ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { FormGroup, Validators, FormBuilder } from '@angular/forms';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { AccessPolicy } from '../../data/access-policy-service/access-policy';
import { finalize } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSelectChange } from '@angular/material/select';
import { ActivatedRoute, Router } from '@angular/router';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-manage-access-policy',
  standalone: false,
  templateUrl: './manage-access-policy.component.html',
  styleUrl: './manage-access-policy.component.scss',
})
export class ManageAccessPolicyComponent {
  protected readonly permissionsReference = PermissionsReference
  accessPolicyForm: FormGroup;
  accessPolicy: any
  filteredModuleTypes: any[] = []
  // Raw server results for the current search keyword. Drives "Attach All"
  // scope and the isAllSelected label (both are filter-scoped).
  moduleSearchResults: any[] = []
  // id -> name cache so modules that are selected but filtered out of the
  // current search can still be rendered (with their checkmark preserved).
  selectedModuleMeta: Map<any, string> = new Map();
  permissions: any[] = [];
  // Persistent source of truth for module selection, independent of the
  // currently visible (searched) list.
  selectedModuleIds: Set<any> = new Set();
  isAllSelected = false;
  // Guards against re-seeding the edit-mode selection on every search keystroke.
  private moduleSelectionInitialized = false;

  // Match option value to form value by string, so a numeric id and a string
  // id (e.g. from the policy payload vs the module list) still line up.
  compareModuleIds = (a: any, b: any): boolean => String(a) === String(b);

  // Stable identity so rebuilding options on each keystroke doesn't tear down
  // and recreate every mat-option (which makes checkmarks flicker/misbehave).
  trackModuleById = (_index: number, moduleType: any) => moduleType.id;

  loadingModuleTypes: boolean = false;
  loading: boolean = false;
  draftSaved: boolean = false;
  mode: string = 'create'; // or 'edit'

  //Pagination & Sorting
  page: number = 0;
  size: number = 10;
  direction: string = 'asc';
  sortBy: string = 'moduleName';

  permissionTableColumns: any[] = [
    { label: 'Select', field: 'select', type: 'checkbox' },
    { label: 'Permission Name', field: 'permissionName' },
    { label: 'Permission Description', field: 'permissionDescription' },
    { label: 'Category', field: 'permissionCategory' },
  ]
  private destroyRef = inject(DestroyRef)
  constructor(
    private formBuilder: FormBuilder,
    private configService: ConfigshandlerService,
    private accessPolicyService: AccessPolicy,
    private route: ActivatedRoute,
    private dialog: MatDialog,
    private router: Router
  ) {
    this.accessPolicyForm = this.formBuilder.group({
      id: [''],
      accessPolicyName: ['', [Validators.required]],
      accessPolicyDescription: ['', [Validators.required]],
      moduleTypeIds: [[],],
      allModules: [false, [Validators.required]],
      permissionIds: [[], [Validators.required]],
      allPermissions: [false, [Validators.required]],
    });
  }

  ngOnInit() {
    this.searchModuleTypes();
    this.searchPermissions();
    //get queryparams
    this.route.queryParams.subscribe(params => {

      //Edit Mode
      if (params.id) {
        this.getAccessPolicyById(params.id);
      }
    })
  }

  selectedCategory: string;
  filterByPermissionCategory(category: string) {
    this.selectedCategory = category

    //Reset Pagination
    this.page = 0
    this.size = 10
    console.log("Selected Category", this.selectedCategory);
    this.searchPermissions()
  }
  pageChangeEvent(event: any) {
    console.log("Page Change Event", event);
    this.page = event.pageNumber;
    this.size = event.pageSize;

    this.searchPermissions()
  }

  permissionSearch: string;
  totalDataCount: number
  //Search Permissions
  searchPermissions(searchTerm?: string) {
    this.permissionSearch = searchTerm
    console.log('Searching permissions with term:', searchTerm);
    this.loading = true
    const params = {
      pageNumber: this.page,
      pageSize: this.size,
    };
    if (this.permissionSearch) {
      params['permissionName'] = this.permissionSearch;
    }
    if (this.selectedCategory) {
      params['permissionCategory'] = this.selectedCategory
    }

    this.accessPolicyService.searchPermissions(params, false).subscribe({
      next: (response) => {
        this.permissions = response.result?.content || [];
        this.totalDataCount = response?.result?.totalElements
        this.selectedPermissions = [...this.accessPolicyForm.get('permissionIds')?.value];
        console.log('Fetched permissions:', this.permissions);
        console.log("Selected permissions,", this.selectedPermissions);
        this.loading = false;
      },
      error: (error) => {
        console.log('error loading permissions', error);
        this.loading = false;
      }
    });
  }
  selectedPermissions: any[] = [];

  //Search Modules
  searchModuleTypes(searchTerm?: string) {
    this.loadingModuleTypes = true
    const params = {
      page: 0,
      size: 1000,
      direction: this.direction,
      sortBy: this.sortBy,
      keyword: searchTerm ? searchTerm : ''
    }

    this.configService
      .searchAllModuleTypes(params)
      .pipe(
        finalize(() => (this.loadingModuleTypes = false)),
        takeUntilDestroyed(this.destroyRef))
      .subscribe({

        next: (res: any) => {
          console.log(res);
          this.moduleSearchResults = (res?.data || []).filter((item: any) => item.status === true).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));
          // Cache names so filtered-out selections can still be rendered later.
          this.moduleSearchResults.forEach((m) => this.selectedModuleMeta.set(m.id, m.name));
          this.filteredModuleTypes = this.buildVisibleOptions(this.moduleSearchResults);

          console.log('Fetched module types:', this.filteredModuleTypes);
          this.loading = false;
          if (this.accessPolicy && !this.moduleSelectionInitialized) this.initializeModuleSelection()
          this.recomputeIsAllSelected();
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.loading = false;
        }
      });
  }

  //Get Access Policy By Id
  getAccessPolicyById(id: string) {
    this.loading = true
    this.accessPolicyService.getAccessPolicy({ policyId: id }, true).subscribe({

      next: (response) => {
        this.loading = false
        this.accessPolicy = response?.result
        console.log("Access Policy",this.accessPolicy)
        if (this.accessPolicy) {
          this.accessPolicyForm.get('id')?.setValue(this.accessPolicy?.policyDetails?.id);
          this.accessPolicyForm.get('accessPolicyName')?.setValue(this.accessPolicy?.policyDetails?.policyName);
          this.accessPolicyForm.get('accessPolicyDescription')?.setValue(this.accessPolicy?.policyDetails?.policyDescription);
          this.selectedPermissions = (this.accessPolicy?.permissions || []).map((permisssion: any) => permisssion.id).map(String)
          this.accessPolicyForm.get('permissionIds')?.setValue(this.selectedPermissions);
          console.log("Selected Permissions", this.selectedPermissions);
          this.initializeModuleSelection()
        }
      },
      error: (error) => {
        console.log('error loading permissions', error);
        this.loading = false;
      }
    })
  }

  initializeModuleSelection() {
    if (!this.accessPolicy?.modules || !Array.isArray(this.accessPolicy.modules)) return
    console.log("Initializing Module Selection")
    this.accessPolicy.modules.forEach((selectedModule: any) => {
      this.selectedModuleIds.add(selectedModule.id)
      const name = selectedModule.moduleName || selectedModule.name
      if (name) this.selectedModuleMeta.set(selectedModule.id, name)
    })
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(Array.from(this.selectedModuleIds));
    // Re-render so already-selected modules show even if outside the search.
    this.filteredModuleTypes = this.buildVisibleOptions(this.moduleSearchResults);
    this.recomputeIsAllSelected();
    this.moduleSelectionInitialized = true;
  }

  // Build the rendered option list: the current search results plus any
  // already-selected modules that fell outside the search, so Material keeps
  // their checkmark and never drops them from the control value.
  private buildVisibleOptions(results: any[]): any[] {
    const options = new Map<any, any>();
    results.forEach((m) => options.set(m.id, m));
    this.selectedModuleIds.forEach((id) => {
      if (!options.has(id)) {
        options.set(id, { id, name: this.selectedModuleMeta.get(id) ?? id });
      }
    });
    return Array.from(options.values());
  }

  // isAllSelected is display-only and scoped to the current search results.
  private recomputeIsAllSelected() {
    this.isAllSelected =
      this.moduleSearchResults.length > 0 &&
      this.moduleSearchResults.every((m) => this.selectedModuleIds.has(m.id));
  }

  onModuleSelectionChange(event: MatSelectChange) {
    // Every selected module has a rendered option (search results + pinned
    // selections), so the control value is authoritative for the whole set.
    const values: any[] = event.value || [];
    this.selectedModuleIds = new Set(values);
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(values);
    this.recomputeIsAllSelected();
  }

  toggleSelectAll() {
    // "Attach All" / "Deselect All" applies only to the current search results.
    const searchIds = this.moduleSearchResults.map((m) => m.id);
    const allVisibleSelected =
      searchIds.length > 0 && searchIds.every((id) => this.selectedModuleIds.has(id));

    if (allVisibleSelected) {
      searchIds.forEach((id) => this.selectedModuleIds.delete(id));
    } else {
      searchIds.forEach((id) => this.selectedModuleIds.add(id));
    }
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(Array.from(this.selectedModuleIds));
    this.recomputeIsAllSelected();
  }

  hasSelectedModules(): boolean {
    return this.selectedModuleIds.size > 0 || this.isAllSelected;
  }

  clearModuleFilter() {
    this.accessPolicyForm.get('moduleTypeIds')?.setValue([]);
    this.selectedModuleIds.clear();
    this.isAllSelected = false;
  }

  //Handle Permission Selection from the Table
  handlePermissionSelection(selectedPermissions: Set<String>) {
    if (selectedPermissions) {
      this.selectedPermissions = Array.from(selectedPermissions)
      console.log(" Received Selected Permissions", this.selectedPermissions);
      this.accessPolicyForm.get('permissionIds')?.setValue(this.selectedPermissions);
      this.accessPolicyForm.get('allPermissions')?.setValue(false);
    }
  }

  //Submit Access Policy
  submitForm() {
    console.log(this.accessPolicyForm.value);
    this.loading = true

    const payload = {
      policyDetails: {
        id: this.accessPolicyForm.get('id')?.value,
        policyName: this.accessPolicyForm.get('accessPolicyName')?.value,
        policyDescription: this.accessPolicyForm.get('accessPolicyDescription')?.value
      },
      moduleIds: this.accessPolicyForm.get('moduleTypeIds')?.value,
      permissionIds: (this.accessPolicyForm.get('permissionIds')?.value || []).map(Number)
    }

    //Update Policy
    if (this.accessPolicy) {
      this.accessPolicyService.updateAccessPolicy(payload, true).subscribe({
        next: (response: any) => {
          this.loading = false
          this.router.navigate(['/admin/access-policies/view'])
        },
        error: (error: any) => {
          this.loading = false
        }
      })
    }
    //Create Policy
    else {
      this.accessPolicyService.createAccessPolicy(payload, true).subscribe({
        next: (response: any) => {
          this.loading = false
          this.router.navigate(['/admin/access-policies/view'])

        },
        error: (error: any) => {
          console.log('error loading access policies', error);
          this.loading = false;
        }
      })
    }
  }

  //Back to View All Policies
  onCancel(): void {
    if (this.accessPolicyForm.dirty) {
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        disableClose: true,
        width: "520px",

        maxWidth: "90vw",
        panelClass: "app-confirm-dialog",
        data: {
          title: "Unsaved Changes",
          message:
            "You have unsaved changes. If you leave now, your changes will be lost.",
          confirmText: "Leave",
          cancelText: "Stay",
        },
      });

      dialogRef.afterClosed().subscribe((confirmed) => {
        if (confirmed) {
          this.router.navigate(["/admin/access-policies/view"]);
        }
      });
    } else {
      this.router.navigate(["/admin/access-policies/view"]);
    }
  }
}