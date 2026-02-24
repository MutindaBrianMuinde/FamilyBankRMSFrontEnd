import { ChangeDetectorRef, Component } from '@angular/core';
import { FormGroup, FormControl, Validators, FormBuilder } from '@angular/forms';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
import { AccessPolicy } from '../../data/access-policy-service/access-policy';
import { firstValueFrom } from 'rxjs';
import { MatSelectChange } from '@angular/material/select';
import { access } from 'fs';
@Component({
  selector: 'app-manage-access-policy',
  standalone: false,
  templateUrl: './manage-access-policy.component.html',
  styleUrl: './manage-access-policy.component.scss',
})
export class ManageAccessPolicyComponent {

  accessPolicyForm: FormGroup;
  filteredModuleTypes: any[] = []
  loadingModuleTypes: boolean = false;
  loading: boolean = false;
  draftSaved: boolean = false;
  mode: string = 'create'; // or 'edit'

  //Pagination & Sorting
  page: number = 0;
  size: number = 10;
  direction: string = 'asc';
  sortBy: string = 'id';

  permissionTableColumns: any[] = [
    { label: 'Select', field: 'select', type: 'checkbox' },
    { label: 'Permission Name', field: 'permissionName' },
    { label: 'Permission Description', field: 'permissionDescription' },
    { label: 'Category', field: 'permissionCategory' },
  ]
  
  permissions: any[] = [
    { permissionName: 'CREATE_SUBSIDIARY', permissionCategory: 'CONFIGS' },
    { permissionName: 'VIEW_SUBSIDIARY', permissionCategory: 'CONFIGS' },
    { permissionName: 'EDIT_SUBSIDIARY', permissionCategory: 'CONFIGS' },
    { permissionName: 'DELETE_SUBSIDIARY', permissionCategory: 'CONFIGS' },
    { permissionName: 'CREATE_USER', permissionCategory: 'CONFIGS' },
    { permissionName: 'VIEW_USER', permissionCategory: 'CONFIGS' },
    { permissionName: 'EDIT_USER', permissionCategory: 'CONFIGS' },
    { permissionName: 'DELETE_USER', permissionCategory: 'CONFIGS' },
    { permissionName: 'CREATE_ROLE', permissionCategory: 'CONFIGS' },
    { permissionName: 'VIEW_ROLE', permissionCategory: 'CONFIGS' },
    { permissionName: 'EDIT_ROLE', permissionCategory: 'CONFIGS' },
    { permissionName: 'DELETE_ROLE', permissionCategory: 'CONFIGS' },
    { permissionName: 'CREATE_MODULE_TYPE', permissionCategory: 'CONFIGS' },
    { permissionName: 'VIEW_MODULE_TYPE', permissionCategory: 'CONFIGS' },
    { permissionName: 'EDIT_MODULE_TYPE', permissionCategory: 'CONFIGS' },
    { permissionName: 'DELETE_MODULE_TYPE', permissionCategory: 'CONFIGS' },
  ];


  constructor(
    private formBuilder: FormBuilder,
    private configService: ConfigshandlerService,
    private accessPolicyService: AccessPolicy,
    private cdr: ChangeDetectorRef
  ) {
    this.accessPolicyForm = this.formBuilder.group({
      accessPolicyName: ['', [Validators.required]],
      accessPolicyDescription: ['', [Validators.required]],
      moduleTypeIds: [{}, [Validators.required]],
      allModules: [false, [Validators.required]],
      permissionIds: [[], [Validators.required]],
      allPermissions: [false, [Validators.required]],
    });
  }

  ngOnInit() {
    this.searchPermissions();
    this.searchModuleTypes();
  }


  searchPermissions(searchTerm?: string) {
    console.log('Searching permissions with term:', searchTerm);

    const params = {
      pageNumber: this.page,
      pageSize: this.size,
    };
    if(searchTerm){
      params['permissionName'] = searchTerm;
      // params['permissionCategory'] = searchTerm;
    }

    this.accessPolicyService.searchPermissions(params).subscribe({
      next: (response) => {
        this.permissions = response.result?.content || [];
        console.log('Fetched permissions:', this.permissions);
        this.loading = false;
      },
      error: (error) => {
        console.log('error loading permissions', error);
        this.loading = false;
      }
    });
  }

