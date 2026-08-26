import { Component, EventEmitter, Input, Output, OnChanges, OnDestroy, SimpleChanges, ViewChild, HostListener } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatAutocomplete } from '@angular/material/autocomplete';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

export interface ModuleTypeOption {
  id: string  | null; 
  name: string;
}

export interface RollbackTableColumn {
  field: string;
  label: string;
  type?: 'badge' | 'date' | string;
  width?: string;
  sortable?: boolean;
}

@Component({
  selector: 'app-rollback-table',
  standalone: false,
  templateUrl: './rollback-table.component.html',
  styleUrl: './rollback-table.component.sass',
})
export class RollbackTableComponent implements OnChanges, OnDestroy {
  protected readonly permissionsReference = PermissionsReference
  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = [];

  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';
  @Input() addButtonLabel = 'Add';
  @Input() buttonPermission: string = '';
  @Input() showAddButton = true;
  @Input() totalDataCount: number = 0;
  @Input() isLoading = false;
  @Input() noRecordsMessage = 'No records available at the moment.';
  @Output() add = new EventEmitter<void>();

  searchText: string = '';
  @Output() search = new EventEmitter<string>();
  @Output() paginationChange = new EventEmitter<{ pageNumber: number; pageSize: number }>();

  @Input() columns: RollbackTableColumn[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];

  @Input() showExcel: boolean = true;
  @Input() showPdf: boolean = true;

  @Input() showSearch = true;
  @Input() serverSideSearch = false;
  @Input() searchPlaceholder = 'Search';
  @Input() ModuleTypefilter = '';
  @Input() maxVisibleActions: number = 2;
  module = '';
  component = 'recon-status';

  @Output() moduleTypeChanged = new EventEmitter<string  | null>();
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;

  moduleControl = new FormControl<ModuleTypeOption | string | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private allOption: ModuleTypeOption = { id: null, name: 'All records' };

  private destroy$ = new Subject<void>();
  private valueChangesSub?: Subscription;

  @Input()pageIndex = 0;
  @Input() pageSize = 10;

  @Output() rowClick = new EventEmitter<any>();

  filteredData: any[] = [];
  pagedData: any[] = [];
  private originalData: any[] = [];

  sortColumn = '';
  sortDirection: 'asc' | 'desc' | null = null;

  // Add these outputs to the component
  @Output() sortChange = new EventEmitter<{ field: string; direction: 'asc' | 'desc' }>();

  // Add a new input for server-side sorting
  @Input() serverSideSort = false;

  rowsPerPage = 10;
  rowsPerPageOptions: number[] = [5, 10, 20, 50, 100];

  constructor() {
    this.moduleControl.setValue(this.allOption, { emitEvent: false });
    this.filteredModuleTypes = [this.allOption];
  }

