import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { HostListener } from '@angular/core';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatchingRuleConfigsService, MatchingRuleConfig } from '../services/matching-rules-configs.service';

interface MatchingConfig {
  id: number;
  matchingConfigName: string;
  deletedBy?: string | null;
}
interface Column {
  id: number;
  columnName: string;
}

@Component({
  selector: 'app-add-matching-rules-config',
  standalone: false,
  templateUrl: './add-matching-rules-config.component.html',
  styleUrls: ['./add-matching-rules-config.component.scss']
})
export class AddMatchingRulesConfigComponent implements OnInit {
  matchingRuleConfigForm!: FormGroup;
  isSubmitting = false;
  mode: 'add' | 'edit' | 'view' = 'add';
  matchingConfigs: MatchingConfig[] = [];
  loadingMatchingConfigs = false;
  columns: Column[] = [];
  loadingColumns = false; 

  constructor(
    private fb: FormBuilder,
    private dialogRef: MatDialogRef<AddMatchingRulesConfigComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private matchingRuleConfigService: MatchingRuleConfigsService,
    private snackbar: SnackbarService
  ) {
    this.mode = data?.mode || 'add';
  }

  ngOnInit(): void {
    this.initializeForm();

    // load lists early so view mode can show names
    this.loadMatchingConfigs();
    this.loadColumns();

    if (this.data?.config) {
      this.populateForm(this.data.config);
    }
  }

  initializeForm(): void {
    this.matchingRuleConfigForm = this.fb.group({
      matchingRuleName: [
        '',
        [Validators.required, Validators.minLength(3), Validators.maxLength(100)]
      ],
      matchingConfigId: ['', Validators.required],
      sourceColumns: [[], Validators.required], 
      destinationColumns: [[], Validators.required], 
      sourceColumnsTranType: [''],
      destinationColumnsTranType: [''],
      tolerance: [0, [Validators.required, Validators.min(0)]],
      priority: [0, [Validators.required, Validators.min(0)]],
      status: [true]
    });

    if (this.mode === 'view') {
      // disable controls so fields appear readonly; still keep controls present
      this.matchingRuleConfigForm.disable();
    }
  }

  loadMatchingConfigs(): void {
    if (this.matchingConfigs.length > 0) return;

    this.loadingMatchingConfigs = true;

    this.matchingRuleConfigService.getAllMatchingConfigs(0, 1000, 'id', 'asc').subscribe({
      next: (response) => {
        this.handleMatchingConfigsResponse(response);
      },
      error: (error) => {
        console.warn('Pagination endpoint failed, trying without pagination...', error);
        this.loadMatchingConfigsFallback();
      }
    });
  }

  loadMatchingConfigsFallback(): void {
    this.matchingRuleConfigService.getAllMatchingConfigs().subscribe({
      next: (response) => {
        this.handleMatchingConfigsResponse(response);
      },
      error: (error) => {
        console.error('Both endpoints failed:', error);
        this.snackbar.alertError('Failed to load matching configs. Please check backend connection.');
        this.loadingMatchingConfigs = false;
      }
    });
  }

  handleMatchingConfigsResponse(response: any): void {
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
      this.matchingConfigs = data.map((item: any) => ({
        id: item.id,
        matchingConfigName: item.matchingConfigName || item.name || 'Unknown',
        deletedBy: item.deletedBy
      }));

      console.log('Loaded matching configs:', this.matchingConfigs);
    } else if (data && typeof data === 'object') {
      this.matchingConfigs = [{
        id: data.id,
        matchingConfigName: data.matchingConfigName || data.name || 'Unknown',
        deletedBy: data.deletedBy
      }];
    } else {
      console.warn('Unexpected response format:', response);
      this.matchingConfigs = [];
    }

    this.loadingMatchingConfigs = false;

