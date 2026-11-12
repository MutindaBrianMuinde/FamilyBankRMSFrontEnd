import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

export interface StatusSegment {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

/**
 * ReconStatusBandWidgetComponent
 *
 * A horizontal proportional band showing reconciliation status breakdown
 * (matched / exceptions / reversals). Each segment's width is proportional
 * to its count. The band is a visual health indicator at a glance.
 *
 * Expected data shape from dataMapping:
 * {
 *   segments: [
 *     { label: "Matched",    countPath: "result.summary.matched.count",
 *                             pctPath:   "result.summary.matched.percentage" },
 *     { label: "Exceptions", countPath: "result.summary.exception.count",
 *                             pctPath:   "result.summary.exception.percentage" },
 *     { label: "Reversals",  countPath: "result.summary.autoReversal.count",
 *                             pctPath:   "result.summary.autoReversal.percentage" },
 *   ]
 * }
 *
 * Props:
 *   colors: string[]  — segment colors in order (defaults to green/red/amber)
 */
@Component({
  selector: 'app-recon-status-band-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-3">
      <h6 class="text-xs font-semibold text-gray-500 uppercase tracking-wide">{{ spec?.title }}</h6>

      <!-- Stacked bar -->
      <div *ngIf="segments.length" class="flex h-4 rounded-full overflow-hidden gap-0.5">
        <div *ngFor="let seg of segments"
             class="h-full transition-all duration-700"
             [style.width.%]="seg.percentage"
             [style.background]="seg.color"
             [title]="seg.label + ': ' + (seg.count | number) + ' (' + seg.percentage + '%)'">
        </div>
      </div>

      <!-- Legend row -->
      <div class="flex flex-wrap gap-x-5 gap-y-1">
        <div *ngFor="let seg of segments" class="flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full flex-shrink-0" [style.background]="seg.color"></span>
          <span class="text-[11px] text-gray-600 font-medium">{{ seg.label }}</span>
          <span class="text-[11px] text-gray-400">{{ seg.count | number }} ({{ seg.percentage }}%)</span>
        </div>
      </div>

      <div *ngIf="!segments.length" class="flex items-center justify-center text-xs text-gray-400 py-2">
        No data available
      </div>
    </div>
  `,
})
export class ReconStatusBandWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  segments: StatusSegment[] = [];
  private defaultColors = ['#22c55e', '#ef4444', '#f59e0b'];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.build();
    }
  }

  private build(): void {
    const props = this.spec?.props ?? {};
    const colors: string[] = props['colors'] ?? this.defaultColors;

    const rawSegments = Array.isArray(this.data?.segments) ? this.data.segments : [];
    if (!rawSegments.length) { this.segments = []; return; }

    const total = rawSegments.reduce((sum: number, s: any) => sum + (Number(s.count) || 0), 0);

    this.segments = rawSegments.map((s: any, i: number) => {
      const count = Number(s.count ?? 0);
      // Use pre-calculated percentage from API or compute from total
      const pctRaw = s.percentage ?? s.pct;
      const percentage = pctRaw != null
        ? parseFloat(String(pctRaw).replace('%', ''))
        : total > 0 ? Math.round((count / total) * 100) : 0;

      return {
        label: s.label ?? `Segment ${i + 1}`,
        count,
        percentage,
        color: colors[i % colors.length],
      };
    });
  }
}
