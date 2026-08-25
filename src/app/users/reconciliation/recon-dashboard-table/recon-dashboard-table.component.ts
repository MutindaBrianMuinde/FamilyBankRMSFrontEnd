import { SelectionModel } from '@angular/cdk/collections';
import { DateRangePickerComponent } from 'src/app/shared/components/date-range-picker/date-range-picker.component';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  SimpleChanges,
  OnChanges,
  ChangeDetectorRef,
  ViewChild
} from '@angular/core';
import { debounceTime, distinctUntilChanged, Subject, Subscription, takeUntil } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { ColumnPreferenceModalComponent } from '../column-preference-modal/column-preference-modal.component';
import { FormGroup } from '@angular/forms';
import { ServiceService } from '../../services/service.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { FormControl } from '@angular/forms';
import { MatAutocomplete } from '@angular/material/autocomplete';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

interface VerifyResponse {
  data: {
    statusCode: number;
    message: string;
  };
}

export interface ModuleTypeOption {
  id: number | null;
  name: string;
}

@Component({
  selector: 'app-recon-dashboard-table',
  standalone: false,
  templateUrl: './recon-dashboard-table.component.html',
  styleUrl: './recon-dashboard-table.component.sass'
})
export class ReconDashboardTableComponent implements OnChanges {
  protected readonly PermissionsReference = PermissionsReference;
  @Input() moduleMode = "";
  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = [];

  @Input() pageTitle = '';
  @Input() label: string;
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';
  @Input() addButtonLabel = 'Add';
  @Input() showAddButton = true;
  @Input() isLoading = false;
  @Input() noRecordsMessage = 'No records available at the moment.';
  @Input() columnPreferenceData: any;
  @Output() add = new EventEmitter<void>();

