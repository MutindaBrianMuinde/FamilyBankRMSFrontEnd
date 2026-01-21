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
} from '@angular/core';
import { FormControl } from '@angular/forms';
import { MatAutocomplete } from '@angular/material/autocomplete';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged, takeUntil } from 'rxjs/operators';

export interface ModuleTypeOption {
  id: number | null; // null = All
  name: string;
}

@Component({
  selector: 'app-dynamic-tables',
  standalone: false,
  templateUrl: './dynamic-tables.component.html',
  styleUrl: './dynamic-tables.component.scss',
})
export class DynamicTablesComponent implements OnChanges, OnInit, OnDestroy {

  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = []; // pass from parent

  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';
  @Input() addButtonLabel = 'Add';
  @Input() showAddButton = true;
  @Output() add = new EventEmitter<void>();

  searchText: string = '';
  @Output() search = new EventEmitter<string>();

  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];

  @Input() showSearch = true;
  @Input() searchPlaceholder = 'Search';
  searchTerm = '';
  @Input() ModuleTypefilter = '';
  module = '';
  component = 'recon-status';

  // ── Module filter ───────────────────────────────────────────────
  @Output() moduleTypeChanged = new EventEmitter<number | null>();
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;

  moduleControl = new FormControl<ModuleTypeOption | string | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private allOption: ModuleTypeOption = { id: null, name: 'All records' };

  private destroy$ = new Subject<void>();
  private valueChangesSub?: Subscription;

  // ── Pagination ──────────────────────────────────────────────────
  pageIndex = 0;
  pageSize = 10;

  @Output() rowClick = new EventEmitter<any>();

  filteredData: any[] = [];
  pagedData: any[] = [];

  constructor() {
    this.moduleControl.setValue(this.allOption, { emitEvent: false });
    this.filteredModuleTypes = [this.allOption];
  }

  ngOnInit(): void {
    // Debounced handling of module filter changes
    this.valueChangesSub = this.moduleControl.valueChanges
      .pipe(
        debounceTime(350),                // wait 350ms after last keystroke
        distinctUntilChanged((prev, curr) => {
          const prevId = prev && typeof prev === 'object' ? prev.id : prev;
          const currId = curr && typeof curr === 'object' ? curr.id : curr;
          return prevId === currId;
        }),
        takeUntil(this.destroy$)
      )
      .subscribe(value => {
        // Skip if still typing (string) — wait for selection or blur
        if (typeof value === 'string') {
          return;
        }

        // null / undefined / allOption → emit null
        if (!value || (value && typeof value === 'object' && value.id === null)) {
          this.moduleTypeChanged.emit(null);
          return;
        }

        // Valid selected option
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
      this.applyFilter();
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

    // Optional: start fresh typing if printable char & current is object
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

    // Immediate emit on selection (better UX)
    this.moduleTypeChanged.emit(selected?.id ?? null);
  }

  onModuleBlur(): void {
    const value = this.moduleControl.value;

    if (typeof value === 'string' && value.trim()) {
      // Try to match typed string exactly (case-insensitive)
      const matched = this.moduleTypes.find(
        m => m.name.toLowerCase() === value.trim().toLowerCase()
      );

      if (matched) {
        this.moduleControl.setValue(matched, { emitEvent: false });
        this.moduleTypeChanged.emit(matched.id);
      } else {
        // No exact match → reset to All
        this.moduleControl.setValue(this.allOption, { emitEvent: false });
        this.moduleTypeChanged.emit(null);
      }
    }
    // If already object → keep it (no action needed)
  }

  isSelectedModule(): boolean {
    const value = this.moduleControl.value;
    return !!value && typeof value === 'object' && (value as ModuleTypeOption).id !== null;
  }

  clearModuleFilter(): void {
    this.moduleControl.setValue(this.allOption, { emitEvent: false });
    this.moduleTypeChanged.emit(null);
  }

  // ── Rest of your methods (unchanged) ─────────────────────────────

  onAdd(): void {
    this.add.emit();
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.applyFilter();
  }

  applyFilter(): void {
    if (!this.searchTerm) {
      this.filteredData = [...this.data];
    } else {
      const term = this.searchTerm.toLowerCase();
      this.filteredData = this.data.filter(row =>
        Object.values(row).some(value =>
          String(value).toLowerCase().includes(term)
        )
      );
    }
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

  getStatusBadge(status: any) {
    if (status === true || status === 1) return { text: 'Active', color: 'emerald' };
    if (status === false || status === 0) return { text: 'Inactive', color: 'rose' };

    switch (String(status)?.toLowerCase()) {
      case "active":
        return { text: "Active", color: "emerald" };

      case "APPROVED":
        return { text: "Approved", color: "emerald" };

      case "COMPLETED":
        return { text: "Completed", color: "emerald" };

      case "PENDING":
        return { text: "Pending", color: "gray" };

      case "IN_PROGRESS":
        return { text: "Rejected", color: "rose" };

      case "PENDING_APPROVAL-":
        return { text: "Pending Approval", color: "gray" };

      case "REJECTED":
        return { text: "Rejected", color: "rose" };

      case "CANCELED":
        return { text: "Cancelled", color: "rose" };

      case "FAILED":
        return { text: "Failed", color: "rose" };

      case "inactive":
        return { text: "Inactive", color: "rose" };

      case "locked":
        return { text: "Locked", color: "rose" };

      case "deleted":
        return { text: "Deleted", color: "slate" };

      default:
        return { text: String(status), color: "gray" };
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
}