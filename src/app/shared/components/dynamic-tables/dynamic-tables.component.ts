import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  SimpleChanges,
  ViewChild,
} from "@angular/core";
import { PageEvent } from "@angular/material/paginator";
import { FormControl } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { MatAutocomplete } from "@angular/material/autocomplete";

export interface ModuleTypeOption {
  id: number | null;     // null = All
  name: string;
}

@Component({
  selector: "app-dynamic-tables",
  standalone: false,
  templateUrl: "./dynamic-tables.component.html",
  styleUrl: "./dynamic-tables.component.scss",
})



// @Component({...})
export class DynamicTablesComponent implements OnChanges {

  @Input() showModuleTypeFilter = false;
  @Input() moduleTypes: ModuleTypeOption[] = [];   // pass from parent

  @Input() pageTitle = "";
  @Input() pageSubtitle = "";
  @Input() TableSubtitle = "";
  @Input() addButtonLabel = "Add";
  @Input() showAddButton = true;
  @Output() add = new EventEmitter<void>();

  searchText: string = "";
  @Output() search = new EventEmitter<string>();

  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() buttons: string[] = [];

  @Input() showSearch = true;

  @Input() searchPlaceholder = "Search";
  searchTerm = "";
  @Input() ModuleTypefilter = "";
  module = "";
  component = "recon-status";

  // ── New output ───────────────────────────────────
  @Output() moduleTypeChanged = new EventEmitter<number | null>();
  @ViewChild('moduleAuto') moduleAutocomplete!: MatAutocomplete;


  // ── Form control for autocomplete ────────────────
  moduleControl = new FormControl<ModuleTypeOption | null>(null);
  filteredModuleTypes: ModuleTypeOption[] = [];

  private allOption: ModuleTypeOption = { id: null, name: 'All records' };

  pageIndex = 0;
  pageSize = 10;

  @Output() rowClick = new EventEmitter<any>();

  filteredData: any[] = [];
  pagedData: any[] = [];



  constructor() {
    // Reset to "All" on init
    this.moduleControl.setValue(this.allOption, { emitEvent: false });
    this.filteredModuleTypes = [this.allOption];
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['moduleTypes'] && this.moduleTypes?.length) {
      // Add "All records" at the top if not already present
      this.filteredModuleTypes = [
        this.allOption,
        ...this.moduleTypes
      ];
      // Keep current selection if valid, otherwise reset to All
      const current = this.moduleControl.value;
     if (!current || (current.id !== null && !this.moduleTypes.some(m => m.id === current.id))) {
        this.moduleControl.setValue(this.allOption, { emitEvent: false });
      }
    }

    // Also call super logic
    if (changes['data']) {
      this.applyFilter();
    }
  }



  displayModuleType(option: ModuleTypeOption | null): string {
    return option?.name || '';
  }

onModuleInput(event: Event): void {
  const input = event.target as HTMLInputElement;
  const inputValue = input.value.trim().toLowerCase();
  
  // If user is typing, filter the options
  if (inputValue) {
    this.filteredModuleTypes = [
      this.allOption,
      ...this.moduleTypes.filter(m => m.name.toLowerCase().includes(inputValue))
    ];
  } else {
    // Show all options if input is empty
    this.filteredModuleTypes = [this.allOption, ...this.moduleTypes];
  }
}



onModuleKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' && this.filteredModuleTypes.length > 0) {
    const firstOption = this.filteredModuleTypes[0];
    this.moduleControl.setValue(firstOption, { emitEvent: false });
    this.moduleTypeChanged.emit(firstOption.id ?? null);
  }
}

  onModuleSelected(event: any): void {
    const selected = event.option.value as ModuleTypeOption | null;
    this.moduleControl.setValue(selected, { emitEvent: false });

    // Emit to parent the numeric ID (or null)
    this.moduleTypeChanged.emit(selected?.id ?? null);
  }

  clearModuleFilter(): void {
    this.moduleControl.setValue(this.allOption);
    this.moduleTypeChanged.emit(null);
  }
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
      this.filteredData = this.data.filter((row) =>
        Object.values(row).some((value) =>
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
    return Math.min(
      (this.pageIndex + 1) * this.pageSize,
      this.filteredData.length
    );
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
    // Handle boolean values first
    if (status === true || status === 1) {
      return { text: "Active", color: "emerald" };
    }

    if (status === false || status === 0) {
      return { text: "Inactive", color: "rose" };
    }

    // Handle string statuses
    switch (String(status)?.toLowerCase()) {
      case "active":
        return { text: "Active", color: "emerald" };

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
    const map: any = {
      visibility: "View",
      edit: "Edit",
      delete: "Delete",
      lock: "Lock",
      lock_open: "Unlock",
      block: "Block",
      check_circle: "Activate",
    };
    return map[icon] || "";
  }

  clearSearch() {
    this.searchText = "";
    this.search.emit("");
  }

  getRowNumber(index: number): number {
    return index + 1 + this.pageIndex * this.pageSize;
  }
}