    if (this.data?.config && this.data.config.matchingConfigId) {
      this.updateMatchingConfigDisplay();
    }
  }

  loadColumns(): void {
    if (this.columns.length > 0) return;

    this.loadingColumns = true;

    this.matchingRuleConfigService.getAllColumns(0, 1000, 'id', 'asc').subscribe({
      next: (response) => {
        this.handleColumnsResponse(response);
      },
      error: (error) => {
        console.error('Error loading columns:', error);
        this.snackbar.alertError('Failed to load columns. Please check backend connection.');
        this.loadingColumns = false;
      }
    });
  }

  handleColumnsResponse(response: any): void {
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
      this.columns = data.map((item: any) => ({
        id: item.id,
        columnName: item.columnName || 'Unknown'
      }));

      console.log('Loaded columns:', this.columns);
    } else {
      console.warn('Unexpected columns response format:', response);
      this.columns = [];
    }

    this.loadingColumns = false;
  }
  

  updateMatchingConfigDisplay(): void {
    const matchingConfig = this.matchingConfigs.find(mc => mc.id === this.data.config.matchingConfigId);
    if (matchingConfig) {
      this.matchingRuleConfigForm.patchValue({
        matchingConfigId: this.data.config.matchingConfigId
      });
    }
  }

  populateForm(config: any): void {
    this.matchingRuleConfigForm.patchValue({
      matchingRuleName: config.matchingRuleName,
      matchingConfigId: config.matchingConfigId,
      sourceColumns: config.sourceColumns || [], 
      destinationColumns: config.destinationColumns || [], 
      sourceColumnsTranType: Array.isArray(config.sourceColumnsTranType) ? config.sourceColumnsTranType.join(', ') : (config.sourceColumnsTranType || ''),
      destinationColumnsTranType: Array.isArray(config.destinationColumnsTranType) ? config.destinationColumnsTranType.join(', ') : (config.destinationColumnsTranType || ''),
      tolerance: config.tolerance,
      priority: config.priority,
      status: config.status !== undefined ? config.status : true
    });
  }

  getMatchingConfigName(matchingConfigId: number): string {
    const matchingConfig = this.matchingConfigs.find(mc => mc.id === matchingConfigId);
    return matchingConfig ? matchingConfig.matchingConfigName : 'N/A';
  }

  arrayToDisplay(value: any): string {
    if (!value) return 'None';
    if (Array.isArray(value)) return value.join(', ');
    if (typeof value === 'string') return value;
    return String(value);
  }

  onSubmit(): void {
    if (this.matchingRuleConfigForm.invalid || this.mode === 'view') return;
    this.isSubmitting = true;
    const formValue = this.matchingRuleConfigForm.value;
    const formData: MatchingRuleConfig = {
      ...formValue,
      sourceColumns: formValue.sourceColumns || [], // Already array
      destinationColumns: formValue.destinationColumns || [], // Already array
      sourceColumnsTranType: Array.isArray(formValue.sourceColumnsTranType)
        ? formValue.sourceColumnsTranType
        : (formValue.sourceColumnsTranType ? formValue.sourceColumnsTranType.split(',').map((s: string) => s.trim()).filter(s => s) : []),
      destinationColumnsTranType: Array.isArray(formValue.destinationColumnsTranType)
        ? formValue.destinationColumnsTranType
        : (formValue.destinationColumnsTranType ? formValue.destinationColumnsTranType.split(',').map((s: string) => s.trim()).filter(s => s) : []),
      tolerance: formValue.tolerance,
      priority: formValue.priority,
      status: formValue.status
    };
    if (this.mode === 'add') {
      this.createMatchingRuleConfig(formData);
    } else if (this.mode === 'edit') {
      this.updateMatchingRuleConfig(formData);
    }
  }

  // createMatchingRuleConfig(data: MatchingRuleConfig): void {
  //   this.matchingRuleConfigService.createMatchingRuleConfig(data).subscribe({
  //     next: (response) => {
  //       this.snackbar.alertSuccess('Matching rule configuration created successfully');
  //       this.isSubmitting = false;
  //       this.dialogRef.close('success');
  //     },
  //     error: (err) => {
  //       console.error('Error creating matching rule config:', err);
  //       const errorMsg = err.error?.message || 'Failed to create matching rule configuration';
  //       this.snackbar.alertError(errorMsg);
  //       this.isSubmitting = false;
  //     }
  //   });
  // }

