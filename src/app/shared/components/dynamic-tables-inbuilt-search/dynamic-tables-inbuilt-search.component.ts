import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  OnInit,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  Pipe,
  HostListener,
  ChangeDetectorRef,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatAutocomplete } from '@angular/material/autocomplete';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { SelectionModel } from '@angular/cdk/collections';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
export interface ModuleTypeOption {
  id: number | null;
  name: string;
}


@Component({
  selector: 'app-dynamic-tables-inbuilt-search',
  standalone: false,
  templateUrl: './dynamic-tables-inbuilt-search.component.html',
  styleUrl: './dynamic-tables-inbuilt-search.component.scss',
})
export class DynamicTablesInbuiltSearchComponent {
  protected readonly permissions = PermissionsReference;

  @Input() showModuleTypeFilter = false;
  @Input() showPermissionFilter: boolean = false
  @Input() moduleTypes: ModuleTypeOption[] = [];

  @Input() totalDataCount: number = 0;
  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';
  @Input() addButtonLabel = 'Add';
  @Input() showAddButton = true;
  @Output() add = new EventEmitter<void>();   
  @Input() isLoading = false;
  @Input() noRecordsMessage = 'No records available at the moment.';



  searchText: string = '';
  @Output() search = new EventEmitter<string>();
  @Output() selectionChange = new EventEmitter<any>();
  @Output() paginationChange = new EventEmitter<{ pageNumber: number; pageSize: number }>();
  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() selectedData: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];

  @Input() showExcel: boolean = true;
  @Input() showPdf: boolean = true;

  @Input() showSearch = true;
  @Input() searchPlaceholder = 'Search';
  @Input() ModuleTypefilter = '';

  @Input() maxVisibleActions: number = 2;

  module = '';
  component = 'recon-status';

  @Output() moduleTypeChanged = new EventEmitter<number | null>();
  @Output() permissionCategoryChanged = new EventEmitter<string>()
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;

  moduleControl = new FormControl<ModuleTypeOption | string | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private allOption: ModuleTypeOption = { id: null, name: 'All records' };
  permissionCategories: string[] = ['CONFIG', 'MODULE'];

  private destroy$ = new Subject<void>();
  private valueChangesSub?: Subscription;

  private isSelecting = false;


  pageIndex = 0;
  @Input() pageSize = 10;

  @Output() rowClick = new EventEmitter<any>();

  filteredData: any[] = [];
  pagedData: any[] = [];
  selectedIds = new Set<string>();

  rowsPerPage = 10;
  rowsPerPageOptions: number[] = [5, 10, 20, 50, 100];

  constructor(
    private cdr: ChangeDetectorRef
  ) {
    this.moduleControl.setValue(this.allOption, { emitEvent: false });
    this.filteredModuleTypes = [this.allOption];
  }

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
      // Re-initialize AFTER filtering, so filteredData is ready
      // this.initializeSelection();
      this.reconcileSelectionFromIds()
    }

    if (changes['selectedData']) {
      this.initializeSelection();
    }
  }

  setPageSize() {
    const height = window.innerHeight;

    let newPageSize = 10;

    if (height > 1200) {
      newPageSize = 30;
    } else if (height > 900) {
      newPageSize = 15;
    }

    if (this.pageSize !== newPageSize) {
      this.pageSize = newPageSize;
      this.pageIndex = 0;

      this.pageChangeEvent(); // fetch records again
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
      this.isSelecting = true;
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
    console.log('Option selected:', event.option.value);
    this.isSelecting = true;
    const selected = event.option.value as ModuleTypeOption | null;
    this.moduleControl.setValue(selected, { emitEvent: false });
    this.moduleTypeChanged.emit(selected?.id ?? null);

    setTimeout(() => {
      this.isSelecting = false;
    }, 200);
  }

  onPermissionCategorySelected(event: any) {
    console.log("onPermissionCategorySelected", event.value);
    //reset to first page on filter change
    this.pageIndex = 0;
    this.permissionCategoryChanged.emit(event.value)
  }

  onModuleBlur(): void {

    if (this.isSelecting) {
      return;
    }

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
    this.search.emit(this.searchText);
  }


  pageChangeEvent() {
    const paginationData = {
      pageNumber: this.pageIndex,
      pageSize: this.pageSize
    }
    console.log("paginationData", paginationData);
    this.paginationChange.emit(paginationData)
  }

  get totalPages(): number[] {
    return Array.from(
      { length: Math.ceil(this.totalDataCount / this.pageSize) },
      (_, i) => i
    );
  }

  get pageStart(): number {
    return this.data.length ? this.pageIndex * this.pageSize + 1 : 0;
  }

  get pageEnd(): number {
    return (this.pageIndex + 1) * this.pageSize
  }



  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.pageChangeEvent()
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages.length - 1) {
      this.pageIndex++;
      this.pageChangeEvent()
    }
  }

  setRowsPerPage(n: number) {
    this.rowsPerPage = n;
    this.pageSize = n;
    this.pageIndex = 0;
    this.pageChangeEvent();
  }

  // toggleRowActions(row: any, event: MouseEvent): void {
  //   const button = event.currentTarget as HTMLElement;
  //   const rect = button.getBoundingClientRect();
  //   const spaceBelow = window.innerHeight - rect.bottom;
  //   const dropdownHeight = 160;
  //   this.pagedData.forEach(r => {
  //     if (r !== row) {
  //       r.showMoreActions = false;
  //       r.dropdownPosition = null;
  //     }
  //   });

  //   const shouldOpenUpward = spaceBelow < dropdownHeight;
  //   row.dropdownPosition = shouldOpenUpward ? 'top' : 'bottom';
  //   row.showMoreActions = !row.showMoreActions;
  // }

  toggleRowActions(row: any, event: MouseEvent): void {
    const button = event.currentTarget as HTMLElement;
    const dropdownHeight = 160; // match your max-h
    const viewportWidth = window.innerWidth;

    // Close other dropdowns
    this.pagedData.forEach(r => {
      if (r !== row) {
        r.showMoreActions = false;
        r.dropdownPosition = null;
      }
    });

    // If already open, close it
    if (row.showMoreActions) {
      row.showMoreActions = false;
      row.dropdownPosition = null;
      return;
    }

    // Decide dropdown position
    if (viewportWidth < 850) {
      // small screens → always bottom
      row.dropdownPosition = 'top';
    } else {
      // full screen → flip if not enough space
      const rect = button.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;

      row.dropdownPosition = spaceBelow < dropdownHeight && spaceAbove > dropdownHeight
        ? 'top'
        : 'bottom';
    }

    row.showMoreActions = true;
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

  getStatusBadgeClass(status: any): { text: string; class: string } {
    const value = String(status)?.toLowerCase();
    if (status === true || status === 1 || value === 'active') {
      return {
        text: 'Active',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      };
    }
    if (status === false || status === 0 || value === 'inactive') {
      return {
        text: 'Inactive',
        class: 'text-white bg-[#2A5CAA]'
      };
    }
    if (value === 'locked') {
      return {
        text: 'locked',
        class: 'text-white bg-[#2A5CAA]'
      };
    }
    if (value === 'approved') {
      return {
        text: 'Approved',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      };
    }
    if (value === 'pending') {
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
    return {
      text: String(status),
      class: 'text-gray-600 bg-gray-200'
    };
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
      reset_iso: 'Update Role',
      vpn_key: 'Reset Password',
      logout: 'Kill Session'
    };

    return map[icon] || '';
  }

  clearSearch() {
    this.searchText = '';
    this.search.emit('');
  }

  getRowNumber(index: number): number {
    return index + 1 + this.pageIndex * this.pageSize;
  }

  getVisibleActions(row: any): any[] {
    return this.actions.filter(action =>
      !action.show || action.show(row)
    );
  }

  exportToExcel(): void {
    const exportData = this.data.map(row => {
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
    if (!this.data.length) return;

    const doc = new jsPDF();

    const head = [this.columns.map(col => col.label)];

    const body = this.data.map(row =>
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

  selection = new SelectionModel<any>(true, []); // true = multiple selection

  //Selection
  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.data.length;
    return numSelected === numRows;
  }

// ...existing code...
  masterToggle(event: Event): void {
    event.stopPropagation();

    const numRows = Array.isArray(this.data) ? this.data.length : 0;
    if (numRows === 0) return;

    if (this.isAllSelected()) {
      console.log("Deselect Everything")
      // Deselect everything
      this.selection.clear();
      this.selectedIds.clear();
      // emit current selection as an array (empty)
      this.selectionChange.emit([]);
    } else {
      console.log("Select Everything")
      // Select all rows currently present in `data`
      this.selection.clear();
      this.data.forEach(row => {
        if (row && row.id != null) {
          this.selection.select(row);
          this.selectedIds.add(String(row.id));
        }
      });
      console.log("Selection", this.selection.selected);
      console.log("Selected Ids", this.selectedIds);
      // per requirement: when master selects all emit boolean true
      this.selectionChange.emit(this.selectedIds);
    }

    this.cdr.detectChanges();
  }
// ...existing code...

  isIndeterminate(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.data.length;
    return numSelected > 0 && numSelected < numRows;
  }

  initializeSelection(): void {

    if (!Array.isArray(this.selectedData)) return;

    // Reset everything
    this.selectedIds.clear();
    this.selection.clear();

    // Store ids only
    this.selectedData.forEach(rowId => {
      if (rowId) {
        this.selectedIds.add(rowId);
      }
    });
    console.log("Selected ids,", this.selectedIds);
    // Re-map to current page objects
    this.reconcileSelectionFromIds();
  }

  reconcileSelectionFromIds(): void {

    if (!Array.isArray(this.data)) return;

    this.selection.clear();

    this.data.forEach(row => {
      const rowId = String(row?.id);
      if (this.selectedIds.has(rowId)) {
        this.toggleRow(row)
      }
    });
    console.log("Selected", this.selection.selected);
    console.log("Selected id, ", this.selectedIds);
    this.cdr.detectChanges();
  }

  toggleRow(row: any, event?: Event): void {

    if (event) {
      event.stopPropagation();
    }

    this.selection.toggle(row);

    const rowId = String(row?.id);

    if (!rowId) return;
    console.log("Selected ids before toggling", this.selectedIds);
    if (this.selection.isSelected(row)) {
      this.selectedIds.add(rowId);
    } else {
      this.selectedIds.delete(rowId); 
    }
    console.log("Selected ids TT", this.selectedIds);
    console.log("Selected", this.selection.selected);

    this.selectionChange.emit(this.selectedIds);
  }

}
