import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

/**
 * BreakdownCardListWidgetComponent
 *
 * A vertical list of category + count items with proportional bar indicators.
 * Matches the existing BreakdownCardComponent pattern in the app.
 *
 * Expected data shape from dataMapping:
 * {
 *   items: "path.to.array"   // { name: string, count: number }[]
 * }
 *
 * Props:
 *   colors: string[]  — bar colors cycling per item (default: brand palette)
 *   maxBars: number   — max items to show (default 7)
 */
@Component({
  selector: 'app-breakdown-card-list-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-3 h-full">
      <h6 class="text-xs font-semibold text-gray-500 uppercase tracking-wide">{{ spec?.title }}</h6>
      <div *ngIf="items.length > 0; else emptyTpl" class="flex flex-col gap-2">
        <div *ngFor="let item of items; let i = index" class="flex flex-col gap-1">
          <div class="flex items-center justify-between text-xs">
            <span class="text-gray-700 font-medium">{{ item.name }}</span>
            <span class="text-gray-500">{{ item.count | number }}</span>
          </div>
          <div class="h-1.5 w-full rounded-full bg-gray-100 overflow-hidden">
            <div class="h-1.5 rounded-full transition-all duration-500"
                 [style.width.%]="pct(item.count)"
                 [style.background]="colorFor(i)">
            </div>
          </div>
        </div>
      </div>
      <ng-template #emptyTpl>
        <div class="flex-1 flex items-center justify-center text-xs text-gray-400 py-4">
          No data available
        </div>
      </ng-template>
    </div>
  `,
})
export class BreakdownCardListWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  items: { name: string; count: number }[] = [];
  private colors = ['#2A5CAA', '#00a5e4', '#34d399', '#f59e0b', '#a78bfa', '#f87171', '#60a5fa'];
  private maxVal = 1;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.build();
    }
  }

  private build(): void {
    const props = this.spec?.props ?? {};
    if (props['colors']?.length) this.colors = props['colors'];
    const maxBars: number = props['maxBars'] ?? 7;

    const raw = Array.isArray(this.data?.items) ? this.data.items : [];
    this.items = raw
      .map((r: any) => ({ name: r.name ?? r.label ?? '', count: Number(r.count ?? r.value ?? 0) }))
      .slice(0, maxBars);
    this.maxVal = this.items.reduce((m, i) => Math.max(m, i.count), 1);
  }

  pct(count: number): number {
    return this.maxVal > 0 ? Math.round((count / this.maxVal) * 100) : 0;
  }

  colorFor(index: number): string {
    return this.colors[index % this.colors.length];
  }
}
