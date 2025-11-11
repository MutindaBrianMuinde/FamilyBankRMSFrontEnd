import { DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { GfrService } from '../../gfr.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ActivatedRoute } from '@angular/router';
import { debounceTime, distinctUntilChanged, map, Observable, startWith, Subject } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { HttpParams } from '@angular/common/http';
import { PreviewconfigDialogComponent } from '../../dialogs/previewconfig-dialog/previewconfig-dialog.component';
import { DomSanitizer, SafeHtml } from '@angular/platform-browser';

@Component({
  selector: 'app-add-gfr-configuration',
  templateUrl: './add-gfr-configuration.component.html',
  standalone: false,
  styleUrls: ['./add-gfr-configuration.component.scss']
})
export class AddGfrConfigurationComponent implements OnInit {

  action: string;
  currentConfigId: number | null = null;

  loading: boolean = false;
  fileTypeConfigForm: FormGroup;
  columnTypeConfigForm: FormGroup;

  recons: string[] = [];
  fileTypes: string[] = [];
  mgtTypes: string[] = ['Reconciliation', 'Settlement', 'Posting'];

  //previewId
  previewId: string = ''

  // instructions
  showPreviewInstructions: boolean = false
  private hoverTimeout: any;

  columns = [
    { name: 'glAccount', colIndex: null, type: 'text', required: true, description: 'GL account number' },
    { name: 'accountNumber', colIndex: null, type: 'text', required: false, description: 'Unique account number' },
    { name: 'tranDate', colIndex: null, type: 'date', required: true, description: 'Transaction date' },
    { name: 'tranId', colIndex: null, type: 'text', required: true, description: 'Transaction identifier(ID)' },
    { name: 'tranType', colIndex: null, type: 'text', required: true, description: 'Transaction PartTranType' },
    { name: 'valueDate', colIndex: null, type: 'date', required: false, description: 'Value Date' },
    { name: 'tranAmount', colIndex: null, type: 'number', required: true, description: 'Transaction amount' },
    { name: 'debitAmount', colIndex: null, type: 'number', required: false, description: 'Debit transaction amount' },
    { name: 'creditAmount', colIndex: null, type: 'number', required: false, description: 'Credit transaction amount' },
    { name: 'tranParticular', colIndex: null, type: 'text', required: true, description: 'Transaction particular' },
    { name: 'tranParticular2', colIndex: null, type: 'text', required: false, description: 'Transaction particular 2' },
    { name: 'transactionCurrency', colIndex: null, type: 'text', required: false, description: 'Transaction currency' },
    { name: 'accountCurrency', colIndex: null, type: 'text', required: false, description: 'Currency of the account' },
    { name: 'refNum', colIndex: null, type: 'text', required: false, description: 'Reference number for tracking' },
    { name: 'tranRemarks', colIndex: null, type: 'text', required: false, description: 'Remarks or notes for the transaction' },
    { name: 'rate', colIndex: null, type: 'number', required: false, description: 'Exchange or interest rate applied' },
    { name: 'solId', colIndex: null, type: 'text', required: false, description: 'Branch system identifier' },
    { name: 'tranEventCode', colIndex: null, type: 'text', required: false, description: 'Code representing the transaction event' },
    { name: 'invoiceId', colIndex: null, type: 'text', required: false, description: 'Linked invoice identifier' },
    { name: 'consumerId', colIndex: null, type: 'text', required: false, description: 'Customer/consumer identifier' },
    { name: 'paymentTrackingId', colIndex: null, type: 'text', required: false, description: 'Identifier for tracking payment' },
    { name: 'channel', colIndex: null, type: 'text', required: false, description: 'Transaction channel (ATM, Mobile, etc.) code' },
    { name: 'refCurrency', colIndex: null, type: 'text', required: false, description: 'Reference currency code' },
    { name: 'branchCode', colIndex: null, type: 'text', required: false, description: 'Branch identifier where transaction occurred' },
    { name: 'finResponseCode', colIndex: null, type: 'text', required: false, description: 'Finacle response code' },
    { name: 'tranStatus', colIndex: null, type: 'text', required: false, description: 'Status of the transaction' }
  ];


  isEditMode: boolean = false
  editingConfigId: number


  constructor(
    private datePipe: DatePipe,
    private fb: FormBuilder,
    private service: GfrService,
    private snackBar: SnackbarService,
    private route: ActivatedRoute,
    private dialog: MatDialog,




















    private sanitizer: DomSanitizer
  ) { }

  ngOnInit(): void {
    //initialize first step
    this.initializeStepNavigation()
    // build forms first
    this.buildForms();

    // fetch lookups
    this.fetchFileTypes();
    this.fetchReconTypes();

    this.initiationForm = this.fb.group({
      tolerance: ["", [Validators.required]],
    })

    // read route params (action and id)
    this.route.queryParams.subscribe(params => {
      this.action = params['action'];
      const idParam = params['id'];
      this.currentConfigId = idParam ? +idParam : null;

      if (this.action !== 'edit') {
        this.setupAutoConfigName();
      }

      if (this.action === 'edit' && this.currentConfigId) {
        this.isEditMode = true
        this.loadConfigForEdit(this.currentConfigId);
      }
    });

    this.initializeColumnMappings();
    this.generateConfigName();

    this.columnsFormArray.valueChanges.subscribe(values => {
      this.columnMappings = values.map(v => ({
        colName: v.colName,
        colIndex: v.colIndex,
        format: v.format,
        mandatory: v.mandatory,
        type: this.columns.find(c => c.name === v.colName)?.type ?? 'text',
        description: this.columns.find(c => c.name === v.colName)?.description ?? ''
      }));
    });



    this.searchTerms
      .pipe(
        debounceTime(300),
        distinctUntilChanged()
      )
      .subscribe(term => {
        this.currentPage = 1;
        this.filterText = term;
        this.loadPreview();
      });












    this.buildForm();
    this.runPreview();
  }

  togglePreviewInstructions() {
    this.showPreviewInstructions = !this.showPreviewInstructions
  }

  showPreviewTemporarily() {
    clearTimeout(this.hoverTimeout);
    this.showPreviewInstructions = true;
  }

  hidePreviewTemporarily() {
    this.hoverTimeout = setTimeout(() => {
      this.showPreviewInstructions = false;
    }, 500);
  }

  get columnsFormArray(): FormArray {
    return this.columnTypeConfigForm.get('columns') as FormArray;
  }


  private buildForms(): void {
    this.fileTypeConfigForm = this.fb.group({
      reconType: ['', Validators.required],
      fileType: ['', Validators.required],
      mgtType: ['', Validators.required],
      skipLines: ['', [Validators.required, Validators.pattern('^[0-9]*$')]],
      delimiter: ['', Validators.required],
      amountFormat: ['', Validators.required],
      totalColumns: ['', [Validators.required, Validators.pattern('^[0-9]*$')]],
      configName: [{ value: '', disabled: false }]
    });

    this.columnTypeConfigForm = this.fb.group({
      columns: this.fb.array(
        this.columns.map(col => this.fb.group({
          colName: [col.name],
          colIndex: [col.colIndex, [Validators.pattern('^[0-9]*$'), Validators.min(0)]],
          format: [''],
          mandatory: [col.required]
        }))
      )
    });
  }

  onNumberInput(event: Event, index: number) {
    const input = event.target as HTMLInputElement;
    let value = Number(input.value);

    if (value < 0) {
      value = 0;
      input.value = '0';
      (this.columnTypeConfigForm.get('columns')['controls'][index] as FormGroup).get('colIndex')?.setValue(0);
    }
  }

  private setupAutoConfigName(): void {
    this.fileTypeConfigForm.valueChanges.subscribe(value => {
      if (value.reconType && value.fileType && value.mgtType) {
        this.fileTypeConfigForm.patchValue({
          configName: `${value.reconType}_${value.fileType}_${value.mgtType}_CONFIG`.toUpperCase()
        }, { emitEvent: false });
      }
    });
  }

  private loadConfigForEdit(id: number): void {
    this.loading = true;

    this.service.getConfigurationByProductConfig(id).subscribe({
      next: (res: any) => {
        console.log('Backend response:', res);

        this.editingConfigId = res.id
        const topConfigName = res.configName ?? null;
        const reconObj = (res.reconTypes && res.reconTypes.length) ? res.reconTypes[0] : null;
        const fileTypeObj = (reconObj?.fileTypes && reconObj.fileTypes.length) ? reconObj.fileTypes[0] : null;

        // Patch fileTypeConfigForm
        const patch: any = {};
        if (reconObj?.reconType) patch.reconType = reconObj.reconType;
        if (fileTypeObj?.fileType) patch.fileType = fileTypeObj.fileType;
        if (reconObj?.mgtType) patch.mgtType = reconObj.mgtType;
        if (fileTypeObj?.skipLines !== undefined) patch.skipLines = fileTypeObj.skipLines;
        if (fileTypeObj?.delimiter !== undefined) patch.delimiter = fileTypeObj.delimiter;
        if (fileTypeObj?.totalColumns !== undefined) patch.totalColumns = fileTypeObj.totalColumns;
        if (fileTypeObj?.amountFormat) patch.amountFormat = fileTypeObj.amountFormat;
        if (topConfigName) patch.configName = topConfigName;

        this.fileTypeConfigForm.patchValue(patch, { emitEvent: false });

        if (fileTypeObj?.columns && Array.isArray(fileTypeObj.columns)) {
          this.initializeColumnMappings(fileTypeObj.columns);
        } else {
          this.initializeColumnMappings();
        }

        this.loading = false;
        this.renderPreview();
      },
      error: (err) => {
        this.loading = false;
        console.error('Failed to load config for edit', err);
        this.snackBar.showErrorNotification(err.message);
      }
    });
  }

  filteredFiletypeOptions: Observable<string[]>;
  fetchFileTypes() {
    this.service.getFileTypes().subscribe({
      next: (res) => {
        this.fileTypes = res

        this.filteredFiletypeOptions = this.fileTypeConfigForm.get('fileType').valueChanges.pipe(
          startWith(''),
          map(value => this._filterFiletypes(value || '')),
        );
      }
    })
  }

  private _filterFiletypes(value: string): string[] {
    const filterValue = value.toLowerCase();
    return this.fileTypes.filter(option => option.toLowerCase().includes(filterValue));
  }

  filteredRecontypeOptions: Observable<string[]>;
  fetchReconTypes() {
    this.service.getReconTypes().subscribe({
      next: (res) => {
        this.recons = res

        this.filteredRecontypeOptions = this.fileTypeConfigForm.get('reconType').valueChanges.pipe(
          startWith(''),
          map(value => this._filterRecontypes(value || '')),
        );
      }
    })
  }

  private _filterRecontypes(value: string): string[] {
    const filterValue = value.toLowerCase();
    return this.recons.filter(option => option.toLowerCase().includes(filterValue));
  }

  trackByOption(_index: number, option: string) {
    return option;
  }


  submit() {

    if (!this.validateBasicConfig()) {
      this.fileTypeConfigForm.markAllAsTouched();
      this.columnTypeConfigForm.markAllAsTouched();
      return;
    }

    const configData = this.buildConfigData();
    if (this.isEditMode && this.editingConfigId) {
      configData.id = this.editingConfigId;
    }

    this.loading = true;

    const apiCall = this.isEditMode ?
      this.service.updateConfiguration(configData) :
      this.service.createConfiguration(configData);

    apiCall.subscribe({
      next: (res) => {
        this.loading = false;
        this.snackBar.showNotification(
          `Configuration ${this.isEditMode ? 'updated' : 'created'} successfully`,
          'snackbar-success'
        );

        this.showOnSuccessDialog()

      },
      error: (err) => {
        this.loading = false;
        this.snackBar.showErrorNotification(
          `Failed to ${this.isEditMode ? 'update' : 'create'} configuration: ${err.message}`
        );
      }
    });
  }


  showOnSuccessDialog() {
    const dialogRef = this.dialog.open(PreviewconfigDialogComponent, {
      width: "500px",
      disableClose: true,
      data: {
        action: this.action
      }
    })
    dialogRef.afterClosed().subscribe(() => {
      this.action = null
      this.ngOnInit();
    })
  }









  currentStep = 1;
  totalSteps = 6;

  reconType = '';
  fileType = '';
  mgtType = '';
  amountFormat = '';
  skipLines: any = '';
  delimiter = ',';
  totalColumns: any = '';
  configName = '';

  createdDate = '';

  alerts: { id: number; message: string; type: string }[] = [];
  private alertSeq = 0;

  // columns
  columnMappings: ColumnMapping[] = [];


  validationMessages: string[] = [];
  validationClass = 'alert alert-success';
  validationIcon = 'fas fa-check-circle me-2';

  initiationForm: FormGroup
  previewDate: any
  // previewLoaded: boolean = false

  changeStep(direction: number) {
    this.previewId = ''
    if (direction === 1) {
      if (this.currentStep < this.totalSteps) {
        if (this.validateCurrentStep()) {
          this.currentStep++;
          this.showStep(this.currentStep);
        }
      }
    } else if (direction === -1) {
      if (this.currentStep > 1) {
        this.currentStep--;
        this.showStep(this.currentStep);
      }
    }
  }

  // === Preview Configuration Test ===
  testPreview() {
    if (!this.fileTypeConfigForm.valid || !this.columnTypeConfigForm.valid) {
      this.fileTypeConfigForm.markAllAsTouched();
      this.columnTypeConfigForm.markAllAsTouched();
      this.snackBar.showErrorNotification('Please fix form errors before previewing');
      return;
    }


    const configData = this.buildConfigData();


    let params = new HttpParams()
      .set('reconType', this.fileTypeConfigForm.value.reconType)
      .set('fileType', this.fileTypeConfigForm.value.fileType)
      .set('mgtType', this.fileTypeConfigForm.value.mgtType)
      .set('reconDate', this.previewDate!)
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());

    this.loading = true;
    this.service.previewConfig(configData, params).subscribe({
      next: (res) => {
        this.loading = false;
        this.previewLoaded = true
        this.previewError = false
        this.snackBar.showNotification('Preview test successfully', 'snackbar-success');
      },
      error: (err) => {
        this.loading = false;
        this.previewLoaded = false
        this.previewError = true
        this.previewErrorMessage = err.message
        this.snackBar.showErrorNotification('Preview test failed');
      }
    });
  }

  private buildConfigData() {
    const columnsData = this.columnsFormArray.getRawValue().map((col: any) => {
      const colIndex = col.colIndex === '' || col.colIndex === null ? null :
        (typeof col.colIndex === 'string' ? parseInt(col.colIndex) : col.colIndex);

      return {
        id: col.id || null,
        colName: col.colName,
        colIndex: colIndex,
        format: col.format,
        mandatory: col.mandatory
      };
    });

    return {
      ...this.fileTypeConfigForm.getRawValue(),
      columns: columnsData
    };
  }



  pastDateOnly = (d: Date | null): boolean => {
    const currentDate = new Date()
    if (d) {
      return d <= currentDate;
    }
    return false;
  }

  onDateSelect(event) {
    const date = (<any>event.target).value;
    this.previewDate = this.datePipe.transform(date, "yyyy-MM-dd");
  }

  onPreviewClick() {
    // if (this.currentStep === 4) {
    //   this.loadPreview()
    // } else {
    this.changeStep(1);
    // }
  }

  previewConfiguration(selectedDate: Date) {
    this.loading = true;
    const configData = {
      ...this.fileTypeConfigForm.getRawValue(),
      ...this.columnTypeConfigForm.getRawValue(),
      previewDate: this.datePipe.transform(selectedDate, 'yyyy-MM-dd')
    };

    let params = new HttpParams()
      .set('reconType', this.fileTypeConfigForm.value.reconType)
      .set('fileType', this.fileTypeConfigForm.value.fileType)
      .set('mgtType', this.fileTypeConfigForm.value.mgtType)
      .set('reconDate', this.datePipe.transform(selectedDate, 'yyyy-MM-dd')!)
      .set('page', this.currentPage.toString())
      .set('size', this.pageSize.toString());


    this.service.previewConfig(null, params).subscribe({
      next: (res) => {
        console.log(res)
        this.loading = false;
        this.snackBar.showNotification('Preview generated successfully', 'snackbar-success');
        this.currentStep = 4;
        this.showStep(4);
      },
      error: (err) => {
        this.loading = false;
        console.warn(err?.message ?? err);
        this.snackBar.showNotification('Failed to generate preview', 'snackbar-error');
      }
    });
  }

  initializeStepNavigation() {
    this.showStep(1);
  }

  showStep(step: number) {
    this.currentStep = step;
    if (step === 3) this.renderPreview();
    if (step === 4) this.loadPreview();
  }

  // Basic config validation
  validateCurrentStep(): boolean {
    if (this.currentStep === 1) return this.validateBasicConfig();
    if (this.currentStep === 2) return this.validateColumnMappings();
    return true;
  }

  formSubmitted = false;

  getControl(name: string) {
    return this.fileTypeConfigForm.get(name);
  }

  shouldShowError(name: string): boolean {
    const ctrl = this.getControl(name);
    if (!ctrl) return false;
    return ctrl.invalid && (ctrl.touched || ctrl.dirty || this.formSubmitted);
  }

  validateBasicConfig(): boolean {
    if (!this.fileTypeConfigForm) return false;

    // mark that user attempted submit
    this.formSubmitted = true;

    // mark all controls touched so mat-error can display
    this.fileTypeConfigForm.markAllAsTouched();

    if (this.fileTypeConfigForm.valid) {
      return true;
    }

    // same error building logic as before
    const labels: Record<string, string> = {
      reconType: 'Recon Type',
      fileType: 'File Type',
      mgtType: 'Management Type',
      skipLines: 'Skip Lines',
      delimiter: 'Delimiter',
      amountFormat: 'Amount Structure',
      totalColumns: 'Total Columns',
      configName: 'Configuration Name'
    };

    const controls = this.fileTypeConfigForm.controls;
    const missing: string[] = [];
    const patternInvalid: string[] = [];
    const otherErrors: string[] = [];

    Object.keys(controls).forEach(key => {
      const ctrl = controls[key];
      if (!ctrl || !ctrl.errors) return;

      if (ctrl.errors['required']) missing.push(labels[key] || key);
      if (ctrl.errors['pattern']) patternInvalid.push(labels[key] || key);

      Object.keys(ctrl.errors).forEach(err => {
        if (err !== 'required' && err !== 'pattern') {
          otherErrors.push(`${labels[key] || key} (${err})`);
        }
      });
    });

    let msgParts: string[] = [];
    if (missing.length) msgParts.push(`Please fill required fields`);
    if (patternInvalid.length) msgParts.push(`Enter valid numeric values for: ${patternInvalid.join(', ')}`);
    if (otherErrors.length) msgParts.push(`Fix: ${otherErrors.join(', ')}`);

    const message = msgParts.length ? msgParts.join('. ') + '.' : 'Please fix the highlighted fields.';
    this.showAlert(message, 'danger');

    return false;
  }


  // Column mapping functions
  initializeColumnMappings(columnsFromBackend?: any[]) {
    if (columnsFromBackend && columnsFromBackend.length) {
      this.columnMappings = columnsFromBackend.map(col => ({
        id: col.id ?? null,
        colName: col.colName,
        colIndex: col.colIndex ?? null,
        format: col.format ?? this.getDefaultFormat(col.type ?? 'text'),
        mandatory: col.mandatory ?? false,
        type: col.type ?? 'text',
        description: col.description ?? ''
      }));
    } else {
      this.columnMappings = this.columns.map(f => ({
        colName: f.name,
        colIndex: f.colIndex,
        format: this.getDefaultFormat(f.type),
        mandatory: f.required,
        type: f.type,
        description: f.description
      }));
    }

    // Rebuild FormArray every time columnMappings changes
    this.columnTypeConfigForm.setControl(
      'columns',
      this.fb.array(
        this.columnMappings.map(col =>
          this.fb.group({
            id: [col.id],
            colName: [col.colName],
            colIndex: [col.colIndex, [Validators.pattern('^[0-9]*$'), Validators.min(0)]],
            format: [col.format],
            mandatory: [col.mandatory]
          })
        )
      )
    );
  }

  getDefaultFormat(type: string) {
    const map: any = { date: 'dd/MM/yyyy', number: '0.00', text: 'text' };
    return map[type] || 'text';
  }

  // Bulk actions
  autoDetectColumns() {
    const fa = this.columnsFormArray;
    this.columnMappings.forEach((c, i) => {
      if (c.mandatory && (!c.colIndex || c.colIndex === '')) {
        const suggested = i + 1;
        fa.at(i).get('colIndex')?.setValue(suggested);
        // keep array in sync
        this.columnMappings[i].colIndex = suggested;
      }
    });
  }


  clearAllMappings() {
    this.columnMappings.forEach(c => c.colIndex = null);
  }

  setAllMandatory() {
    this.columnMappings.forEach(c => c.mandatory = true);
  }

  suggestMapping(index: number) {
    const available: number[] = [];
    for (let i = 1; i <= 200; i++) {
      if (!this.columnsFormArray.controls.some(ctrl => Number(ctrl.get('colIndex')?.value) === i)) {
        available.push(i);
      }
    }
    if (available.length) {
      const val = available[0];
      this.columnsFormArray.at(index).get('colIndex')?.setValue(val);
      this.columnMappings[index].colIndex = val;
    }
  }


  // update mapping from inputs
  updateColumnMapping(index: number, field: keyof ColumnMapping, value: any) {
    const ctrl = this.columnsFormArray.at(index);
    if (!ctrl) return;
    if (field === 'mandatory') {
      ctrl.get('mandatory')?.setValue(!!value);
    } else {
      ctrl.get(field as string)?.setValue(value);
    }
  }


  // getters used in template
  get mappedColumns() {
    return this.columnMappings.filter(c => c.colIndex !== null && c.colIndex !== '');
  }

  get mappedColumnsCount() {
    return this.mappedColumns.length;
  }

  get mandatoryCount() {
    return this.columnMappings.filter(c => c.mandatory).length;
  }

  get optionalCount() {
    return this.columnMappings.length - this.mandatoryCount;
  }

  getTypeColor(type: string) {
    const colors: any = { date: 'info', number: 'success', text: 'secondary' };
    return colors[type] || 'secondary';
  }

  // filtering
  filterColumns(event: Event) {
    const term = (event.target as HTMLInputElement).value.toLowerCase();
    const items = document.querySelectorAll('.column-item');
    items.forEach(item => {
      const strong = item.querySelector('strong');
      const small = item.querySelector('.text-muted');
      const name = (strong?.textContent || '').toLowerCase();
      const desc = (small?.textContent || '').toLowerCase();
      (item as HTMLElement).style.display = (name.includes(term) || desc.includes(term)) ? 'block' : 'none';
    });
  }


  // validation for column mappings
  validateColumnMappings(): boolean {
    const mapped = this.columnMappings.filter(c => c.colIndex !== null && c.colIndex !== '');
    const mandatoryUnmapped = this.columnMappings.filter(c => c.mandatory && (c.colIndex === null || c.colIndex === ''));
    if (mandatoryUnmapped.length > 0) {
      this.showAlert(`Please map all mandatory fields: ${mandatoryUnmapped.map(c => c.colName).join(', ')}`, 'danger');
      return false;
    }
    if (mapped.length === 0) {
      this.showAlert('Please map at least one column.', 'danger');
      return false;
    }
    return true;
  }

  // Preview & validation rendering (sets validation messages)
  renderPreview() {
    this.validateConfiguration();
  }

  validateConfiguration() {
    const issues: string[] = [];
    if (!this.fileTypeConfigForm.value.reconType) issues.push('reconType is required');
    if (!this.fileTypeConfigForm.value.fileType) issues.push('fileType is required');
    if (!this.fileTypeConfigForm.value.mgtType) issues.push('mgtType is required');
    if (!this.fileTypeConfigForm.value.amountFormat) issues.push('amountFormat is required');

    const mandatoryUnmapped = this.columnMappings.filter(c => c.mandatory && (c.colIndex === null || c.colIndex === ''));
    if (mandatoryUnmapped.length) issues.push(`Unmapped mandatory fields: ${mandatoryUnmapped.map(c => c.colName).join(', ')}`);

    this.validationMessages = issues;
    if (issues.length) {
      this.validationClass = 'alert alert-danger';
      this.validationIcon = 'fas fa-exclamation-triangle me-2';
    } else {
      this.validationClass = 'alert alert-success';
      this.validationIcon = 'fas fa-check-circle me-2';
    }
  }

  finalizeConfiguration() {
    this.createdDate = new Date().toLocaleString();
  }

  generateConfigName() {
    if (this.reconType && this.fileType) {
      const ts = new Date().toISOString().slice(0, 10);
      this.configName = `${this.reconType}_${this.fileType}_${ts}`.replace(/\s+/g, '_').toLowerCase();
    }
  }

  // alerts
  showAlert(message: string, type = 'info') {
    const id = ++this.alertSeq;
    this.alerts.push({ id, message, type });
    setTimeout(() => this.dismissAlert(id), 5000);
  }

  dismissAlert(id: number) {
    const idx = this.alerts.findIndex(a => a.id === id);
    if (idx >= 0) this.alerts.splice(idx, 1);
  }

  // actions
  createNewConfig() { location.reload(); }
  viewConfigurations() { this.showAlert('Redirecting to configurations list...', 'info'); }





















  onEditMapping


  Math = Math;

  headers: string[] = [];
  rows: any[][] = [];
  headerLabels: Record<string, string> = {};

  currentPage = 1;
  pageSize = 5;
  totalElements = 0;
  totalPages = 0;

  // UI state
  rowsPerPageOptions = [5, 10, 25, 50, 100];
  rowsPerPage = 15;
  filterText = '';
  firstRowAsHeaders = false; c

  // sorting (sent to server)
  sortKey: string | null = null;
  sortDir = 'asc';

  previewLoaded = false;
  previewError = false

  previewErrorMessage: string = ""

  // ---------- Helpers ----------
  private toTitle(key: string) {
    // convert header key names to readablle labels
    const map: any = {
      row: 'Row',
      transactionDate: 'Transaction Date',
      transactionId: 'Transaction ID',
      amount: 'Amount',
      accountNumber: 'Account Number',
      referenceNumber: 'Reference Number',
      currency: 'Currency',
      transactionType: 'Transaction Type',
      debitAmount: 'Debit Amount',
      creditAmount: 'Credit Amount'
    };
    return map[key] ?? key.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, s => s.toUpperCase());
  }

  private applyHeaderLabels() {
    this.headerLabels = {};
    (this.headers || []).forEach(h => this.headerLabels[h] = this.toTitle(h));
  }

  // ------------ API load (server-side paging/sort/search) -------------
  loadPreview() {
    if (!this.fileTypeConfigForm.valid || !this.columnTypeConfigForm.valid) {
      this.fileTypeConfigForm.markAllAsTouched();
      this.columnTypeConfigForm.markAllAsTouched();
      this.snackBar.showErrorNotification('Please fix form errors before previewing');
      return;
    }

    const configData = this.buildConfigData();

    // map UI state -> API params (API expects zero-based page)
    const params = new HttpParams()
      .set('reconType', this.fileTypeConfigForm.value.reconType)
      .set('fileType', this.fileTypeConfigForm.value.fileType)
      .set('mgtType', this.fileTypeConfigForm.value.mgtType)
      .set('reconDate', this.previewDate!)
      .set('page', String(Math.max(0, this.currentPage - 1)))
      .set('size', String(this.pageSize))
      .set('searchValue', this.filterText)
      .set('previewId', this.previewId)
      .set('sort', this.sortKey)
      .set('direction', this.sortDir);

    this.loading = true;
    this.service.previewConfig(configData, params).subscribe({
      next: (res: any) => {
        this.loading = false;
        this.previewLoaded = true;

        //setup previewId - this is used to fetch data from backend cache since data is not stored in a db during preview
        if (!this.previewId) {
          this.previewId = res.previewId
        }


        this.headers = Array.isArray(res.headers) ? res.headers : [];
        this.rows = Array.isArray(res.rows) ? res.rows : [];
        this.currentPage = (typeof res.page === 'number') ? (res.page + 1) : 1;
        this.pageSize = (typeof res.size === 'number') ? res.size : this.pageSize;
        this.rowsPerPage = this.pageSize;
        this.totalElements = (typeof res.totalElements === 'number') ? res.totalElements : 0;
        this.totalPages = (typeof res.totalPages === 'number') ? res.totalPages : Math.max(1, Math.ceil(this.totalElements / this.pageSize));

        this.applyHeaderLabels();
      },
      error: (err: any) => {
        this.loading = false;
        this.previewLoaded = false;
        this.snackBar.showErrorNotification('Preview test failed: ' + (err?.message ?? err));
      }
    });
  }

  setRowsPerPage(n: number) {
    this.rowsPerPage = n;
    this.pageSize = n;
    this.currentPage = 1;
    this.loadPreview();
  }

  onFilterChange() {
    this.currentPage = 1;
    this.loadPreview();
  }

  toggleSort(headerKey: string) {
    if (this.sortKey === headerKey) {
      this.sortDir = (this.sortDir === 'asc') ? 'desc' : 'asc';
    } else {
      this.sortKey = headerKey;
      this.sortDir = 'asc';
    }
    this.currentPage = 1;
    this.loadPreview();
  }

  goToPage(p: number) {
    if (p < 1 || p > this.totalPages) return;
    this.currentPage = p;
    this.loadPreview();
  }

  prevPage() {
    if (this.currentPage > 1) {
      this.currentPage--;
      this.loadPreview();
    }
  }
  nextPage() {
    if (this.currentPage < this.totalPages) {
      this.currentPage++;
      this.loadPreview();
    }
  }

  // component.ts
  get visiblePages(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;
    const delta = 2;
    const pages: number[] = [];

    // always show first and last page
    const left = Math.max(2, current - delta);
    const right = Math.min(total - 1, current + delta);

    pages.push(1); // first page

    if (left > 2) {
      pages.push(-1);
    }

    for (let i = left; i <= right; i++) {
      pages.push(i);
    }

    if (right < total - 1) {
      pages.push(-1);
    }

    if (total > 1) {
      pages.push(total); // last page
    }

    return pages;
  }


  toggleFirstRowAsHeaders() {
    this.firstRowAsHeaders = !this.firstRowAsHeaders;
    if (this.firstRowAsHeaders && this.rows && this.rows.length > 0) {
      const firstRow = this.rows[0];
      this.headers = this.headers.map((h, i) => String(firstRow[i] ?? this.headers[i]));
      this.applyHeaderLabels();
      this.rows = this.rows.slice(1);
    } else {
      this.loadPreview();
    }
  }

  getStartIndex(): number {
    if (this.totalElements === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }
  getEndIndex(): number {
    if (this.totalElements === 0) return 0;
    return Math.min(this.currentPage * this.pageSize, this.totalElements);
  }

  get pageNumbers(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  formatNumber(v: any): string {
    if (v == null || v === '') return '';
    const n = parseFloat(String(v).replace(/[,]/g, ''));
    if (isNaN(n)) return String(v);
    return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }






  private searchTerms = new Subject<string>();


  //searching 
  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    console.log(filterValue)
    this.searchTerms.next(filterValue);
  }






















  /* ---------- data ---------- */
  // sampleRows: any[][] = [
  //   ["2025-11-06", "TRX_0001_ABC", "100.50", "PAYMENT FROM JOHN"],
  //   ["2025-11-06", "PAY-987654", "200.00", "REF:987654"],
  //   ["2025-11-05", "00012345", "50.00", "transfer:acct#12345"],
  //   ["2025-11-04", "abc-TRX-5555", "300.25", "note"],
  //   ["2025-11-06", "COMPOS-12|34", "15.00", "composite"]
  // ];

  colNames: string[] = ["date", "reference", "amount", "narration"];
  pipeline: Rule[] = [];

  previewResults: any[] = [];

  /* ---------- form ---------- */
  newRule: Partial<Rule> = { type: 'direct', name: '' };
  formHtml: SafeHtml = '';

  /* ---------- regex modal ---------- */
  showRegexModal = false;
  regexInput = '';
  regexFlags = '';
  regexSample = '';
  regexOutput = '';

  /* ---------- helpers ---------- */
  get colList(): string {
    return this.colNames.map((c, i) => `${i}:${c}`).join(', ');
  }

  copyColumn(idx: number) {
    navigator.clipboard.writeText(idx.toString()).then(() => {
      const btn = document.querySelectorAll('.copyCol')[idx] as HTMLElement;
      const old = btn.textContent;
      btn.textContent = 'copied';
      setTimeout(() => btn.textContent = old, 700);
    });
  }

  /* ---------- CSV upload ---------- */
  onCsvUpload(ev: any) {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: any) => {
      const text = e.target.result;
      const lines = text.trim().split('\n')
        .map((l: string) => l.split(',').map(s => s.trim().replace(/"/g, '')));
      this.colNames = lines.shift() ?? [];
      this.rows = lines.slice(0, 50);
      this.runPreview();
    };
    reader.readAsText(file);
  }

  /* ---------- form building ---------- */
  buildForm() {
    const t = this.newRule.type as RuleType;
    let html = '';

    if (t === 'direct') {
      html = `
        <div class="flex gap-2 items-center">
          <label class="w-28 text-xs text-slate-600">Column index</label>
          <input name="rule-col" [(ngModel)]="newRule.col" type="number" min="0" max="${this.colNames.length - 1}" class="border rounded px-2 py-1 text-sm" />
          <label class="text-xs text-slate-500 text-muted ml-3">e.g. 1</label>
        </div>`;
    } else if (t === 'regex') {
      html = `
        <div>
          <label class="text-xs text-slate-600">Regex (JS)</label>
          <input name="rule-regex" [(ngModel)]="newRule.regex" class="w-full border rounded px-2 py-1 mono" placeholder="e.g. (\\d{6})" />
          <div class="mt-2 flex gap-2 items-center">
            <label class="w-28 text-xs text-slate-600">Source column</label>
            <input name="rule-col" [(ngModel)]="newRule.col" type="number" min="0" max="${this.colNames.length - 1}" class="border rounded px-2 py-1 text-sm" />
            <label class="ml-3 text-xs text-slate-500">Flags</label>
            <input name="rule-flags" [(ngModel)]="newRule.flags" class="border rounded px-2 py-1 text-sm" placeholder="g" />
          </div>
        </div>`;
    } else if (t === 'substring') {
      html = `
        <div class="grid grid-cols-2 gap-2">
          <div><label class="text-xs text-slate-600">Source column</label>
            <input name="rule-col" [(ngModel)]="newRule.col" type="number" min="0" max="${this.colNames.length - 1}" class="border rounded px-2 py-1 text-sm" /></div>
          <div><label class="text-xs text-slate-600">Start (0-based)</label>
            <input name="rule-start" [(ngModel)]="newRule.start" type="number" class="border rounded px-2 py-1 text-sm" /></div>
          <div><label class="text-xs text-slate-600">Length</label>
            <input name="rule-len" [(ngModel)]="newRule.len" type="number" class="border rounded px-2 py-1 text-sm" /></div>
          <div><label class="text-xs text-slate-600">Trim result</label>
            <input name="rule-trim" [(ngModel)]="newRule.trim" type="checkbox" class="ml-2" /></div>
        </div>`;
    } else if (t === 'combine') {
      html = `
        <div>
          <label class="text-xs text-slate-600">Columns (comma-separated indices)</label>
          <input name="rule-combine-cols" class="w-full border rounded px-2 py-1 mono" placeholder="e.g. 1,3" />
          <div class="mt-2 flex gap-2 items-center">
            <label class="w-28 text-xs text-slate-600">Separator</label>
            <input name="rule-sep" [(ngModel)]="newRule.sep" class="border rounded px-2 py-1 text-sm" placeholder="-" />
          </div>
        </div>`;
    } else if (t === 'db') {
      html = `
        <div class="grid grid-cols-2 gap-2">
          <div><label class="text-xs text-slate-600">Host</label><input name="rule-host" [(ngModel)]="newRule.host" class="border rounded px-2 py-1 text-sm" /></div>
          <div><label class="text-xs text-slate-600">Port</label><input name="rule-port" [(ngModel)]="newRule.port" class="border rounded px-2 py-1 text-sm" /></div>
          <div><label class="text-xs text-slate-600">Username</label><input name="rule-user" [(ngModel)]="newRule.user" class="border rounded px-2 py-1 text-sm" /></div>
          <div><label class="text-xs text-slate-600">Password</label><input name="rule-password" [(ngModel)]="newRule.password" type="password" class="border rounded px-2 py-1 text-sm" /></div>
          <div class="col-span-2"><label class="text-xs text-slate-600">Query Template (use {value})</label>
            <input name="rule-query" [(ngModel)]="newRule.query" class="w-full border rounded px-2 py-1 text-sm mono"
                   placeholder="SELECT rrn FROM table WHERE ref = '{value}' LIMIT 1" /></div>
        </div>
        <div class="mt-2 text-xs text-slate-500">Note: DB lookup is a stub in this prototype; implement server-side for real queries.</div>`;
    } else if (t === 'cross') {
      html = `
        <div>
          <label class="text-xs text-slate-600">Cross-file path</label>
          <input name="rule-path" [(ngModel)]="newRule.path" class="w-full border rounded px-2 py-1 text-sm mono" placeholder="/path/to/other.csv" />
          <div class="mt-2 text-xs text-slate-500">Choose rule type to apply on cross-file values (you can add a nested rule later).</div>
        </div>`;
    }

    this.formHtml = this.sanitizer.bypassSecurityTrustHtml(html);
  }

  /* ---------- rule CRUD ---------- */
  confirmAdd() {
    // const r = { ...this.newRule } as Rule;
    // if (!r.name) r.name = `${r.type}-${Date.now() % 1000}`;

    // // special handling for combine (input is outside ngModel)
    // if (r.type === 'combine') {
    //   const inp = (document.querySelector('input[placeholder="e.g. 1,3"]') as HTMLInputElement);
    //   if (inp) {
    //     r.cols = inp.value.split(',').map(s => parseInt(s.trim())).filter(n => !isNaN(n));
    //   }
    // }

    // this.pipeline.push(r);
    // this.clearForm();
    // this.runPreview();

    const dom = (sel: string) => document.querySelector(sel) as HTMLInputElement | HTMLTextAreaElement | null;

    const rRaw: any = { ...this.newRule };
    // override with DOM values when present
    const colVal = dom('input[name="rule-col"]')?.value;
    const regexVal = dom('input[name="rule-regex"]')?.value;
    const flagsVal = dom('input[name="rule-flags"]')?.value;
    const startVal = dom('input[name="rule-start"]')?.value;
    const lenVal = dom('input[name="rule-len"]')?.value;
    const trimEl = document.querySelector('input[name="rule-trim"]') as HTMLInputElement | null;
    const combineColsVal = dom('input[name="rule-combine-cols"]')?.value;
    const sepVal = dom('input[name="rule-sep"]')?.value;
    const hostVal = dom('input[name="rule-host"]')?.value;
    const portVal = dom('input[name="rule-port"]')?.value;
    const userVal = dom('input[name="rule-user"]')?.value;
    const passVal = dom('input[name="rule-password"]')?.value;
    const queryVal = dom('input[name="rule-query"]')?.value;
    const pathVal = dom('input[name="rule-path"]')?.value;

    const r: Rule = {
      type: rRaw.type!,
      name: (rRaw.name && String(rRaw.name).trim()) ? String(rRaw.name) : `${rRaw.type}-${Date.now() % 1000}`,
      col: (colVal !== undefined && colVal !== null && colVal !== '') ? Number(colVal) : (rRaw.col !== undefined ? Number(rRaw.col) : undefined),
      regex: regexVal ?? rRaw.regex,
      flags: flagsVal ?? rRaw.flags,
      start: (startVal !== undefined && startVal !== null && startVal !== '') ? Number(startVal) : (rRaw.start !== undefined ? Number(rRaw.start) : undefined),
      len: (lenVal !== undefined && lenVal !== null && lenVal !== '') ? Number(lenVal) : (rRaw.len !== undefined ? Number(rRaw.len) : undefined),
      trim: trimEl ? !!trimEl.checked : !!rRaw.trim,
      cols: undefined,
      sep: sepVal ?? rRaw.sep,
      host: hostVal ?? rRaw.host,
      port: portVal ?? rRaw.port,
      user: userVal ?? rRaw.user,
      query: queryVal ?? rRaw.query,
      path: pathVal ?? rRaw.path
    };

    if (r.type === 'combine') {
      const raw = combineColsVal ?? '';
      r.cols = raw.split(',')
        .map(s => s.trim())
        .filter(s => s !== '')
        .map(s => Number(s))
        .filter(n => !isNaN(n));
    }

    this.pipeline.push(r);
    this.clearForm();
    this.runPreview();
  }

  clearForm() {
    this.newRule = { type: 'direct', name: '' };
    this.buildForm();
  }

  edit(idx: number) {
    this.newRule = { ...this.pipeline[idx] };
    this.pipeline.splice(idx, 1);
    this.buildForm();
    this.runPreview();
  }

  remove(idx: number) {
    this.pipeline.splice(idx, 1);
    this.runPreview();
  }

  moveUp(idx: number) {
    if (idx === 0) return;
    [this.pipeline[idx - 1], this.pipeline[idx]] = [this.pipeline[idx], this.pipeline[idx - 1]];
    this.runPreview();
  }

  moveDown(idx: number) {
    if (idx === this.pipeline.length - 1) return;
    [this.pipeline[idx + 1], this.pipeline[idx]] = [this.pipeline[idx], this.pipeline[idx + 1]];
    this.runPreview();
  }

  /* ---------- rule description ---------- */
  describe(r: Rule): string {
    if (r.type === 'direct') return `col=${r.col} (${this.colNames[r.col!] ?? '?'})`;
    if (r.type === 'regex') return `col=${r.col}, /${r.regex}/${r.flags ?? ''}`;
    if (r.type === 'substring') return `col=${r.col}, start=${r.start}, len=${r.len}`;
    if (r.type === 'combine') return `cols=${(r.cols ?? []).join(',')}, sep="${r.sep ?? ''}"`;
    if (r.type === 'db') return `DB ${r.host ?? 'host'} query="${r.query ?? ''}"`;
    if (r.type === 'cross') return `path="${r.path ?? ''}"`;
    return '';
  }

  /* ---------- rule execution ---------- */
  applyRule(rule: Rule, row: string[]): string | null {
    if (rule.type === 'direct') {
      return row[rule.col!] ?? '';
    }
    if (rule.type === 'regex') {
      const src = (row[rule.col!] ?? '').toString();
      try {
        const re = new RegExp(rule.regex!, rule.flags ?? '');
        const m = re.exec(src);
        return m ? (m[1] ?? m[0]) : '';
      } catch { return ''; }
    }
    if (rule.type === 'substring') {
      const src = (row[rule.col!] ?? '').toString();
      const out = src.substring(rule.start!, rule.start! + rule.len!);
      return rule.trim ? out.trim() : out;
    }
    if (rule.type === 'combine') {
      const parts = (rule.cols ?? []).map(i => (row[i] ?? '').toString());
      return parts.join(rule.sep ?? '');
    }
    if (rule.type === 'db') {
      // stub
      const seed = row.join('|');
      return 'DB-' + btoa(seed).slice(0, 8);
    }
    if (rule.type === 'cross') {
      return ''; // stub
    }
    return '';
  }

  computeRRN(row: string[]): PreviewResult {
    for (const r of this.pipeline) {
      try {
        const val = this.applyRule(r, row);
        if (val && val !== '') {
          return { rrn: val, rule: r.name };
        }
      } catch { /* ignore */ }
    }
    return { rrn: null, rule: null };
  }

  runPreview() {
    this.previewResults = this.rows.map(r => this.computeRRN(r));
  }

  test(idx: number) {
    const rule = this.pipeline[idx];
    const results = this.rows.map(row => this.applyRule(rule, row) || '<no match>');
    alert(`Test results for rule "${rule.name}":\n\n` +
      results.map((v, i) => `row ${i}: ${v}`).join('\n'));
  }

  /* ---------- import / export ---------- */
  exportRules() {
    const data = { pipeline: this.pipeline, colNames: this.colNames, sampleRows: this.rows };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'rrn-rules.json'; a.click();
    URL.revokeObjectURL(url);
  }

  importRules() {
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json';
    input.onchange = (e: any) => {
      const file = e.target.files[0];
      const reader = new FileReader();
      reader.onload = (ev: any) => {
        try {
          const obj = JSON.parse(ev.target.result);
          this.pipeline = obj.pipeline ?? this.pipeline;
          this.colNames = obj.colNames ?? this.colNames;
          this.rows = obj.sampleRows ?? this.rows;
          this.runPreview();
        } catch { alert('Invalid import file'); }
      };
      reader.readAsText(file);
    };
    input.click();
  }

  /* ---------- regex tester ---------- */
  runRegex() {
    try {
      const re = new RegExp(this.regexInput, this.regexFlags);
      const out: any[] = [];
      let m;
      if (this.regexFlags.includes('g')) {
        while ((m = re.exec(this.regexSample)) !== null) {
          out.push(m.slice(0));
          if (m.index === re.lastIndex) re.lastIndex++;
        }
      } else {
        m = re.exec(this.regexSample);
        if (m) out.push(m.slice(0));
      }
      this.regexOutput = `<pre class="mono text-sm text-dark p-2 bg-slate-50 rounded">${JSON.stringify(out, null, 2)}</pre>`;
    } catch (err: any) {
      this.regexOutput = `<div class="text-red-600">Regex error: ${err.message}</div>`;
    }
  }

  /* ---------- dummy addRule (keeps original button) ---------- */
  addRule() { /* no-op – button is just a label */ }


}

interface ColumnMapping {
  id?: number | null;
  colName: string;
  colIndex: number | null | string;
  format: string;
  mandatory: boolean;
  type: string;
  description: string;
}

interface TxnRow {
  row: number;
  transactionDate: string;
  transactionId: string;
  amount: number;
  accountNumber: string;
  referenceNumber: string;
  currency: string;
  transactionType: string;
  debitAmount: number;
  creditAmount: number;
  [k: string]: any;
}

type RuleType = 'direct' | 'regex' | 'substring' | 'combine' | 'db' | 'cross';

interface Rule {
  type: RuleType;
  name: string;
  col?: number;
  regex?: string;
  flags?: string;
  start?: number;
  len?: number;
  trim?: boolean;
  cols?: number[];
  sep?: string;
  host?: string;
  port?: string;
  user?: string;
  query?: string;
  path?: string;
}

interface PreviewResult { rrn: string | null; rule: string | null; }