createMatchingRuleConfig(data: MatchingRuleConfig): void {
  this.matchingRuleConfigService.createMatchingRuleConfig(data).subscribe({
    next: (response) => {
      this.snackbar.alertSuccess('Matching rule configuration created successfully');
      this.isSubmitting = false;
      this.dialogRef.close('success');
    },
    error: (err) => {
      console.error('Error creating matching rule config:', err);

      let errorMsg = 'A Matching Rule Configuration with this name already exists. Please use a unique Rule Name.';

      // Detect duplicate name from backend response
      const backendMessage = err.error?.message || '';
      const errorBodyString = typeof err.error === 'string' ? err.error : '';

      if (
        err.status === 400 ||
        err.status === 409 ||
        backendMessage.toLowerCase().includes('already exists') ||
        backendMessage.toLowerCase().includes('duplicate') ||
        errorBodyString.toLowerCase().includes('already exists')
      ) {
        errorMsg = 'A Matching Rule Configuration with this name already exists. Please use a unique Rule Name.';
      }

       this.snackbar.alertError(errorMsg); 
      this.isSubmitting = false; 
     
    }
  });
}


  updateMatchingRuleConfig(data: MatchingRuleConfig): void {
    const id = this.data.config.id;
    this.matchingRuleConfigService.updateMatchingRuleConfig(id, data).subscribe({
      next: (response) => {
        this.snackbar.alertSuccess('Matching rule configuration updated successfully');
        this.isSubmitting = false;
        this.dialogRef.close('success');
      },
      error: (err) => {
        console.error('Error updating matching rule config:', err);
        const errorMsg = err.error?.message || 'Failed to update matching rule configuration';
        this.snackbar.alertError(errorMsg);
        this.isSubmitting = false;
      }
    });
  }

  onCancel(): void {
    this.dialogRef.close();
  }
  sourceDropdownOpen = false;
destinationDropdownOpen = false;

toggleColumnSelection(type: 'source' | 'destination', columnName: string) {
  const control = type === 'source' ? this.sourceColumns : this.destinationColumns;
  const current = control.value || [];
  
  if (current.includes(columnName)) {
    control.setValue(current.filter((c: string) => c !== columnName));
  } else {
    control.setValue([...current, columnName]);
  }
}

// Optional: close dropdowns when clicking outside
openSourceDropdown(): void {
  if (this.mode === 'view') return;
  this.sourceDropdownOpen = !this.sourceDropdownOpen;
  this.destinationDropdownOpen = false;
}

openDestinationDropdown(): void {
  if (this.mode === 'view') return;
  this.destinationDropdownOpen = !this.destinationDropdownOpen;
  this.sourceDropdownOpen = false;
}

// Improved click outside handler
@HostListener('document:click', ['$event'])
onDocumentClick(event: MouseEvent): void {
  const target = event.target as HTMLElement;
  if (!target.closest('.relative')) {
    this.sourceDropdownOpen = false;
    this.destinationDropdownOpen = false;
  }
}

  // Form getters
  get matchingRuleName() {
    return this.matchingRuleConfigForm.get('matchingRuleName');
  }
  get matchingConfigId() {
    return this.matchingRuleConfigForm.get('matchingConfigId');
  }
  get sourceColumns() {
    return this.matchingRuleConfigForm.get('sourceColumns');
  }
  get destinationColumns() {
    return this.matchingRuleConfigForm.get('destinationColumns');
  }
  get tolerance() {
    return this.matchingRuleConfigForm.get('tolerance');
  }
  get priority() {
    return this.matchingRuleConfigForm.get('priority');
  }
}
