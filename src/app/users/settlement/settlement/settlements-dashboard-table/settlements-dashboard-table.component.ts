import { SelectionModel } from '@angular/cdk/collections';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  ChangeDetectorRef,
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { debounceTime, distinctUntilChanged, Subject, Subscription, takeUntil } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface BackendPagination<T> {
  totalElements: number;
  totalPages: number;
  size: number;
  content: T[];
  number: number; // current page index (0-based)
}

export interface ModuleTypeOption {
  id: number | null;
  name: string;
}

@Component({
  selector: 'app-settlements-dashboard-table',
  standalone: false,
  templateUrl: './settlements-dashboard-table.component.html',
  styleUrl: './settlements-dashboard-table.component.sass',
})
export class SettlementsDashboardTableComponent implements OnInit, OnChanges, OnDestroy {

  // ─── Table Settings ──────────────────────────────────────────────────────────
  @Input() columns: { field: string; label: string; type?: string }[] = [];
  @Input() actions: { label?: string; icon: string; onClick: (row: any) => void; show?: (row: any) => boolean }[] = [];
  @Input() pageTitle = '';
  @Input() TableSubtitle = '';
  @Input() showSearch = true;
  @Input() searchPlaceholder = 'Search...';
  @Input() showExcel = true;
  @Input() showPdf = true;

  // ─── Source Filter ───────────────────────────────────────────────────────────
  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = [];

  @Input() showKraTypeFilter = false;
  @Input() kraTypes: string[] = [];
  @Input() selectedKraType: string | null = null;
  
