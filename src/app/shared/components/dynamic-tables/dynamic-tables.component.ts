import { Component, EventEmitter, Input, Output } from "@angular/core";
import { PageEvent } from "@angular/material/paginator";

@Component({
  selector: "app-dynamic-tables",
  standalone: false,
  templateUrl: "./dynamic-tables.component.html",
  styleUrl: "./dynamic-tables.component.sass",
})
export class DynamicTablesComponent {
 @Input() columns: {
  label: string;
  field: string;
  type?: 'badge' | 'date' | 'text';
  badgeText?: (row: any) => string;
  badgeClass?: (row: any) => string;
  fallback?: string;
}[] = [];
  @Input() data: any[] = [];
  @Output() rowClick = new EventEmitter<any>();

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
      case "visibility":
        return "View";
      case "edit":
        return "Edit";
      case "check_circle":
        return "Activate";
      case "block":
        return "Deactivate";
      case "delete":
        return "Delete";
      case "lock":
        return "Lock";
      case "lock_open":
        return "Unlock";
      default:
        return "";
    }
  }

  badgeColors: Record<any, string> = {
    1: "bg-emerald-600", // Active
    0: "bg-rose-600", // Inactive
    Locked: "bg-purple-600",
    Deleted: "bg-red-600",
    Inactive: "bg-orange-600",
  };

 getStatusBadge(value: any) {
  // ✅ BOOLEAN (your case)
  if (value === true) {
    return { text: 'Active', color: 'emerald' };
  }

  if (value === false) {
    return { text: 'Inactive', color: 'rose' };
  }

  // Numeric
  if (value === 1 || value === '1') {
    return { text: 'Active', color: 'emerald' };
  }

  if (value === 0 || value === '0') {
    return { text: 'Inactive', color: 'gray' };
  }

  // Textual
  const s = (value ?? '').toString().toLowerCase();

  if (s === 'active') return { text: 'Active', color: 'emerald' };
  if (s === 'inactive') return { text: 'Inactive', color: 'gray' };
  if (s === 'locked') return { text: 'Locked', color: 'purple' };
  if (s === 'deleted') return { text: 'Deleted', color: 'red' };

  // ❌ NOT A STATUS (e.g. SFTP)
  return { text: value ?? 'N/A', color: 'blue' };
}
}
