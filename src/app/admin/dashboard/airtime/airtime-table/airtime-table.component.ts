import { SelectionModel } from '@angular/cdk/collections';
import { Component, EventEmitter, Input, OnInit, Output, ViewChild, SimpleChanges } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator, PageEvent } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { BehaviorSubject } from 'rxjs';

@Component({
  selector: 'app-airtime-table',
  standalone: false,
  templateUrl: './airtime-table.component.html',
  styleUrl: './airtime-table.component.sass'
})
export class AirtimeTableComponent {
  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';
  @Input() addButtonLabel = 'Add';
  @Input() showAddButton = true;
  @Output() add = new EventEmitter<void>();

  searchText: string = '';
  @Output() search = new EventEmitter<string>();

  /* TABLE CONFIG */
  @Input() columns: any[] = [];
  @Input() data: any[] = [];
  @Input() actions: any[] = [];

   @Input() showSearch = true;

  /* SEARCH */
  @Input() searchPlaceholder = 'Search';
  searchTerm = '';

  /* PAGINATION */
  pageIndex = 0;
  pageSize = 10;

  /* OUTPUT */
  @Output() rowClick = new EventEmitter<any>();

  filteredData: any[] = [];
  pagedData: any[] = [];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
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
      edit: 'Edit',
      delete: 'Delete',
      lock: 'Lock',
      lock_open: 'Unlock',
      block: 'Block',
      check_circle: 'Activate'
    };
    return map[icon] || '';
  }

   clearSearch() {
    this.searchText = '';
    this.search.emit('');
  }
}