  @Output() moduleTypeChanged = new EventEmitter<string | null>();
  @Output() kraTypeChange = new EventEmitter<string>();
  moduleControl = new FormControl<ModuleTypeOption | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];
  private readonly allOption: ModuleTypeOption = { id: null, name: 'All records' };

  // ─── Pagination & Data ───────────────────────────────────────────────────────
  pagedData: any[] = [];       // what's rendered — set directly from content
  filteredData: any[] = [];    // full page from server (for export)
  selection = new SelectionModel<any>(true, []);
  pageIndex = 0;
  pageSize = 10;
  rowsPerPageOptions = [10, 50, 100, 500, 1000, 10000];
  totalElements = 0;

  // ─── Search ──────────────────────────────────────────────────────────────────
  searchValue = '';
  private search$ = new Subject<string>();
  @Output() search = new EventEmitter<any[]>();

  // ─── Events ──────────────────────────────────────────────────────────────────
  @Output() pageChange = new EventEmitter<{ pageIndex: number; pageSize: number }>();

  // ─── State ───────────────────────────────────────────────────────────────────
  @Input() isLoading = false;
  readonly noRecordsMessage = 'No records found.';

  private destroy$ = new Subject<void>();
  private moduleFilterSub?: Subscription;

  constructor(
    private dialog: MatDialog,
    private cdr: ChangeDetectorRef,
  ) {}

  // ─── Lifecycle ───────────────────────────────────────────────────────────────

  ngOnInit(): void {
    // Source filter autocomplete
    this.moduleFilterSub = this.moduleControl.valueChanges
      .pipe(
        debounceTime(350),
        distinctUntilChanged((prev, curr) => {
          const prevId = prev && typeof prev === 'object' ? (prev as ModuleTypeOption).id : null;
          const currId = curr && typeof curr === 'object' ? (curr as ModuleTypeOption).id : null;
          return prevId === currId;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(value => {
        if (!value || typeof value !== 'object') return;
        const opt = value as ModuleTypeOption;
        this.moduleTypeChanged.emit(opt.id === null ? null : opt.name);
      });

    // Search debounce → emit to parent for server-side search
    this.search$.pipe(debounceTime(400), distinctUntilChanged(), takeUntil(this.destroy$))
      .subscribe(value => this.search.emit([this.pageIndex, this.pageSize, value]));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['moduleTypes'] && this.moduleTypes?.length) {
      this.filteredModuleTypes = [this.allOption, ...this.moduleTypes];
      const current = this.moduleControl.value;
      if (!current || (current.id !== null && !this.moduleTypes.some(m => m.id === current.id))) {
        this.moduleControl.setValue(this.allOption, { emitEvent: false });
      }
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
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

  // ─── Backend Pagination Input ────────────────────────────────────────────────

  @Input() set backendData(res: BackendPagination<any> | null) {
    if (!res) {
      // Reset when null (e.g. after resetTable())
      this.pagedData = [];
      this.filteredData = [];
      this.totalElements = 0;
      this.isLoading = false;
      return;
    }

    this.totalElements = res.totalElements ?? 0;
    this.pageSize     = res.size          ?? 10;
    this.pageIndex    = res.number        ?? 0;

    // Keep selector in sync with the backend page size
    if (!this.rowsPerPageOptions.includes(this.pageSize)) {
      this.rowsPerPageOptions = [this.pageSize, ...this.rowsPerPageOptions].sort((a, b) => a - b);
    }

    // Server already paged — use content directly, no client-side slicing
    this.filteredData = res.content ?? [];
    this.pagedData    = [...this.filteredData];

    this.selection.clear();
    this.isLoading = false;
    this.cdr.detectChanges();
  }

  // ─── Search ──────────────────────────────────────────────────────────────────

  onSearchChange(value: string): void {
    this.searchValue = value;
    this.search$.next(value);
  }

  clearSearch(): void {
    this.searchValue = '';
    this.search$.next('');
  }
onKraTypeChanged(value: string): void {
  this.selectedKraType = value;
  this.kraTypeChange.emit(value);
}
  // ─── Pagination ──────────────────────────────────────────────────────────────

  get totalPages(): number {
    return Math.ceil(this.totalElements / this.pageSize) || 1;
  }

  get pageStart(): number {
    return this.totalElements === 0 ? 0 : this.pageIndex * this.pageSize + 1;
  }

  get pageEnd(): number {
    return Math.min((this.pageIndex + 1) * this.pageSize, this.totalElements);
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageChange.emit({ pageIndex: this.pageIndex - 1, pageSize: this.pageSize });
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.totalPages - 1) {
      this.pageChange.emit({ pageIndex: this.pageIndex + 1, pageSize: this.pageSize });
    }
  }
  onPageSizeChange(): void {
    this.pageIndex = 0;
    this.pageChange.emit({ pageIndex: this.pageIndex, pageSize: this.pageSize });
  }
  // ─── Selection ───────────────────────────────────────────────────────────────

  isAllSelected(): boolean {
    return this.selection.selected.length === this.pagedData.length && this.pagedData.length > 0;
  }

  isIndeterminate(): boolean {
    return this.selection.selected.length > 0 && !this.isAllSelected();
  }

  masterToggle(event: Event): void {
    event.stopPropagation();
    if (this.isAllSelected()) {
      this.selection.clear();
    } else {
      this.pagedData.forEach(row => this.selection.select(row));
    }
    this.cdr.detectChanges();
  }

  toggleRow(row: any, event: Event): void {
    event.stopPropagation();
    this.selection.toggle(row);
    this.cdr.detectChanges();
  }

  // ─── Source Filter ───────────────────────────────────────────────────────────

  displayModuleType(opt: ModuleTypeOption | null): string {
    return opt?.name ?? '';
  }

  isSelectedModule(): boolean {
    const val = this.moduleControl.value;
    return !!val && typeof val === 'object' && (val as ModuleTypeOption).id !== null;
  }

  clearModuleFilter(): void {
    this.moduleControl.setValue(this.allOption);
  }

  onModuleSelected(event: any): void {
    this.moduleControl.setValue(event.option.value, { emitEvent: true });
  }

  onModuleFocus(): void {
    this.filteredModuleTypes = [this.allOption, ...this.moduleTypes];
  }

  onModuleInput(event: Event): void {
    const term = (event.target as HTMLInputElement).value?.toLowerCase() ?? '';
    this.filteredModuleTypes = [
      this.allOption,
      ...this.moduleTypes.filter(m => m.name.toLowerCase().includes(term))
    ];
  }

  onModuleBlur(): void {
    // Re-display selected value if user blurs without picking
    const current = this.moduleControl.value;
    if (!current || typeof current === 'string') {
      this.moduleControl.setValue(this.allOption, { emitEvent: false });
    }
  }

  onModuleKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.moduleControl.setValue(this.allOption, { emitEvent: false });
    }
  }

  // ─── Cell Rendering ──────────────────────────────────────────────────────────

  formatBackendDate(value: any): Date | null {
    if (!value) return null;
    return new Date(value);
  }

  getStatusBadgeClass(status: string): { class: string; text: string } {
    const map: Record<string, { class: string; text: string }> = {
      Match:   { class: 'bg-green-100 text-green-700',  text: 'Match' },
      Pending: { class: 'bg-yellow-100 text-yellow-700', text: 'Pending' },
      Manual:  { class: 'bg-blue-100 text-blue-700',    text: 'Manual' },
    };
    return map[status] ?? { class: 'bg-gray-100 text-gray-600', text: status ?? '—' };
  }

  getRowNumber(index: number): number {
    return this.pageIndex * this.pageSize + index + 1;
  }

  getActionLabel(icon: string): string {
    const labels: Record<string, string> = {
      visibility: 'View',
      edit:       'Edit',
      delete:     'Delete',
    };
    return labels[icon] ?? icon;
  }

  // ─── Export ──────────────────────────────────────────────────────────────────

  exportToExcel(): void {
    if (!this.filteredData.length) return;
    const exportData = this.filteredData.map(row => {
      const obj: any = {};
      this.columns.forEach(col => { obj[col.label] = row[col.field]; });
      return obj;
    });
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
    XLSX.writeFile(wb, `${this.pageTitle || 'export'}.xlsx`);
  }

  exportToPDF(): void {
    if (!this.filteredData.length) return;
    const doc = new jsPDF();
    const head = [this.columns.map(col => col.label)];
    const body = this.filteredData.map(row => this.columns.map(col => row[col.field]));
    autoTable(doc, { head, body, startY: 20, styles: { fontSize: 8 }, headStyles: { fillColor: [42, 92, 170] } });
    doc.save(`${this.pageTitle || 'export'}.pdf`);
  }
}