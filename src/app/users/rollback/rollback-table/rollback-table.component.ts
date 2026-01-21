import {
  Component,
  EventEmitter,
  Input,
  Output,
  SimpleChanges,
} from "@angular/core";

@Component({
  selector: 'app-rollback-table',
  standalone: false,
  templateUrl: './rollback-table.component.html',
  styleUrl: './rollback-table.component.sass',
})
export class RollbackTableComponent {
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

  pageIndex = 0;
  pageSize = 10;

  @Output() rowClick = new EventEmitter<any>();

  filteredData: any[] = [];
  pagedData: any[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["data"]) {
      this.applyFilter();
    }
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
      case 'pending_approval':
        return { text: 'Pending Approval', color: 'blue' };
      case 'approved':
        return { text: 'Approved', color: 'green' };
      case 'pending':
        return { text: 'Pending', color: 'amber' };
      case 'completed':
        return { text: 'Completed', color: 'green' };
      case 'in_progress':
        return { text: 'In Progress', color: 'emerald' };
      case 'rejected':
        return { text: 'Rejected', color: 'red' };
      case 'failed':
        return { text: 'Failed', color: 'rose' };
      case 'canceled':
        return { text: 'Cancelled', color: 'rose' };
      default:
        return { text: status || 'Unknown', color: 'blue' };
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