  searchText: string = '';
  @Output() search = new EventEmitter<string>();
  @Output("search") searchEm: EventEmitter<any[]> = new EventEmitter<any[]>();
  @Output() rowClick = new EventEmitter<any>();
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();
  @Output() validateExceptions = new EventEmitter<number[]>();
  @Output() verifyPendingExceptions = new EventEmitter<number[]>();
  @Output() columnsChanged = new EventEmitter<any>();
  @Output() pageChange = new EventEmitter<{ pageIndex: number; pageSize: number }>();

  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() form: any;
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];
  @Input() activeTab: string;

  @Input() showExcel: boolean = true;
  @Input() showPdf: boolean = true;

  @Input() showSearch = true;
  @Input() searchPlaceholder = 'Search...';
  @Input() ModuleTypefilter = '';
  module = '';
  component = 'recon-status';

  @Output() moduleTypeChanged = new EventEmitter<string | null>();
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;

  @Output() sortChange = new EventEmitter<{
    active: string;
    direction: 'asc' | 'desc' | '';
  }>();

  sortField = '';
  sortDirection: 'asc' | 'desc' | '' = '';

  moduleControl = new FormControl<ModuleTypeOption | string | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private destroy$ = new Subject<void>();
  private valueChangesSub?: Subscription;

  @Input() pageIndex = 0;
  @Input() pageSize = 10;
  @Input() totalElements = 0;
  searchValue: string;
  telcom: any;

  filteredData: any[] = [];
  pagedData: any[] = [];

  loading: boolean = false;
  selection = new SelectionModel<any>(true, []);
  private search$ = new Subject<string>();

  rowsPerPage = 10;
  rowsPerPageOptions: number[] = [10, 50, 100, 500, 1000, 10000];

  constructor(
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private snackbar: NotificationToastService,
    private httumService: ServiceService
  ) { }

  ngOnInit(): void {
    this.setPageSize();
    window.addEventListener('resize', () => this.setPageSize());

    this.valueChangesSub = this.moduleControl.valueChanges
      .pipe(
        debounceTime(350),
        distinctUntilChanged((prev, curr) => {
          const prevId = prev && typeof prev === 'object' ? prev.id : prev;
          const currId = curr && typeof curr === 'object' ? curr.id : curr;
          return prevId === currId;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(value => {
        if (!value || typeof value === 'string') {
          return;
        }
        if (!value || (value && typeof value === 'object' && value.id === null)) {
          this.moduleTypeChanged.emit(null);
          return;
        }
        const selected = value as ModuleTypeOption;
        this.moduleTypeChanged.emit(selected.name ?? null);
      });
    this.search$.pipe(
      debounceTime(400), 
      distinctUntilChanged())
      .subscribe(value => { 
        this.pageIndex = 0; // Reset to first page when searching
        this.searchEm.emit([ this.pageIndex, this.pageSize, value ]); 
    });
    this.updatePagedData();
  }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('tab', this.activeTab);
    console.log('form', this.form);
    if (changes['columns']) {
      const hasSelect = this.columns.some(c => c.field === 'select');
      // if (!hasSelect) {
      //   this.columns = [
      //     { field: 'select', label: '', type: 'checkbox' },
      //     ...this.columns
      //   ];
      // }
    }

    if (changes['moduleTypes'] && this.moduleTypes?.length) {
      this.filteredModuleTypes = [...this.moduleTypes];

      const current = this.moduleControl.value;
      if (
        !current ||
        (typeof current === 'object' &&
          current.id !== null &&
          !this.moduleTypes.some(m => m.id === current.id))
      ) {
        this.moduleControl.setValue(null, { emitEvent: false });
      }
    }

    if (changes['data'] && this.data) {
      this.filteredData = [...this.data];
      this.selection.clear();

      if (this.sortField && this.sortDirection) {
        this.applySorting();
      } else {
        this.updatePagedData();
      }

      this.cdr.detectChanges();
    }

    if (changes['pageIndex']) {
      this.pageIndex = changes['pageIndex'].currentValue;
      this.updatePagedData();
      this.cdr.detectChanges();
    }

    if (changes['pageSize']) {
      this.rowsPerPage = this.pageSize;
    }
  }

  setPageSize() {
    const height = window.innerHeight;

    if (height > 1200) {
      this.pageSize = 20;
    } else if (height > 900) {
      this.pageSize = 15;
    } else {
      this.pageSize = 10;
    }

    this.pageChange.emit({
      pageIndex: 0,
      pageSize: this.pageSize
    });
  }

  displayModuleType(option: any): string {
    return option && typeof option === 'object' ? option.name : (option || '');
  }

  onModuleFocus(): void {
    this.filteredModuleTypes = [...this.moduleTypes];
  }

  onModuleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const inputValue = input.value.trim().toLowerCase();

    if (inputValue) {
      this.filteredModuleTypes = this.moduleTypes.filter(m => m.name.toLowerCase().includes(inputValue));
    } else {
      this.filteredModuleTypes = [...this.moduleTypes];
    }
  }

  onModuleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.filteredModuleTypes.length > 0) {
      const first = this.filteredModuleTypes[0];
      this.moduleControl.setValue(first, { emitEvent: false });
      this.moduleTypeChanged.emit(first.name ?? null);
      event.preventDefault();
    }

    const val = this.moduleControl.value;
    if (
      typeof val === 'object' &&
      val !== null &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey &&
      event.key.length === 1 &&
      /^[a-zA-Z0-9 ]$/.test(event.key)
    ) {
      this.moduleControl.setValue('');
    }
  }

  onModuleSelected(event: any): void {
    const selected = event.option.value as ModuleTypeOption | null;
    this.moduleControl.setValue(selected, { emitEvent: false });
    if (!selected || selected.id === null) {
      this.moduleTypeChanged.emit(null);
    } else {
      this.moduleTypeChanged.emit(selected.name);
    }
  }

  onModuleBlur(): void {
    const value = this.moduleControl.value;

    if (typeof value === 'string' && value.trim()) {
      const matched = this.moduleTypes.find(
        m => m.name.toLowerCase() === value.trim().toLowerCase()
      );

      if (matched) {
        this.moduleControl.setValue(matched, { emitEvent: false });
        this.moduleTypeChanged.emit(matched.name);
      } else {
        this.moduleControl.setValue(null, { emitEvent: false });
        this.moduleTypeChanged.emit(null);
      }
    }
  }

  isSelectedModule(): boolean {
    const value = this.moduleControl.value;
    return !!value && typeof value === 'object' && (value as ModuleTypeOption).id !== null;
  }

  clearModuleFilter(): void {
    this.moduleControl.setValue(null, { emitEvent: false });
    this.moduleTypeChanged.emit(null);
  }

  updatePagedData(): void {
    // When the parent component is using server-side paging, `data` already contains
    // only the current page rows. Do not slice it again, otherwise page 2+ becomes empty.
    if (this.totalElements > this.filteredData.length) {
      this.pagedData = [...this.filteredData];
      return;
    }

    const startIndex = this.pageIndex * this.pageSize;
    this.pagedData = this.filteredData.slice(startIndex, startIndex + this.pageSize);
  }

  onSearchChange(value: string) { 
    this.searchValue = value; 
    this.search$.next(value); 
  }

  applyFilter(): void {
    const term = this.searchValue?.trim().toLowerCase();

    if (!term) {
      this.filteredData = [...this.data];
    } else {
      this.filteredData = this.data.filter(row =>
        Object.values(row).some(value =>
          String(value).toLowerCase().includes(term)
        )
      );
    }

    this.pageIndex = 0;
    if (this.sortField && this.sortDirection) {
      this.sortFilteredData();
    } else {
      this.updatePagedData();
    }
  }

  sortFilteredData(): void {
    if (!this.sortField || !this.sortDirection) {
      this.updatePagedData();
      return;
    }

    this.filteredData.sort((a, b) => {
      const aValue = this.getSortableValue(
        a?.[this.sortField]
      );

      const bValue = this.getSortableValue(
        b?.[this.sortField]
      );

      let comparison = 0;

      if (aValue === null && bValue === null) {
        comparison = 0;
      } else if (aValue === null) {
        comparison = -1;
      } else if (bValue === null) {
        comparison = 1;
      } else if (
        typeof aValue === 'number' &&
        typeof bValue === 'number'
      ) {
        comparison = aValue - bValue;
      } else {
        comparison = String(aValue).localeCompare(
          String(bValue),
          undefined,
          {
            numeric: true,
            sensitivity: 'base'
          }
        );
      }

      return this.sortDirection === 'asc'
        ? comparison
        : -comparison;
    });

    this.updatePagedData();
  }

  validateHTTUM() {
    if (!this.form) {
      this.snackbar.alertError('Please fill out the filters before validating upload file records');
      return;
    }

    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.id);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Validate Upload File Transaction Record(s)',
        message: `Are you sure you want to validate the record(s)?`,
        confirmText: 'Validate',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.markHTTUMExceptions(exceptionId).subscribe({
          next: (res: VerifyResponse) => {
            this.snackbar.alertSuccess(res.data.message);
            this.selection.clear();
            this.triggerAnalytics.emit();
            this.pageIndex = 0;
            this.updatePagedData();  
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||
              err?.error?.message ||
              'Approval failed';
            this.snackbar.alertError(errorMessage);
          }
        });
      }
    });
  }

  verifyHTTUM() {
    if (!this.form) {
      this.snackbar.alertError('Please fill out the filters before verifying upload file records');
      return;
    }

    let exceptionId = this.selection.selected.map(selected => selected.id).filter(id => !!id);
    console.log('id', exceptionId)

    if (!exceptionId.length) {
      this.snackbar.alertError('Please select record(s) to verify.');
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Verify Upload File Transaction Record(s)',
        message: `Are you sure you want to verify the record(s)?`,
        confirmText: 'Verify',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.verifyHTTUMExceptions(exceptionId).subscribe({
          next: (res: VerifyResponse) => {
            this.snackbar.alertSuccess(res.data.message);
            this.selection.clear();
            this.triggerAnalytics.emit();
            this.pageIndex = 0;
            this.updatePagedData();  
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||
              err?.error?.message ||
              'Approval failed';
            this.snackbar.alertError(errorMessage);
          }
        });
      }
    });
  }

  get pageStart(): number {
    return this.totalElements === 0
      ? 0
      : this.pageIndex * this.pageSize + 1;
  }

  get totalPages(): number {
    return Math.ceil(this.totalElements / this.pageSize);
  }

  get pageEnd(): number {
    return Math.min(
      (this.pageIndex + 1) * this.pageSize,
      this.totalElements
    );
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageChange.emit({
        pageIndex: this.pageIndex - 1,
        pageSize: this.pageSize
      });
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages - 1) {
      this.pageChange.emit({
        pageIndex: this.pageIndex + 1,
        pageSize: this.pageSize
      });
    }
  }

  goToPage(index: number): void {
    if (index !== this.pageIndex && index >= 0 && index < this.totalPages) {
      this.pageChange.emit({
        pageIndex: index,
        pageSize: this.pageSize
      });
    }
  }

  setRowsPerPage(n: number) {
    this.rowsPerPage = n;
    this.pageSize = n;
    this.pageIndex = 0;
    this.updatePagedData();
    this.pageChange.emit({
      pageIndex: this.pageIndex,
      pageSize: this.pageSize
    });
  }

  formatBackendDate(value: any): Date | null {
    if (!value) return null;

    // LocalDate → [yyyy, mm, dd]
    if (Array.isArray(value) && value.length === 3) {
      const [year, month, day] = value;
      return new Date(year, month - 1, day);
    }

    // LocalDateTime → [yyyy, mm, dd, hh, mm, ss, nanos]
    if (Array.isArray(value) && value.length >= 6) {
      const [year, month, day, hour, minute, second] = value;
      return new Date(year, month - 1, day, hour, minute, second);
    }

    // Already a valid date/string
    return new Date(value);
  }

  getStatusBadgeClass(status: any): { text: string; class: string } {
    const value = String(status)?.toLowerCase();
    if (status === true || status === 1 || value === 'match') {
      return {
        text: 'Matched',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      };
    }
    if (status === false || status === 0 || value === 'pending') {
      return {
        text: 'Pending',
        class: 'text-white bg-[#2A5CAA]'
      };
    }
    if (value === 'exception' || value === 'exceptions') {
      return {
        text: 'Exception',
        class: 'text-red-400 bg-[#2A5CAA]/10' 
      };
    }
    return {
      text: String(status),
      class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
    };
  }

  getBoolBadgeClass(status: any): { text: string; class: string } {
    const value = String(status)?.toLowerCase();
    if (status === true || status === 1 || value === 'true') {
      return {
        text: 'Yes',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      }
    }
    if (status === false || status === 0 || value === 'false') {
      return {
        text: 'No',
        class: 'text-white bg-[#2A5CAA]'
      }
    }
  }

  getActionLabel(icon: string): string {
    const map: Record<string, string> = {
      visibility: 'View',
      edit: 'Edit',
      delete: 'Delete',
      lock: 'Lock',
      lock_open: 'Unlock',
      block: 'Block',
      check_circle: 'Activate',
      download: 'View',

    };
    return map[icon] || '';
  }

  clearSearch() {
    this.searchValue = '';
    this.search.emit('');
    this.onSearchChange(''); 
  }

  getRowNumber(index: number): number {
    return index + 1 + this.pageIndex * this.pageSize;
  }

  openSettings() {
    if(!this.columnPreferenceData || this.columnPreferenceData === null) return
    const dialogRef = this.dialog.open(ColumnPreferenceModalComponent, {
      width: '400px',
      height: '600px',
      data: {
        ...this.columnPreferenceData
      }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (!result) return;

      console.log("Dialog closed with data:", result);
      this.columnsChanged.emit(result.columnPreference);
    });
  }

  filterForm: FormGroup;
  openDatePicker() {
    const dialogRef = this.dialog.open(DateRangePickerComponent, {
      maxHeight: "85vh",
      data: { mode: "single-date" }, // or 'range' if needed
    });
  
    dialogRef.afterClosed().subscribe((result: any) => {
      if (!result) return;
  
      if (result.date) {
        // Single-date mode
        this.filterForm.patchValue({ startDate: result.date, endDate: "" });
      } else if (result.start && result.end) {
        // Range mode
        this.filterForm.patchValue({
          startDate: result.start,
          endDate: result.end,
        });
      }
    });
  }

  isAllSelected(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected === numRows && numRows > 0;
  }

  isIndeterminate(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected > 0 && numSelected < numRows;
  }

  masterToggle(event: Event): void {
    event.stopPropagation();

    if (this.isAllSelected()) {
      this.selection.clear();
    } else {
      this.filteredData.forEach(row => this.selection.select(row));
    }
    this.cdr.detectChanges();
  }

  toggleRow(row: any, event: Event): void {
    event.stopPropagation();
    this.selection.toggle(row);
    this.cdr.detectChanges();
  }

  exportToExcel(): void {
    const exportData = this.filteredData.map(row => {
      const obj: any = {};
      this.columns.forEach(col => {
        if (col.type === 'badge') {
          obj[col.label] = this.getStatusBadgeClass(row[col.field]).text;
        } else if (col.type === 'date') {
          obj[col.label] = row[col.field] ? new Date(row[col.field]).toLocaleDateString() : '';
        } else {
          obj[col.label] = row[col.field];
        }
      });
      return obj;
    });

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(exportData);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `${this.pageTitle || 'export'}.xlsx`);
  }

  exportToPDF(): void {
    if (!this.filteredData.length) return;

    const doc = new jsPDF();

    const head = [this.columns.map(col => col.label)];

    const body = this.filteredData.map(row =>
      this.columns.map(col => {
        if (col.type === 'badge') {
          return this.getStatusBadgeClass(row[col.field]).text;
        } else if (col.type === 'date') {
          return row[col.field] ? new Date(row[col.field]).toLocaleDateString() : '';
        } else {
          return row[col.field];
        }
      })
    );

    autoTable(doc, {
      head,
      body,
      startY: 20,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [42, 92, 170] },
    });

    doc.save(`${this.pageTitle || 'export'}.pdf`);
  }

  isSortable(col: any): boolean {
    // Explicitly disabled
    if (col.sortable === false) {
      return false;
    }

    // Explicitly enabled
    if (col.sortable === true) {
      return true;
    }

    // Default non-sortable columns
    const nonSortableFields = [
      'index',
      'select',
      'checkbox',
      'action',
      'actions'
    ];

    return !nonSortableFields.includes(col.field) && col.type !== 'checkbox';
  }

  onSort(col: any): void {
    if (!this.isSortable(col)) {
      return;
    }

    if (this.sortField !== col.field) {
      this.sortField = col.field;
      this.sortDirection = 'asc';
    } else {
      switch (this.sortDirection) {
        case 'asc':
          this.sortDirection = 'desc';
          break;

        case 'desc':
          this.sortField = '';
          this.sortDirection = '';
          break;

        default:
          this.sortDirection = 'asc';
          break;
      }
    }

    this.pageIndex = 0;

    this.applySorting();

    this.sortChange.emit({
      active: this.sortField,
      direction: this.sortDirection
    });
  }

  applySorting(): void {
    if (!this.sortField || !this.sortDirection) {
      this.filteredData = [...this.data];
      this.updatePagedData();
      return;
    }

    this.sortFilteredData();
  }

  getSortableValue(value: any): any {
    if (value === null || value === undefined || value === '') {
      return null;
    }

    // Java LocalDate / LocalDateTime arrays
    if (Array.isArray(value)) {
      const date = this.formatBackendDate(value);

      if (date && !isNaN(date.getTime())) {
        return date.getTime();
      }

      return value.join('-');
    }

    // Native Date
    if (value instanceof Date) {
      return value.getTime();
    }

    // Numbers
    if (typeof value === 'number') {
      return value;
    }

    // Booleans
    if (typeof value === 'boolean') {
      return value ? 1 : 0;
    }

    // Numeric strings
    const numericValue = Number(value);

    if (
      typeof value === 'string' &&
      value.trim() !== '' &&
      !isNaN(numericValue)
    ) {
      return numericValue;
    }

    // Dates represented as strings
    if (typeof value === 'string') {
      const dateValue = new Date(value);

      if (
        !isNaN(dateValue.getTime()) &&
        /\d{4}[-/]\d{2}[-/]\d{2}/.test(value)
      ) {
        return dateValue.getTime();
      }
    }

    return String(value).toLowerCase();
  }
}