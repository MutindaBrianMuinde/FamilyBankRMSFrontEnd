import { Component, Input } from '@angular/core';
import { PageEvent } from '@angular/material/paginator';

@Component({
  selector: 'app-dynamic-tables',
  standalone: false,
  templateUrl: './dynamic-tables.component.html',
  styleUrl: './dynamic-tables.component.sass'
})
export class DynamicTablesComponent {
 @Input() columns: { label: string; field: string }[] = [];
  @Input() data: any[] = [];

  @Input() actions: any[] = [];
  pageSize = 5;
  pageIndex = 0;
  pageSizeOptions = [5, 10, 25, 100];

  pagedData: any[] = [];

  ngOnChanges(): void {
    this.updatePagedData();
  }

  onPageChange(event: PageEvent) {
    this.pageSize = event.pageSize;
    this.pageIndex = event.pageIndex;
    this.updatePagedData();
  }

  private updatePagedData() {
    const start = this.pageIndex * this.pageSize;
    const end = start + this.pageSize;
    this.pagedData = this.data.slice(start, end);
  }

  getActionLabel(icon: string): string {
    switch (icon) {
      case 'visibility': return 'View';
      case 'edit': return 'Edit';
      case 'check_circle': return 'Activate';
      case 'block': return 'Deactivate';
      case 'delete': return 'Delete';
      default: return '';
    }
  }
}
