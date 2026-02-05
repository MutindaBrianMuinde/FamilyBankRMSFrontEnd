import { SelectionModel } from '@angular/cdk/collections';
import { Component, EventEmitter, Input, Output, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

@Component({
  selector: 'app-httum-config-table',
  standalone: false,
  templateUrl: './httum-config-table.component.html',
  styleUrl: './httum-config-table.component.sass',
})
export class HttumConfigTableComponent implements OnChanges, OnDestroy {
  @Input() showModuleTypeFilter = false;

  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';

  searchText: string = '';
  @Output() searchIn = new EventEmitter<string>();
  @Output() rowClick = new EventEmitter<any>();
  @Output("search") searchEm: EventEmitter<any[]> = new EventEmitter<any[]>();
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();

  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];

  @Input() showSearch = true;
  @Input() searchPlaceholder = '';
  searchTerm = '';

  private destroy$ = new Subject<void>();
  selection = new SelectionModel<any>(true, []); // true = multiple selection

  pageIndex = 0;
  pageSize = 10;

  filteredData: any[] = [];
  pagedData: any[] = [];
  searchValue: string;
  private search$ = new Subject<string>();

  constructor() { }

  ngOnInit(): void {
    this.search$.pipe(debounceTime(400), distinctUntilChanged()).subscribe(value => {
      this.searchEm.emit([
        this.pageIndex,
        this.pageSize,
        value
      ]);
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      this.filteredData = [...this.data];
      this.updatePagedData();
    }
  }

  onSearchChange(value: string) {
    this.searchValue = value;
    this.search$.next(value);
  }

  get showSelectColumn(): boolean {
    return this.pageTitle === 'Pending HTTUM';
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
      case 'approved':
        return { text: 'Approved', color: 'green' };
      case 'pending':
        return { text: 'Pending', color: 'blue' };
      case 'pending_delete':
        return { text: 'Pending Deletion', color: 'red' };
      default:
        return { text: status || 'Unknown', color: 'gray' };
    }
  }

  getActionLabel(icon: string): string {
    const map: Record<string, string> = {
      visibility: 'View',
      edit: 'Edit',
    };
    return map[icon] || '';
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
}
