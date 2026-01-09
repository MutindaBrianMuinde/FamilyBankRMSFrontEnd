import { Component, EventEmitter, Input, Output, SimpleChanges } from "@angular/core";

@Component({
  selector: 'app-b2c-imt-table',
  standalone: false,
  templateUrl: './b2c-imt-table.component.html',
  styleUrl: './b2c-imt-table.component.sass'
})
export class B2cImtTableComponent {
  /* PAGE HEADER */
  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';

  /* TABLE CONFIG */
  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];
  @Input() cards: any[] = [];
  @Input() tabs: any[] = [];

  /* OUTPUT */
  @Output() search = new EventEmitter<string>();
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();
  
  searchText: string = '';
  searchTerm = '';

  /* PAGINATION */
  pageIndex = 0;
  pageSize = 10;

  filteredData: any[] = [];
  pagedData: any[] = [];
  selectedRows = new Set<any>();

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      this.applyFilter();
    }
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
    this.pagedData = this.filteredData.slice(
      start,
      start + this.pageSize
    );
  }

  get totalPages(): number[] {
    return Array.from(
      { length: Math.ceil(this.filteredData.length / this.pageSize) },
      (_, i) => i
    );
  }

  get pageStart(): number {
    return this.filteredData.length
      ? this.pageIndex * this.pageSize + 1
      : 0;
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

  /* EXISTING HELPERS (UNCHANGED) */
  getStatusBadge(status: string) {
    switch (status?.toLowerCase()) {
      case 'active':
        return { text: 'Active', color: 'emerald' };
      case 'locked':
        return { text: 'Locked', color: 'rose' };
      default:
        return { text: status, color: 'gray' };
    }
  }

  getActionLabel(icon: string): string {
    const map: any = {
      visibility: 'View',

    };
    return map[icon] || '';
  }

   clearSearch() {
    this.searchText = '';
    this.search.emit('');
  }

  toggleRow(row: any, event?: Event): void {
    event?.stopPropagation();

    if (this.selectedRows.has(row)) {
      this.selectedRows.delete(row);
    } else {
      this.selectedRows.add(row);
    }
  }

  isSelected(row: any): boolean {
    return this.selectedRows.has(row);
  }

  toggleAll(event: Event): void {
    event.stopPropagation();
    const checked = (event.target as HTMLInputElement).checked;

    if (checked) {
      this.filteredData.forEach(row => this.selectedRows.add(row));
    } else {
      this.selectedRows.clear();
    }
  }

  isAllSelected(): boolean {
    return (
      this.filteredData.length > 0 &&
      this.selectedRows.size === this.filteredData.length
    );
  }
}
