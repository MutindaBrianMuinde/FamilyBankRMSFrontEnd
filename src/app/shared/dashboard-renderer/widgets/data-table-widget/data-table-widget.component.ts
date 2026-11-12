import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

export interface TableColumnDef {
  key: string;
  label: string;
  type?: 'text' | 'number' | 'date' | 'badge';
  badgeMap?: Record<string, string>; // value → CSS class
}

/**
 * DataTableWidgetComponent
 *
 * A compact, paginated data table for displaying records.
 *
 * Expected data shape from dataMapping:
 * {
 *   rows: "path.to.array"   // any[]
 * }
 *
 * Props:
 *   columns: TableColumnDef[]  — column definitions (key, label, type)
 *   pageSize: number           — rows per page (default 5)
 *   title: string              — override widget title
 */
@Component({
  selector: 'app-data-table-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-3 h-full">
      <div class="flex items-center justify-between">
        <h6 class="text-xs font-semibold text-gray-500 uppercase tracking-wide">{{ spec?.title }}</h6>
        <span class="text-[11px] text-gray-400">{{ pagedRows.length }} / {{ rows.length }} rows</span>
      </div>

      <div *ngIf="rows.length > 0; else emptyTpl" class="overflow-x-auto">
        <table class="w-full text-xs">
          <thead>
            <tr class="border-b border-gray-100">
              <th *ngFor="let col of columns"
                  class="text-left py-2 px-2 text-gray-400 font-medium">{{ col.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let row of pagedRows"
                class="border-b border-gray-50 hover:bg-gray-50 transition-colors">
              <td *ngFor="let col of columns" class="py-2 px-2 text-gray-700">
                <ng-container [ngSwitch]="col.type">
                  <span *ngSwitchCase="'number'">{{ row[col.key] | number }}</span>
                  <span *ngSwitchCase="'date'">{{ row[col.key] | date:'mediumDate' }}</span>
                  <span *ngSwitchCase="'badge'"
                        class="px-2 py-0.5 rounded-full text-[10px] font-medium"
                        [ngClass]="col.badgeMap?.[row[col.key]] ?? 'bg-gray-100 text-gray-600'">
                    {{ row[col.key] }}
                  </span>
                  <span *ngSwitchDefault>{{ row[col.key] ?? '—' }}</span>
                </ng-container>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination -->
      <div *ngIf="totalPages > 1" class="flex items-center justify-between mt-auto pt-2">
        <button class="text-xs text-gray-400 hover:text-gray-600 disabled:opacity-30"
                [disabled]="page === 0" (click)="page = page - 1">← Prev</button>
        <span class="text-[11px] text-gray-400">{{ page + 1 }} / {{ totalPages }}</span>
        <button class="text-xs text-gray-400 hover:text-gray-600 disabled:opacity-30"
                [disabled]="page === totalPages - 1" (click)="page = page + 1">Next →</button>
      </div>

      <ng-template #emptyTpl>
        <div class="flex-1 flex items-center justify-center text-xs text-gray-400 py-8">
          No records found
        </div>
      </ng-template>
    </div>
  `,
})
export class DataTableWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  columns: TableColumnDef[] = [];
  rows: any[] = [];
  page = 0;
  pageSize = 5;

  get totalPages(): number {
    return Math.ceil(this.rows.length / this.pageSize);
  }

  get pagedRows(): any[] {
    const start = this.page * this.pageSize;
    return this.rows.slice(start, start + this.pageSize);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.build();
    }
  }

  private build(): void {
    const props = this.spec?.props ?? {};
    this.columns = props['columns'] ?? [];
    this.pageSize = props['pageSize'] ?? 5;
    this.rows = Array.isArray(this.data?.rows) ? this.data.rows : [];
    this.page = 0;

    // Auto-generate columns from first row keys if none defined
    if (!this.columns.length && this.rows.length > 0) {
      this.columns = Object.keys(this.rows[0]).slice(0, 6).map(k => ({
        key: k, label: k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      }));
    }
  }
}
