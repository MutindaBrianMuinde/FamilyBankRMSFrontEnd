import { Component, OnInit, OnDestroy, Inject } from "@angular/core";
import { FormBuilder, FormGroup, Validators } from "@angular/forms";
import { Router } from "@angular/router";
import { Subject } from "rxjs";
import { takeUntil, debounceTime, distinctUntilChanged, map, startWith, finalize } from 'rxjs/operators';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable } from 'rxjs';
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatSnackBar } from '@angular/material/snack-bar';
import { FileType, DateFormat } from "../file-configs.component";

interface GLAccountLookup {
  id: number;
  glName: string;
  glNumber: string;
}

interface FileConfigurationData {
  fileName: string;
  fileExtension: string;
  fileType: FileType;
  fileDateFormat: DateFormat;
  glMaintenanceId: number;
  status?: boolean;
}

@Component({
  standalone: false,
  selector: 'app-add-file-configs',
  templateUrl: './add-file-configs.component.html',
  styleUrl: './add-file-configs.component.scss'
})
export class AddFileConfigsComponent  implements OnInit, OnDestroy {
  // Single Form Group (No Stepper)
  form: FormGroup;

  // Enums and Arrays
  fileTypes: FileType[] = Object.values(FileType);
  dateFormats: DateFormat[] = Object.values(DateFormat);
  FileType = FileType;
  DateFormat = DateFormat;

  // Loading States
  loading = false;
  
  // Bulk Upload States
  showBulkUpload = false;
  uploadingFile = false;
  downloadingTemplate = false;
  templateDownloaded = false;
  selectedFile: File | null = null;

  // Lookup Data
  glAccounts: GLAccountLookup[] = [];
  loadingGLAccounts = false;

  // Filtered Lookup Data (for autocomplete)
  filteredGLAccounts!: Observable<GLAccountLookup[]>;

  private destroy$ = new Subject<void>();

  constructor(
    private fb: FormBuilder,
    public dialogRef: MatDialogRef<AddFileConfigsComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    private snackBar: MatSnackBar,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.form = this.createForm();
  }

