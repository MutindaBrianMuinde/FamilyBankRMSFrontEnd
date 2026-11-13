import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

/**
 * StatSummaryCardWidgetComponent
 *
 * A single prominent stat card — large value, label, optional sub-label, icon.
 * Good for key ratio/text statements (e.g. "Match Rate: 90.3%").
 *
 * Expected data shape from dataMapping:
 * {
 *   value: "path.to.value",        // number | string
 *   label: "path.to.label",        // string (or literal in props)
 *   subLabel: "path.to.subLabel"   // string (optional)
 * }
 *
 * Props:
 *   icon: string       — Material Icons ligature name (optional, e.g. "account_balance")
 *   color: string      — accent color hex (default: brand blue)
 *   label: string      — static label override (if not from data)
 *   subLabel: string   — static sub-label override
 *   format: 'number' | 'percent' | 'text'  — value formatting (default: 'text')
 */
@Component({
  selector: 'app-stat-summary-card-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex flex-col gap-3 h-full">
      <div class="flex items-center gap-3">
        <div *ngIf="icon" class="rounded-lg p-2.5" [style.background]="tintBg">
          <mat-icon class="!w-5 !h-5 !text-[20px] !leading-5" [style.color]="color">{{ icon }}</mat-icon>
        </div>
        <div>
          <p class="text-xs text-gray-400">{{ resolvedLabel }}</p>
        </div>
      </div>
      <div>
        <p class="text-3xl font-bold text-gray-800">{{ formattedValue }}</p>
        <p *ngIf="resolvedSubLabel" class="text-xs text-gray-400 mt-1">{{ resolvedSubLabel }}</p>
      </div>
    </div>
  `,
})
export class StatSummaryCardWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  icon = '';
  color = '#2A5CAA';
  tintBg = '#2A5CAA1a';
  resolvedLabel = '';
  resolvedSubLabel = '';
  formattedValue = '—';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.build();
    }
  }

  private build(): void {
    const props = this.spec?.props ?? {};
    this.icon = props['icon'] ?? '';
    this.color = props['color'] ?? '#2A5CAA';
    this.tintBg = `${this.color}1a`;
    this.resolvedLabel = this.data?.label ?? props['label'] ?? this.spec?.title ?? '';
    this.resolvedSubLabel = this.data?.subLabel ?? props['subLabel'] ?? '';

    const rawValue = this.data?.value;
    const format: string = props['format'] ?? 'text';

    if (rawValue == null) { this.formattedValue = '—'; return; }

    switch (format) {
      case 'number':
        this.formattedValue = Number(rawValue).toLocaleString();
        break;
      case 'percent':
        this.formattedValue = `${rawValue}%`;
        break;
      default:
        this.formattedValue = String(rawValue);
    }
  }
}