  ngOnInit(): void {
    console.log('totalPages:', this.totalPages);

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
        if (typeof value === 'string') {
          return;
        }
        if (!value || (value && typeof value === 'object' && value.id === null)) {
          this.moduleTypeChanged.emit(null);
          return;
        }
        const selected = value as ModuleTypeOption;
        this.moduleTypeChanged.emit(selected.id);
      });
    this.syncDisplayData();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['moduleTypes'] && this.moduleTypes?.length) {
      this.filteredModuleTypes = [this.allOption, ...this.moduleTypes];

      const current = this.moduleControl.value;
      if (
        !current ||
        (typeof current === 'object' &&
          current.id !== null &&
          !this.moduleTypes.some(m => m.id === current.id))
      ) {
        this.moduleControl.setValue(this.allOption, { emitEvent: false });
      }
    }

    if (changes['data']) {
      this.syncDisplayData();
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

    this.syncDisplayData();
  }

  syncDisplayData(): void {
  this.originalData = [...(this.data || [])];

  this.filteredData = [...(this.data || [])];

  this.applyCurrentSorting();

  if (this.isServerPaginated) {
    this.pagedData = [...this.filteredData];
  } else {
    this.updatePagedData();
  }
}

  displayModuleType(option: any): string {
    return option && typeof option === 'object' ? option.name : (option || '');
  }

  onModuleFocus(): void {
    this.filteredModuleTypes = [this.allOption, ...this.moduleTypes];
  }

  onModuleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const inputValue = input.value.trim().toLowerCase();

    if (inputValue) {
      this.filteredModuleTypes = [
        this.allOption,
        ...this.moduleTypes.filter(m => m.name.toLowerCase().includes(inputValue)),
      ];
    } else {
      this.filteredModuleTypes = [this.allOption, ...this.moduleTypes];
    }
  }

  onModuleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && this.filteredModuleTypes.length > 0) {
      const first = this.filteredModuleTypes[0];
      this.moduleControl.setValue(first, { emitEvent: false });
      this.moduleTypeChanged.emit(first.id ?? null);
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
    this.moduleTypeChanged.emit(selected?.id ?? null);
  }

  onModuleBlur(): void {
    const value = this.moduleControl.value;

    if (typeof value === 'string' && value.trim()) {
      const matched = this.moduleTypes.find(
        m => m.name.toLowerCase() === value.trim().toLowerCase()
      );

      if (matched) {
        this.moduleControl.setValue(matched, { emitEvent: false });
        this.moduleTypeChanged.emit(matched.id);
      } else {
        this.moduleControl.setValue(this.allOption, { emitEvent: false });
        this.moduleTypeChanged.emit(null);
      }
    }
  }

  isSelectedModule(): boolean {
    const value = this.moduleControl.value;
    return !!value && typeof value === 'object' && (value as ModuleTypeOption).id !== null;
  }

  clearModuleFilter(): void {
    this.moduleControl.setValue(this.allOption, { emitEvent: false });
    this.moduleTypeChanged.emit(null);
  }


  onAdd(): void {
    this.add.emit();
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.search.emit(this.searchText);
    if (!this.serverSideSearch) {
      this.applyFilter();
    }
  }

  applyFilter(): void {
  const term = this.searchText?.trim().toLowerCase();

  if (term) {
    this.filteredData = this.data.filter(row =>
      Object.values(row).some(value =>
        String(value).toLowerCase().includes(term)
      )
    );
  } else {
    this.filteredData = [...this.data];
  }

  if (this.sortDirection) {
    this.applyCurrentSorting();
  }

  this.pageIndex = 0;
  this.updatePagedData();
}

  pageChangeEvent(): void {
    console.log("pagenumber", this.pageIndex)
    console.log("pagesize", this.pageSize)
    this.paginationChange.emit({ pageNumber: this.pageIndex, pageSize: this.pageSize });
  }

  updatePagedData(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedData = this.filteredData.slice(start, start + this.pageSize);
  }

  get isServerPaginated(): boolean {
    return this.totalDataCount > 0;
  }

  get totalPages(): number[] {
    const count = (this.serverSideSearch || this.isServerPaginated)
      ? Math.ceil(this.totalDataCount / this.pageSize)
      : Math.ceil(this.filteredData.length / this.pageSize);
    return Array.from({ length: count }, (_, i) => i);
  }

  get pageStart(): number {
    return this.data.length ? this.pageIndex * this.pageSize + 1 : 0;
  }

  get pageEnd(): number {
    return (this.serverSideSearch || this.isServerPaginated)
      ? Math.min((this.pageIndex + 1) * this.pageSize, this.totalDataCount)
      : Math.min((this.pageIndex + 1) * this.pageSize, this.filteredData.length);
  }

  get totalElements(): number {
    return (this.serverSideSearch || this.isServerPaginated) ? this.totalDataCount : this.filteredData.length;
  }

  goToPage(index: number): void {
    this.pageIndex = index;
    if (this.serverSideSearch || this.isServerPaginated) {
      this.pageChangeEvent();
    } else {
      this.updatePagedData();
    }
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      if (this.serverSideSearch || this.isServerPaginated) {
        this.pageChangeEvent();
      } else {
        this.updatePagedData();
      }
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages.length - 1) {
      this.pageIndex++;
      if (this.serverSideSearch || this.isServerPaginated) {
        this.pageChangeEvent();
      } else {
        this.updatePagedData();
      }
    }
  }

  onPageSizeChange(): void {
    this.pageIndex = 0;
    if (this.serverSideSearch || this.isServerPaginated) {
      this.pageChangeEvent();
    } else {
      this.updatePagedData();
    }
  }

  setRowsPerPage(n: number) {
    this.rowsPerPage = n;
    this.pageSize = n;
    this.pageIndex = 0;
    this.updatePagedData();
  }

  toggleRowActions(row: any, event: MouseEvent): void {
    const button = event.currentTarget as HTMLElement;
    const rect = button.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropdownHeight = 160; 
    this.pagedData.forEach(r => {
      if (r !== row) {
        r.showMoreActions = false;
        r.dropdownPosition = null;
      }
    });

    const shouldOpenUpward = spaceBelow < dropdownHeight;
    row.dropdownPosition = shouldOpenUpward ? 'top' : 'bottom';
    row.showMoreActions = !row.showMoreActions;
  }

  closeRowActions(row: any) {
    row.showMoreActions = false;
  }
  @HostListener('document:click', ['$event'])
  onClickOutside(event: Event) {
    const targetElement = event.target as HTMLElement;
    const clickedInsideDropdown = targetElement.closest('.row-actions-container');
    const clickedOnButton = targetElement.closest('.ellipsis-btn');
    if (clickedInsideDropdown || clickedOnButton) return;
    this.pagedData.forEach(row => row.showMoreActions = false);
  }

  get isAnyDropdownOpen(): boolean {
    return this.pagedData.some(row => row.showMoreActions);
  }

  getVisibleActions(row: any): any[] {
    return this.actions.filter(action =>
      !action.show || action.show(row)
    );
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
    if (status === true || status === 1 || value === 'approved') {
      return {
        text: 'Approved',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      };
    }
    if (status === false || status === 0 || value === 'pending_approval') {
      return {
        text: 'Pending',
        class: 'text-white bg-[#2A5CAA]'
      };
    }
    if (value === 'rejected') {
      return {
        text: 'Rejected',
        class: 'text-red-400 bg-[#2A5CAA]/10' 
      };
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
    this.searchText = '';
    this.search.emit('');
    this.applyFilter();
    this.paginationChange.emit({ pageNumber: this.pageIndex, pageSize: this.pageSize });
  }

  getRowNumber(index: number): number {
    return index + 1 + this.pageIndex * this.pageSize;
  }

  exportToExcel(): void {
    const exportData = this.filteredData.map(row => {
      const obj: any = {};
      this.columns.forEach(col => {
        if (col.type === 'badge') {
          obj[col.label] = this.getStatusBadgeClass(row[col.field]).text;
        } else if (col.type === 'date') {
          obj[col.label] = row[col.field] ? this.formatBackendDate(row[col.field])?.toLocaleDateString() : '';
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

  // Update onSort method to emit server-side sort events
  onSort(column: RollbackTableColumn): void {
    if (
      column.sortable === false ||
      !column.field ||
      column.field === 'index'
    ) {
      return;
    }

    // Different column → ASC
    if (this.sortColumn !== column.field) {
      this.sortColumn = column.field;
      this.sortDirection = 'asc';
    }
    // Same column → ASC → DESC → null (clear sorting)
    else if (this.sortDirection === 'asc') {
      this.sortDirection = 'desc';
    }
    else if (this.sortDirection === 'desc') {
      this.sortDirection = null;
    }
    else {
      this.sortDirection = 'asc';
    }

    // If server-side sorting is enabled, emit the sort event
    if (this.isServerPaginated || this.serverSideSort) {
      this.sortChange.emit({ 
        field: this.sortColumn || '', 
        direction: this.sortDirection || 'asc' 
      });
    } else {
      // Client-side sorting (existing logic)
      if (this.sortDirection === null) {
        this.filteredData = [...this.originalData];
        const term = this.searchText?.trim().toLowerCase();
        if (term) {
          this.filteredData = this.originalData.filter(row =>
            Object.values(row).some(value =>
              String(value).toLowerCase().includes(term)
            )
          );
        }
      } else {
        this.applyCurrentSorting();
      }
      this.pageIndex = 0;
      this.updatePagedData();
    }
  }

applyCurrentSorting(): void {
  if (!this.sortColumn || !this.sortDirection) {
    return;
  }

  const column = this.columns.find(
    col => col.field === this.sortColumn
  );

  if (!column || column.sortable === false) {
    return;
  }

  this.filteredData.sort((a, b) => {
    const valueA = this.getSortableValue(
      a?.[this.sortColumn],
      column
    );

    const valueB = this.getSortableValue(
      b?.[this.sortColumn],
      column
    );

    let comparison = 0;

    if (valueA === null && valueB === null) {
      comparison = 0;
    } else if (valueA === null) {
      comparison = 1;
    } else if (valueB === null) {
      comparison = -1;
    } else if (
      typeof valueA === 'number' &&
      typeof valueB === 'number'
    ) {
      comparison = valueA - valueB;
    } else {
      comparison = String(valueA).localeCompare(
        String(valueB),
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
}

  getSortIcon(column: RollbackTableColumn): string {
  if (
    column.sortable === false ||
    column.field === 'index'
  ) {
    return '';
  }

  if (this.sortColumn !== column.field) {
    return '';
  }

  if (this.sortDirection === 'asc') {
    return 'arrow_upward';
  }

  if (this.sortDirection === 'desc') {
    return 'arrow_downward';
  }

  return '';
}

getSortableValue(
  value: any,
  column: RollbackTableColumn
): string | number | null {
  if (
    value === null ||
    value === undefined ||
    value === ''
  ) {
    return null;
  }

  if (column.type === 'date') {
    const date = this.formatBackendDate(value);

    if (date && !isNaN(date.getTime())) {
      return date.getTime();
    }

    return null;
  }

  if (typeof value === 'number') {
    return value;
  }

  if (
    typeof value === 'boolean'
  ) {
    return value ? 1 : 0;
  }

  const numericValue = Number(value);

  if (
    typeof value === 'string' &&
    value.trim() !== '' &&
    !isNaN(numericValue)
  ) {
    return numericValue;
  }

  return String(value).trim().toLowerCase();
}

isSorted(column: RollbackTableColumn): boolean {
  return this.sortColumn === column.field;
}
}