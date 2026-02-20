import { Component } from '@angular/core';
import { FormGroup, FormControl, Validators, FormBuilder } from '@angular/forms';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';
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
  constructor(
    private formBuilder: FormBuilder,
    private configService: ConfigshandlerService,
  ) {
    this.accessPolicyForm = this.formBuilder.group({
      accessPolicyName: ['', [Validators.required]],
      accessPolicyDescription: ['', [Validators.required]],
      moduleTypeId: ['', [Validators.required]],
      permissions: [[], [Validators.required]],
    });
  }

  ngOnInit() {
    this.searchModuleTypes();
  }

  searchModuleTypes(searchTerm?: any){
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
  
  displayModuleType(option: any): string {
    return option && typeof option === 'object' ? option.name : (option || '');
  }


  clearModuleFilter(){
    this.accessPolicyForm.get('moduleTypeId')?.setValue('');
  }
  isSelectedModule(): boolean{
    const value = this.accessPolicyForm.get('moduleTypeId')?.value;
    return !!value && typeof value === 'object' && (value as ModuleTypeOption).id !== null;
  }
  onCancel() {}

  //Submit Access Policy
  submitForm() {
    if (this.accessPolicyForm.valid) {
      this.loading = true;
    }
  }
}
