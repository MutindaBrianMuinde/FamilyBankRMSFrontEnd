import { SelectionModel } from '@angular/cdk/collections';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnInit,
  SimpleChanges,
  OnChanges
} from '@angular/core';

@Component({
  selector: 'app-recon-dashboard-table',
  standalone: false,
  templateUrl: './recon-dashboard-table.component.html',
  styleUrl: './recon-dashboard-table.component.sass'
})
export class ReconDashboardTableComponent implements OnInit, OnChanges {

  /* PAGE HEADER */
  @Input() pageTitle = '';
  @Input() pageSubtitle = '';
  @Input() TableSubtitle = '';

  /* TABLE CONFIG */
  @Input() columns: any[] = [];
  @Input() data: any[] = [];

  @Input() actions: any[] = [];

  /* OUTPUT */
  @Output() search = new EventEmitter<string>();
  @Output() pageChange = new EventEmitter<{pageIndex: number, pageSize: number}>();
  @Output() triggerAnalytics: EventEmitter<void> = new EventEmitter<void>();

  /* SEARCH */
  searchText = '';

  /* DATA */
  originalData: any[] = [];
  filteredData: any[] = [];
  pagedData: any[] = [];

  /* SELECTION */
  selectedRows = new Set<any>();

  /* PAGINATION */
  pageIndex = 0;
  @Input() pageSize = 10;
  @Input() totalElements = 0;

  ngOnInit(): void {
    // Initialize data
    this.originalData = Array.isArray(this.data) ? this.data : [];
    this.filteredData = [...this.originalData];
    this.updatePagedData();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      this.originalData = Array.isArray(this.data) ? this.data : [];
      this.filteredData = [...this.originalData];
      this.pageIndex = 0;
      this.updatePagedData();
      this.selectedRows.clear();
    }
    
    if (changes['totalElements']) {
      // Reset to first page when total elements change
      this.pageIndex = 0;
    }
  }

  /* SEARCH */
  onSearch(): void {
    const value = this.searchText.trim().toLowerCase();

    this.filteredData = !value
      ? [...this.originalData]
      : this.originalData.filter(row =>
          Object.values(row || {})
            .join(' ')
            .toLowerCase()
            .includes(value)
        );

    this.pageIndex = 0;
    this.updatePagedData();
  }

  clearSearch(): void {
    this.searchText = '';
    this.filteredData = [...this.originalData];
    this.pageIndex = 0;
    this.updatePagedData();
    this.search.emit('');
  }

  /* PAGINATION */
  updatePagedData(): void {
    const start = this.pageIndex * this.pageSize;
    this.pagedData = this.filteredData.slice(start, start + this.pageSize);
  }

  getTotalPages(): number {
    return Math.ceil(this.filteredData.length / this.pageSize);
  }

  getPageNumbers(): number[] {
    const total = this.getTotalPages();
    const current = this.pageIndex + 1;
    const pages: number[] = [];
    
    if (total <= 0) return pages;
    
    // Show up to 5 page numbers
    let start = Math.max(1, current - 2);
    let end = Math.min(total, start + 4);
    
    // Adjust start if we're near the end
    if (end - start < 4) {
      start = Math.max(1, end - 4);
    }
    
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }
    
    return pages;
  }

  get pageStart(): number {
    if (this.filteredData.length === 0) return 0;
    return this.pageIndex * this.pageSize + 1;
  }

  get pageEnd(): number {
    if (this.filteredData.length === 0) return 0;
    return Math.min(
      (this.pageIndex + 1) * this.pageSize,
      this.filteredData.length
    );
  }

  goToPage(index: number): void {
    this.pageIndex = index;
    this.updatePagedData();
    this.emitPageChange();
  }

  prevPage(): void {
    if (this.pageIndex > 0) {
      this.pageIndex--;
      this.updatePagedData();
      this.emitPageChange();
    }
  }

  nextPage(): void {
    if (this.pageIndex < this.getTotalPages() - 1) {
      this.pageIndex++;
      this.updatePagedData();
      this.emitPageChange();
    }
  }

  private emitPageChange(): void {
    this.pageChange.emit({ 
      pageIndex: this.pageIndex, 
      pageSize: this.pageSize 
    });
  }

  /* CHECKBOX SELECTION */
  toggleRow(row: any, event?: Event): void {
    event?.stopPropagation();
    this.selectedRows.has(row)
      ? this.selectedRows.delete(row)
      : this.selectedRows.add(row);
  }

  toggleAll(event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    if (checked) {
      this.pagedData.forEach(r => this.selectedRows.add(r));
    } else {
      this.selectedRows.clear();
    }
  }

  isSelected(row: any): boolean {
    return this.selectedRows.has(row);
  }

  isAllSelected(): boolean {
    return (
      this.pagedData.length > 0 &&
      this.selectedRows.size === this.pagedData.length
    );
  }

  /* FORMATTING METHODS */
  formatTimestamp(timestamp: number): string {
    if (!timestamp) return '';
    
    // Check if timestamp is in milliseconds (13 digits) or seconds (10 digits)
    const adjustedTimestamp = timestamp.toString().length === 10 
      ? timestamp * 1000 
      : timestamp;
    
    try {
      const date = new Date(adjustedTimestamp);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      console.error('Error formatting timestamp:', timestamp, error);
      return 'Invalid Date';
    }
  }

  formatAmount(amount: number): string {
    if (amount === null || amount === undefined) return '';
    
    // Format as currency
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  /* UI HELPERS */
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
      visibility: 'View',
      edit: 'Edit',
      delete: 'Delete',
      lock: 'Lock',
      lock_open: 'Unlock',
      check_circle: 'Verify',
      block: 'Block'
    };
    return map[icon] || '';
  }
}