  ngOnInit(): void {
    this.setupAutocomplete();
    this.loadGLAccounts();
    
    if (this.data?.mode === 'edit' && this.data?.fileConfiguration) {
      this.populateForm(this.data.fileConfiguration);
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  // TrackBy functions
  trackByIndex(index: number, item: any): number {
    return index;
  }

  private createForm(): FormGroup {
    const form = this.fb.group({
      fileName: ['', [Validators.required, Validators.maxLength(100)]],
      fileExtension: ['', [Validators.required, Validators.maxLength(10)]],
      fileType: ['', Validators.required],
      fileDateFormat: ['', Validators.required],
      glMaintenanceId: [null, Validators.required],
      glMaintenanceSearch: ['', Validators.required]
    });

    // Add status field only in edit mode
    if (this.data?.mode === 'edit') {
      form.addControl('status', this.fb.control(true));
    }

    return form;
  }

  private populateForm(fileConfiguration: any): void {
    this.form.patchValue({
      fileName: fileConfiguration.fileName,
      fileExtension: fileConfiguration.fileExtension,
      fileType: fileConfiguration.fileType,
      fileDateFormat: fileConfiguration.fileDateFormat,
      glMaintenanceId: fileConfiguration.glMaintenanceId
    });

    // Set status if in edit mode
    if (this.data?.mode === 'edit') {
      this.form.patchValue({
        status: fileConfiguration.status
      });
    }

    // Set search field after data loads
    setTimeout(() => {
      const glAccount = this.glAccounts.find(g => g.id === fileConfiguration.glMaintenanceId);
      if (glAccount) {
        this.form.patchValue({
          glMaintenanceSearch: this.displayGLAccount(glAccount)
        });
      }
    }, 1000);
  }

  private setupAutocomplete(): void {
    this.filteredGLAccounts = this.form.get('glMaintenanceSearch')!.valueChanges.pipe(
      startWith(''),
      debounceTime(300),
      distinctUntilChanged(),
      map(value => this._filterGLAccounts(value || ''))
    );
  }

  private loadGLAccounts(): void {
    this.loadingGLAccounts = true;
    this.configservice.getAllGLAccounts().pipe(
      finalize(() => this.loadingGLAccounts = false),
      takeUntil(this.destroy$)
    ).subscribe({
      next: (response) => {
        const data = response.result?.data || response;
        this.glAccounts = Array.isArray(data) ? data.map((item: any) => ({
          id: item.id,
          glName: item.glName,
          glNumber: item.glNumber
        })) : [];
      },
      error: (error) => {
        console.error('Error loading GL accounts:', error);
        this.snackBar.open('Failed to load GL accounts', 'Close', { duration: 2000 });
      }
    });
  }

  private _filterGLAccounts(value: string): GLAccountLookup[] {
    if (typeof value !== 'string') return this.glAccounts;
    const filterValue = value.toLowerCase();
    return this.glAccounts.filter(g =>
      g.glName.toLowerCase().includes(filterValue) ||
      g.glNumber.toLowerCase().includes(filterValue)
    );
  }

  // Display function for autocomplete
  displayGLAccount = (item: GLAccountLookup): string => {
    return item ? `${item.glName} (${item.glNumber})` : '';
  }

  // Selection handler
  onGLMaintenanceSelected(event: any): void {
    const glAccount = event.option.value as GLAccountLookup;
    this.form.patchValue({
      glMaintenanceId: glAccount.id,
      glMaintenanceSearch: this.displayGLAccount(glAccount)
    });
  }

  // Bulk Upload Methods
  toggleBulkUpload(): void {
    this.showBulkUpload = !this.showBulkUpload;
  }

  downloadTemplate(): void {
    this.downloadingTemplate = true;
    this.configservice.downloadFileConfigurationTemplate().pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `File_Configuration_Template_${new Date().getTime()}.xlsx`;
        link.click();
        window.URL.revokeObjectURL(url);
        this.templateDownloaded = true;
        this.downloadingTemplate = false;
        this.snackBar.open('Template downloaded successfully', 'Close', { duration: 2000 });
      },
      error: (error) => {
        console.error('Failed to download template:', error);
        this.downloadingTemplate = false;
        this.snackBar.open('Failed to download template', 'Close', { duration: 2000 });
      }
    });
  }

  onFileSelected(event: any): void {
    const file = event.target.files[0];
    if (file) {
      const allowedTypes = [
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ];
      if (allowedTypes.includes(file.type)) {
        this.selectedFile = file;
        this.snackBar.open(`File selected: ${file.name}`, 'Close', { duration: 2000 });
      } else {
        this.snackBar.open('Please select a valid Excel file (.xls or .xlsx)', 'Close', { duration: 2000 });
        event.target.value = '';
      }
    }
  }

  uploadBulkFile(): void {
    if (!this.selectedFile) {
      this.snackBar.open('Please select a file first', 'Close', { duration: 2000 });
      return;
    }
    
    this.uploadingFile = true;
    const formData = new FormData();
    formData.append('file', this.selectedFile);
    
    this.configservice.uploadFileConfigurationsBulk(formData).pipe(
      takeUntil(this.destroy$)
    ).subscribe({
      next: (res: any) => {
        this.uploadingFile = false;
        console.log('Bulk upload response:', res);
        this.snackBar.open(res.message, 'Close', { duration: 5000 });
        
        this.dialogRef.close(true);
        this.router.navigate(['/admin/configurations/file-configurations']);
      },
      error: (error: any) => {
        console.error('Bulk upload failed:', error);
        this.uploadingFile = false;
        
        const errorMessage = error?.error?.message || error?.message || 'Bulk upload failed';
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  // Form submission for both creation and updation
  onSubmit(): void {
    if (!this.form.valid) {
      this.snackBar.open('Please complete all required fields', 'Close', { duration: 2000 });
      return;
    }

    this.loading = true;
    const fileConfigurationData: FileConfigurationData = {
      fileName: this.form.value.fileName!,
      fileExtension: this.form.value.fileExtension!,
      fileType: this.form.value.fileType!,
      fileDateFormat: this.form.value.fileDateFormat!,
      glMaintenanceId: this.form.value.glMaintenanceId!
    };
    
    if (this.data?.mode === 'edit' && this.form.get('status')) {
      fileConfigurationData.status = this.form.value.status;
    }

    const apiCall = this.data?.mode === 'edit' 
      ? this.configservice.updateFileConfiguration(this.data.fileConfiguration.id, fileConfigurationData)
      : this.configservice.createFileConfiguration(fileConfigurationData);

    apiCall.pipe(takeUntil(this.destroy$)).subscribe({
      next: () => {
        this.loading = false;
        const successMessage = this.data?.mode === 'edit' 
          ? 'File Configuration updated successfully!' 
          : 'File Configuration added successfully!';
        this.snackBar.open(successMessage, 'Close', { duration: 2000 });
        this.dialogRef.close(true);
      },
      error: (error: any) => {
        this.loading = false;
        console.error('Failed to save File Configuration:', error);
        const errorMessage = error.error?.message || error.message || 'Failed to save File Configuration';
        this.snackBar.open(errorMessage, 'Close', { duration: 5000 });
      }
    });
  }

  private handleError(message: string, error: any): void {
    this.snackBar.open(message, 'Close', { duration: 5000 });
    console.error(message, error);
  }

  onClose(): void {
    this.dialogRef.close();
  }

  onCancel(): void {
    if (this.form.dirty) {
      if (confirm('You have unsaved changes. Are you sure you want to cancel?')) {
        this.dialogRef.close();
      }
    } else {
      this.dialogRef.close();
    }
  }

  clearForm(): void {
    if (confirm('Are you sure you want to clear all fields?')) {
      this.form.reset();
      if (this.data?.mode === 'edit') {
        this.form.addControl('status', this.fb.control(true));
      }
      this.snackBar.open('Form cleared', 'Close', { duration: 2000 });
    }
  }
}