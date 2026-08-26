import { Component, EventEmitter, Input, Output, OnChanges, OnDestroy, SimpleChanges, ViewChild } from '@angular/core';
import { debounceTime, distinctUntilChanged, Subject, Subscription, takeUntil } from 'rxjs';
import { SelectionModel } from '@angular/cdk/collections';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ServiceService } from 'src/app/users/services/service.service';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { FormControl } from '@angular/forms';
import { MatAutocomplete } from '@angular/material/autocomplete';
import { HttpParams } from '@angular/common/http';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ModuleTypeOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';

interface VerifyResponse {
  data: {
    statusCode: number;
    message: string;
  };
}

@Component({
  selector: 'app-httum-records-table',
  standalone: false,
  templateUrl: './httum-records-table.component.html',
  styleUrl: './httum-records-table.component.sass',
})
export class HttumRecordsTableComponent implements OnChanges, OnDestroy {
  protected readonly PermissionsReference = PermissionsReference
  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = [];

  @Input() pageTitle = '';
  @Input() label: string;
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';
  @Input() addButtonLabel = 'Add';
  @Input() buttonPermission: string = '';
  @Input() showAddButton = true;
  @Input() isLoading = false;
  @Input() noRecordsMessage = 'No records available at the moment.';
  @Output() add = new EventEmitter<void>();

  searchText: string = '';
  @Output() search = new EventEmitter<string>();
  @Output("search") searchEm: EventEmitter<any[]> = new EventEmitter<any[]>();
  @Output() rowClick = new EventEmitter<any>();
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();
  @Output() pageChange = new EventEmitter<{ pageIndex: number; pageSize: number }>();

  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];

  @Input() showExcel: boolean = true;
  @Input() showPdf: boolean = true;

  @Input() showSearch = true;
  @Input() searchPlaceholder = 'Search';
  @Input() ModuleTypefilter = '';
  module = '';
  component = 'recon-status';

  @Output() moduleTypeChanged = new EventEmitter<number | null>();
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;

  moduleControl = new FormControl<ModuleTypeOption | string | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private allOption: ModuleTypeOption = { id: null, name: 'All records' };

  private destroy$ = new Subject<void>();
  private valueChangesSub?: Subscription;

  pageIndex = 0;
  pageSize = 10;
  searchValue: string;
  telcom: any;

  filteredData: any[] = [];
  pagedData: any[] = [];

  loading: boolean = false;
  selection = new SelectionModel<any>(true, []);
  private search$ = new Subject<string>();

  rowsPerPage = 10;
  rowsPerPageOptions = [5, 10, 20, 50, 100];

  constructor(
    public dialog: MatDialog,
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
    this.search$.pipe(
      debounceTime(400), 
      distinctUntilChanged())
      .subscribe(value => { 
        this.searchEm.emit([ this.pageIndex, this.pageSize, value ]); 
    });
    this.updatePagedData();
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

    if (changes['data'] && this.data) {
      this.filteredData = [...this.data];
      this.pageIndex = 0;
      this.updatePagedData();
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

    this.updatePagedData();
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

  get showSelectColumn(): boolean {
    return this.pageTitle === 'Pending Upload File';
  }

  postHTTUM(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Post Upload File Records',
        message: `Are you sure you want to post upload file records?`,
        confirmText: 'Post',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        const params = new HttpParams()
          .set("telcom", this.telcom)
        this.httumService.postHttum(params).subscribe({
          next: (res) => {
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
    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.rrn);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Approve Upload File Record',
        message: `Are you sure you want to approve the upload file record?`,
        confirmText: 'Approve',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.verifyHTTUM(exceptionId).subscribe({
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
    this.updatePagedData();
  }

  updatePagedData(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedData = this.filteredData.slice(start, start + this.pageSize);
  }

  get totalPages(): number[] {
    return Array.from(
      { length: Math.ceil(this.filteredData.length / this.pageSize) },
      (_, i) => i
    );
  }

  get pageStart(): number {
    return this.filteredData.length ? this.pageIndex * this.pageSize + 1 : 0;
  }

  get pageEnd(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.filteredData.length);
  }

  goToPage(index: number): void {
    this.pageIndex = index;
    this.updatePagedData();
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePagedData();
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages.length - 1) {
      this.pageIndex++;
      this.updatePagedData();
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
    if (status === true || status === 1 || value === 'verified') {
      return {
        text: 'Verified',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      };
    }
    if (status === true || status === 1 || value === 'posted') {
      return {
        text: 'Posted',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      };
    }
    if (status === false || status === 0 || value === 'pending') {
      return {
        text: 'Pending',
        class: 'text-white bg-[#2A5CAA]'
      };
    }
    if (value === 'failed') {
      return {
        text: 'Failed',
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
  }

  toggleRow(row: any, event: Event): void {
    event.stopPropagation();
    this.selection.toggle(row);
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
}