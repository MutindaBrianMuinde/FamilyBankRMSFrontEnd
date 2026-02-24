import { Component } from '@angular/core';
import { FormGroup, FormControl, Validators, FormBuilder } from '@angular/forms';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
import { AccessPolicy } from '../../data/access-policy-service/access-policy';
import { firstValueFrom } from 'rxjs';
@Component({
  selector: 'app-manage-access-policy',
  standalone: false,
  templateUrl: './manage-access-policy.component.html',
  styleUrl: './manage-access-policy.component.sass',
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
    private accessPolicyService: AccessPolicy
  ) {
    this.accessPolicyForm = this.formBuilder.group({
      accessPolicyName: ['', [Validators.required]],
      accessPolicyDescription: ['', [Validators.required]],
      moduleTypeId: ['', [Validators.required]],
      allModules: [false, [Validators.required]],
      permissionId: [[], [Validators.required]],
      allPermissions: [false, [Validators.required]],
    });
  }

  ngOnInit() {
    this.searchPermissions('');
    this.searchModuleTypes();
  }


  searchPermissions(searchTerm: string) {
    console.log('Searching permissions with term:', searchTerm);

    const params = {
      page: this.page,
      size: this.size,
      direction: this.direction,
      sortBy: this.sortBy,
      keyword: searchTerm ? searchTerm : ''
    };

    this.accessPolicyService.searchPermissions(params).subscribe({
      next: (response) => {
        this.permissions = response.result?.data || [];
        console.log('Fetched permissions:', this.permissions);
        this.loading = false;
      },
      error: (error) => {
        console.log('error loading permissions', error);
        this.loading = false;
      }
    });
  }

  searchModuleTypes(searchTerm?: any) {
    console.log('Searching module types with term:', searchTerm);
    const params = {
      page: this.page,
      size: this.size,
      direction: this.direction,
      sortBy: this.sortBy,
      keyword: searchTerm ? searchTerm.target.value : ''
    }

    this.configService
      .searchAllModuleTypes(params)
      .subscribe({

        next: (res: any) => {
          this.filteredModuleTypes = (res.result?.data || []).map((item: any) => ({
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
  }

  onModuleSelected(module: any) {

  }

  handlePermissionSelection(selectedPermissions: any[] | boolean) {
    if (Array.isArray(selectedPermissions)) {
      this.accessPolicyForm.get('permissionId')?.setValue(selectedPermissions);
      this.accessPolicyForm.get('allPermissions')?.setValue(false);
    } else if ((typeof selectedPermissions === 'boolean') && selectedPermissions === true) {
      this.accessPolicyForm.get('permissionId')?.setValue([]);
      this.accessPolicyForm.get('allPermissions')?.setValue(true);
    }
  }

  displayModuleType(option: any): string {
    return option && typeof option === 'object' ? option.name : (option || '');
  }


  clearModuleFilter() {
    this.accessPolicyForm.get('moduleTypeId')?.setValue('');
  }
  isSelectedModule(): boolean {
    const value = this.accessPolicyForm.get('moduleTypeId')?.value;
    return !!value && typeof value === 'object' && (value as ModuleTypeOption).id !== null;
  }
  onCancel() { }

  //Submit Access Policy
  submitForm() {
    if (!this.accessPolicyForm.valid) return
    
    this.loading = true 

    this.accessPolicyService.createAccessPolicy(this.accessPolicyForm.value).subscribe({
      next: (response: any) => {
        this.loading = false
      },
      error: (error: any) => {
        console.log('error loading access policies', error);
        this.loading = false;
      }
    })
  }
  
}
