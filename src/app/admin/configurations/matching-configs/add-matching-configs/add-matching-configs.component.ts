// add-matching-configs.component.ts
import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatchingConfigsService, MatchingConfig } from '../services/matching-configs.service';

interface ModuleType {
  id: number;
  moduleName: string;
  deletedBy?: string | null;
}

@Component({
  selector: 'app-add-matching-configs',
  standalone: false,
  templateUrl: './add-matching-configs.component.html',
  styleUrls: ['./add-matching-configs.component.scss']
})
export class AddMatchingConfigsComponent implements OnInit {
  matchingConfigForm!: FormGroup;
  isSubmitting = false;
  mode: 'add' | 'edit' | 'view' = 'add';
  
  moduleTypes: ModuleType[] = [];
  loadingModuleTypes = false;

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddMatchingConfigsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private matchingConfigService: MatchingConfigsService,
    private snackbar: SnackbarService
  ) {
    this.mode = data?.mode || 'add';
  }

  ngOnInit(): void {
    this.initializeForm();
    
    // Load module types on initialization
    this.loadModuleTypes();
    
    if (this.data?.config) {
      this.populateForm(this.data.config);
    }
  }

  initializeForm(): void {
    this.matchingConfigForm = this.fb.group({
      matchingConfigName: [
        '', 
        [Validators.required, Validators.minLength(3), Validators.maxLength(100)]
      ],
      moduleTypeId: ['', Validators.required],
      status: [true]
    });

    if (this.mode === 'view') {
      this.matchingConfigForm.disable();
    }
  }

  // Load module types from API using the service
  loadModuleTypes(): void {
    if (this.moduleTypes.length > 0) return; // Already loaded
    
    this.loadingModuleTypes = true;
    
    // Try method 1: With pagination parameters
    this.matchingConfigService.getAllModuleTypes(0, 1000, 'id', 'asc').subscribe({
      next: (response) => {
        this.handleModuleTypesResponse(response);
      },
      error: (error) => {
        console.warn('Pagination endpoint failed, trying without pagination...', error);
        
        // If the paginated endpoint fails, try a direct GET without params
        this.loadModuleTypesFallback();
      }
    });
  }

  // Fallback method if paginated endpoint fails
  loadModuleTypesFallback(): void {
    // Try without any parameters (some backends accept this)
    this.matchingConfigService.getAllModuleTypes().subscribe({
      next: (response) => {
        this.handleModuleTypesResponse(response);
      },
      error: (error) => {
        console.error('Both endpoints failed:', error);
        this.snackbar.alertError('Failed to load module types. Please check backend connection.');
        this.loadingModuleTypes = false;
      }
    });
  }

  handleModuleTypesResponse(response: any): void {
    // Handle different response formats
    let data = response;
    
    if (response.result?.data) {
      data = response.result.data;
    } else if (response.data?.content) {
      data = response.data.content;
    } else if (response.content) {
      data = response.content;
    } else if (response.data) {
      data = response.data;
    }
    
    if (Array.isArray(data)) {
      this.moduleTypes = data.map((item: any) => ({
        id: item.id,
        moduleName: item.moduleName || item.name || 'Unknown',
        deletedBy: item.deletedBy
      }));
      
      console.log('Loaded module types:', this.moduleTypes);
    } else if (data && typeof data === 'object') {
      // If it's a single object, wrap it in an array
      this.moduleTypes = [{
        id: data.id,
        moduleName: data.moduleName || data.name || 'Unknown',
        deletedBy: data.deletedBy
      }];
    } else {
      console.warn('Unexpected response format:', response);
      this.moduleTypes = [];
    }
    
    this.loadingModuleTypes = false;
    
    // If in edit/view mode and we have a config, update the dropdown display
    if (this.data?.config && this.data.config.moduleTypeId) {
      this.updateModuleTypeDisplay();
    }
  }

  updateModuleTypeDisplay(): void {
    const moduleType = this.moduleTypes.find(mt => mt.id === this.data.config.moduleTypeId);
    if (moduleType) {
      this.matchingConfigForm.patchValue({
        moduleTypeId: this.data.config.moduleTypeId
      });
    }
  }

  populateForm(config: any): void {
    this.matchingConfigForm.patchValue({
      matchingConfigName: config.matchingConfigName,
      moduleTypeId: config.moduleTypeId,
      status: config.status !== undefined ? config.status : true
    });
  }

  getModuleName(moduleId: number): string {
    const moduleType = this.moduleTypes.find(mt => mt.id === moduleId);
    return moduleType ? moduleType.moduleName : 'N/A';
  }

  onSubmit(): void {
    if (this.matchingConfigForm.invalid || this.mode === 'view') {
      return;
    }

    this.isSubmitting = true;
    const formData: MatchingConfig = this.matchingConfigForm.value;

    if (this.mode === 'add') {
      this.createMatchingConfig(formData);
    } else if (this.mode === 'edit') {
      this.updateMatchingConfig(formData);
    }
  }

  createMatchingConfig(data: MatchingConfig): void {
    this.matchingConfigService.createMatchingConfig(data).subscribe({
      next: (response) => {
        this.snackbar.alertSuccess('Matching configuration created successfully');
        this.isSubmitting = false;
        this.dialogRef.close('success');
      },
      error: (err) => {
        console.error('Error creating matching config:', err);
        const errorMsg = err.error?.message || 'Failed to create matching configuration';
        this.snackbar.alertError(errorMsg);
        this.isSubmitting = false;
      }
    });
  }

  updateMatchingConfig(data: MatchingConfig): void {
    const id = this.data.config.id;
    this.matchingConfigService.updateMatchingConfig(id, data).subscribe({
      next: (response) => {
        this.snackbar.alertSuccess('Matching configuration updated successfully');
        this.isSubmitting = false;
        this.dialogRef.close('success');
      },
      error: (err) => {
        console.error('Error updating matching config:', err);
        const errorMsg = err.error?.message || 'Failed to update matching configuration';
        this.snackbar.alertError(errorMsg);
        this.isSubmitting = false;
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  // Form getters for template
  get matchingConfigName() {
    return this.matchingConfigForm.get('matchingConfigName');
  }

  get moduleTypeId() {
    return this.matchingConfigForm.get('moduleTypeId');
  }
}