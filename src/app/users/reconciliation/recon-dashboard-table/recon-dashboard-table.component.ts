import { SelectionModel } from '@angular/cdk/collections';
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
import { ServiceService } from '../../services/service.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { FormControl } from '@angular/forms';
import { MatAutocomplete } from '@angular/material/autocomplete';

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
  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = [];
  @Input() pageTitle = "";
  @Input() pageSubtitle = "";
  @Input() TableSubtitle = "";

  searchText: string = "";
  @Output() search = new EventEmitter<string>();
  @Input() columnPreferenceData: any;
  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() form: any;
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];
  @Input() activeTab: string;

  @Input() isLoading = false;
  @Input() noRecordsMessage = 'No records available at the moment.';

  module = '';
  component = 'recon-status';

  @Output() moduleTypeChanged = new EventEmitter<string | null>();
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;

  moduleControl = new FormControl<ModuleTypeOption | string | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private allOption: ModuleTypeOption = { id: null, name: 'All records' };

  private destroy$ = new Subject<void>();
  private valueChangesSub?: Subscription;

  @Input() showSearch = true;
  @Input() searchPlaceholder = "Search";

  searchTerm = "";
  searchValue: string;
  selectedRows = new Set<any>();
  pagedData: any[] = [];

  @Input() pageIndex = 0;
  @Input() pageSize = 10;
  @Input() totalElements = 0;

  @Output() pageChange = new EventEmitter<{ pageIndex: number; pageSize: number }>();
  @Output() rowClick = new EventEmitter<any>();
  @Output() columnsChanged = new EventEmitter<any>();
  @Output("search") searchEm: EventEmitter<any[]> = new EventEmitter<any[]>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();

  filteredData: any[] = [];
  selection = new SelectionModel<any>(true, []); // true = multiple selection
  private search$ = new Subject<string>();

  constructor(
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
    private snackbar: SnackbarService,
    private httumService: ServiceService
  ) { }

  ngOnInit(): void {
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
        if (!value || typeof value === 'string') return;

        const selected = value as ModuleTypeOption;
        this.moduleTypeChanged.emit(selected.name ?? null);
      });
    this.search$.pipe(
      debounceTime(400), 
      distinctUntilChanged())
      .subscribe(value => { 
        this.searchEm.emit([ this.pageIndex, this.pageSize, value ]); 
    });
    this.updatePagedData();
  }

  ngOnChanges(changes: SimpleChanges): void {
    console.log('tab', this.activeTab);
    console.log('form', this.form);
    if (changes['columns'] && this.showSelectColumn) {
      const hasSelect = this.columns.some(c => c.field === 'select');
      if (!hasSelect) {
        this.columns = [
          { field: 'select', label: '', type: 'checkbox' }, // Changed from 'select' to 'checkbox'
          ...this.columns
        ];
      }
    }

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
      this.filteredData = [...this.data]; // <-- assign input data to filteredData
      this.pageIndex = 0; // reset to first page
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
      this.moduleTypeChanged.emit(first.name  ?? null);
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



  // Add this new method
  updatePagedData(): void {
    const startIndex = this.pageIndex * this.pageSize;
    const endIndex = startIndex + this.pageSize;
    this.pagedData = this.filteredData.slice(startIndex, endIndex);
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

  get showSelectColumn(): boolean {
    return ['Validate HTTUM', 'Verify HTTUM'].includes(this.TableSubtitle);
  }

  validateHTTUM() {
    if (!this.form) {
      this.snackbar.alertError('Please fill out the filters before validating HTTUM records');
      return;
    }

    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.id);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Validate HTTUM Transaction Record(s)',
        message: `Are you sure you want to validate the HTTUM record(s)?`,
        confirmText: 'Validate',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.markHTTUMExceptions(exceptionId).subscribe({
          next: (res: VerifyResponse) => {
            this.snackbar.alertSuccess(res.data.message);
            this.selection.clear();          // ✅ clear selected rows
            this.triggerAnalytics.emit();    // ✅ parent refetches data
            this.pageIndex = 0;              // optional: reset pagination
            this.updatePagedData();  
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||   // backend sends { error: "..." }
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
      this.snackbar.alertError('Please fill out the filters before verifying HTTUM records');
      return;
    }

    let exceptionId = this.selection.selected.map((selected) => {
      return (selected.id);
    })
    console.log('id', exceptionId)

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Verify HTTUM Transaction Record(s)',
        message: `Are you sure you want to verify the HTTUM record(s)?`,
        confirmText: 'Verify',
        cancelText: 'Cancel',
      }
    });
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.httumService.verifyHTTUMExceptions(exceptionId).subscribe({
          next: (res: VerifyResponse) => {
            this.snackbar.alertSuccess(res.data.message);
            this.selection.clear();          // ✅ clear selected rows
            this.triggerAnalytics.emit();    // ✅ parent refetches data
            this.pageIndex = 0;              // optional: reset pagination
            this.updatePagedData();  
          },
          error: (err) => {
            console.error('Delete failed:', err);
            const errorMessage =
              err?.error?.error ||   // backend sends { error: "..." }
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
    this.pageChange.emit({
        pageIndex: index,
        pageSize: this.pageSize
      });
  }

  get canShowActionButton(): boolean {
    return (this.TableSubtitle === 'Validate HTTUM' || this.TableSubtitle === 'Verify HTTUM') 
    && this.selection.hasValue();
  }

  isAllSelected() {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected === numRows;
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

  isIndeterminate(): boolean {
    const numSelected = this.selection.selected.length;
    const numRows = this.filteredData.length;
    return numSelected > 0 && numSelected < numRows;
  }

  toggleRow(row: any, event: Event): void {
    event.stopPropagation();
    this.selection.toggle(row);
    this.cdr.detectChanges();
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

  getStatusBadge(status: string) {
    const statusLower = (status || '').toLowerCase();

    switch (statusLower) {
      case 'exception':
        return { text: 'Exception', color: 'red' };
      case 'match':
        return { text: 'Match', color: 'emerald' };
      case 'pending':
        return { text: 'Pending', color: 'amber' };
      case 'verified':
        return { text: 'Verified', color: 'blue' };
      case 'active':
        return { text: 'Active', color: 'emerald' };
      case 'locked':
        return { text: 'Locked', color: 'rose' };
      default:
        return { text: status || 'Unknown', color: 'blue' };
    }
  }

  getActionLabel(icon: string): string {
    const map: any = {
      visibility: "View",
    };
    return map[icon] || "";
  }

  clearSearch() {
    this.searchText = '';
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
}