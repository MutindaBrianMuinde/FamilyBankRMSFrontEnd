import { SelectionModel } from "@angular/cdk/collections";
import { Component, EventEmitter, Input, Output, SimpleChanges } from "@angular/core";
import { MatTableDataSource } from "@angular/material/table";
import { BehaviorSubject } from "rxjs";

@Component({
  selector: 'app-recon-dashboard-table',
  standalone: false,
  templateUrl: './recon-dashboard-table.component.html',
  styleUrl: './recon-dashboard-table.component.sass'
})
export class ReconDashboardTableComponent {
  /* PAGE HEADER */
  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';

  /* OUTPUT */
  @Output() search = new EventEmitter<string>();
  @Output() update: EventEmitter<number[]> = new EventEmitter<number[]>();

  /* TABLE CONFIG */
  @Input() columns: any[] = [];
  @Input("data") data: BehaviorSubject<any>;
  @Input() actions: any[] = [];
  dataSource: MatTableDataSource<any>;

  searchTerm = '';
  searchText: string = '';

  totalItems: any;
  dialogData: any
  selection = new SelectionModel<any>(true, []);

  /* PAGINATION */
  pageIndex = 0;
  pageSize = 10;

  filteredData: any[] = [];
  pagedData: any[] = [];
  selectedRows = new Set<any>();

  ngOnInit(): void {
    this.data.subscribe({
      next: (data) => {
        const tableData = data?.data || data?.payload || [];
        this.dataSource = new MatTableDataSource<any>(tableData);
        this.dialogData = tableData;
        this.totalItems = tableData.length;

        this.selection.clear();
        this.selection = new SelectionModel<any>(true, []);
      },
      error: (err) => console.log(err),
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      this.applyFilter(event);
    }
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.applyFilter(event);
  }

  applyFilter(event: Event) {
    const filterValue = (event.target as HTMLInputElement).value;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
    this. updatePagedData();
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

