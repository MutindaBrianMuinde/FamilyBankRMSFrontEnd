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
 /* PAGE HEADER */
  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';

  searchText: string = '';
  @Output() search = new EventEmitter<string>();

  /* TABLE CONFIG */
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

  // @Input("data") data: BehaviorSubject<any>;
  @Input() date: string;
  @Input("IMT") titled: String;
  @Input() title: string;
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();
  @ViewChild(MatSort, { static: true }) sort: MatSort;
  @ViewChild("paginator", { static: true }) paginator: MatPaginator;
  @Output("search") searchEm: EventEmitter<any[]> = new EventEmitter<any[]>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();
  dataSource: MatTableDataSource<any>;

  @Input("columns") columns = [
    "select",
    "rrn",
    "tranDate",
    "reconStatus",
    "tranAmount",
    "tranParticular",
    // "cbsReference",
    "tranRmks",
    "tranId",
    // "aging",
    "action"
  ];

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

  clearSearch() {
    this.searchText = '';
    this.search.emit('');
  }
}