  searchModuleTypes(searchTerm?: string) {
    console.log('Searching module types with term:', searchTerm);
    const params = {
      page: this.page,
      size: this.size,
      direction: this.direction,
      sortBy: this.sortBy,
      keyword: searchTerm ? searchTerm : ''
    }

    this.configService
      .searchAllModuleTypes(params)
      .subscribe({

        next: (res: any) => {
          console.log(res);
          this.filteredModuleTypes = (res?.data || []).map((item: any) => ({
            id: item.id,
            name: item.moduleName
          }));

          console.log('Fetched module types:', this.filteredModuleTypes);
          this.loading = false;
        },
        error: (err) => {
          console.log("error loading auto reversal", err);
          this.loading = false;
        }
      });
    this.patchNewModulesIfAllSelected();
  }
  onModuleSelected(module: any) {

  }

  handlePermissionSelection(selectedPermissions: any[] | boolean) {
    if (Array.isArray(selectedPermissions)) {
      this.accessPolicyForm.get('permissionIds')?.setValue(selectedPermissions);
      this.accessPolicyForm.get('allPermissions')?.setValue(false);
    } else if ((typeof selectedPermissions === 'boolean') && selectedPermissions === true) {
      this.accessPolicyForm.get('permissionIds')?.setValue([]);
      this.accessPolicyForm.get('allPermissions')?.setValue(true);
    }
  }

  displayModuleType(option: any): string {
    return option && typeof option === 'object' ? option.name : (option || '');
  }


  // clearModuleFilter() {
  //   this.accessPolicyForm.get('moduleTypeId')?.setValue('');
  // }
  isSelectedModule(): boolean {
    const value = this.accessPolicyForm.get('moduleTypeIds')?.value;
    return !!value && typeof value === 'object' && (value as ModuleTypeOption).id !== null;
  }
  onCancel() { }

  //Submit Access Policy
  submitForm() {
    // if (!this.accessPolicyForm.valid) return
    console.log(this.accessPolicyForm.value);
    this.loading = true

    const payload = {
      policyDetails : {
        policyName : this.accessPolicyForm.get('accessPolicyName')?.value,
        policyDescription : this.accessPolicyForm.get('accessPolicyDescription')?.value
      }, 
      moduleIds : Array.from(this.accessPolicyForm.get('moduleTypeIds')?.value),
      permissionIds : (this.accessPolicyForm.get('permissionIds')?.value).map((item: any) => item.id)
    }

    this.accessPolicyService.createAccessPolicy(payload).subscribe({
      next: (response: any) => {
        this.loading = false
      },
      error: (error: any) => {
        console.log('error loading access policies', error);
        this.loading = false;
      }
    })
  }






  isAllSelected = false;
  selectedModuleIds: Set<string> = new Set();

  onModuleSelectionChange(event: MatSelectChange) {
    const values: string[] = event.value;
    console.log("onModuleSelectionChange", values);
    if (values.includes('__all__')) {
      console.log("Returning from onModuleSelectionChange");
      return; // handled by toggleSelectAll
    }

    this.selectedModuleIds = new Set(values);
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(this.selectedModuleIds)
    this.isAllSelected = false;
  }

  toggleSelectAll() {
    if (this.isAllSelected) {
      // Deselect everything
      this.isAllSelected = false;
      this.selectedModuleIds.clear();
      this.accessPolicyForm.get('moduleTypeIds')?.setValue([]);
      this.cdr.detectChanges()
    } else {
      // Select all
      this.isAllSelected = true;
      const allIds = ['__all__', ...this.filteredModuleTypes.map(m => m.id)];
      this.selectedModuleIds = new Set(this.filteredModuleTypes.map(m => m.id));
      this.accessPolicyForm.get('moduleTypeIds')?.setValue(allIds);
    }
  }


  // Call this after backend returns new results while isAllSelected is true
  patchNewModulesIfAllSelected() {
    if (!this.isAllSelected) return;

    const allIds = ['__all__', ...this.filteredModuleTypes.map(m => m.id)];
    this.accessPolicyForm.get('moduleTypeIds')?.setValue(allIds);
    this.selectedModuleIds = new Set(this.filteredModuleTypes.map(m => m.id));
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
}
