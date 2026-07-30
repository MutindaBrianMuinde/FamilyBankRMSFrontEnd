import { ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { FormGroup, FormControl, Validators, FormBuilder } from '@angular/forms';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
import { AccessPolicy } from '../../data/access-policy-service/access-policy';
import { filter, finalize, firstValueFrom, takeUntil, } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatSelectChange } from '@angular/material/select';
import { access } from 'fs';
import { ActivatedRoute, Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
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
  permissions: any[] = [];
  selectedModuleIds: Set<string> = new Set();
  isAllSelected = false;

  loadingModuleTypes: boolean = false;
  loading: boolean = false;
  draftSaved: boolean = false;
  mode: string = 'create'; // or 'edit'

  //Pagination & Sorting
  page: number = 0;
  size: number = 10;
  direction: string = 'desc';
  sortBy: string = 'id';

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
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private snackbar: SnackbarService,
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
          this.filteredModuleTypes = (res?.data || []).filter((item: any) => item.status === true).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));

          console.log('Fetched module types:', this.filteredModuleTypes);
          this.loading = false;
          if (this.accessPolicy) this.initializeModuleSelection()
          this.patchNewModulesIfAllSelected();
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
        console.log("Access Policy Response", response);
        this.accessPolicy = response?.result
        if (this.accessPolicy) {
          this.accessPolicyForm.get('id')?.setValue(this.accessPolicy?.policyDetails?.id);
          this.accessPolicyForm.get('accessPolicyName')?.setValue(this.accessPolicy?.policyDetails?.policyName);
          this.accessPolicyForm.get('accessPolicyDescription')?.setValue(this.accessPolicy?.policyDetails?.policyDescription);
          this.accessPolicyForm.get('permissionIds')?.setValue(this.accessPolicy?.permissions);
          this.selectedPermissions = (this.accessPolicy?.permissions || []).map((permisssion: any) => permisssion.id).map(String)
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
    if (!this.filteredModuleTypes || !Array.isArray(this.filteredModuleTypes)) return
    console.log("Initializing Module Selection")
    this.accessPolicy.modules.forEach((selectedModule: any) => {
      const matchingModule = this.filteredModuleTypes.find(module => module.id === selectedModule.id)

      if (matchingModule) {
        this.selectedModuleIds.add(selectedModule.id)
      }
    })
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(Array.from(this.selectedModuleIds));
  }

  onModuleSelectionChange(event: MatSelectChange) {
    const values: string[] = event.value;
    this.selectedModuleIds = new Set(values);
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(values);
    this.isAllSelected = values.length === this.filteredModuleTypes.length;
  }

  toggleSelectAll() {

    console.log("isAllSelected", this.isAllSelected);
    if (this.isAllSelected) {
      console.log("Deselecting....")
      // Deselect everything
      this.selectedModuleIds.clear();
      this.accessPolicyForm.get('moduleTypeIds')?.setValue([]);
      this.isAllSelected = false;
    } else {
      console.log("Selecting...")
      // Select all (ONLY real IDs)

      const allIds = this.filteredModuleTypes.map(m => m.id);
      this.selectedModuleIds = new Set(allIds);
      this.accessPolicyForm.get('moduleTypeIds')?.setValue(allIds);
      this.isAllSelected = true;
    }
  }

  // Call this after backend returns new results while isAllSelected is true
  patchNewModulesIfAllSelected() {
    if (!this.isAllSelected) return;

    const allIds = this.filteredModuleTypes.map(m => m.id);
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(allIds);
    this.selectedModuleIds = new Set(allIds);
  }

  onPanelOpen(isOpen: boolean) {
    if (isOpen && this.isAllSelected) {
      this.patchNewModulesIfAllSelected();
    }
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
    // if (!this.accessPolicyForm.valid) return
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
