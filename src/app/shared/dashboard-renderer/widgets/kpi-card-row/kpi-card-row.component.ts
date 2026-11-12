import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

export interface KpiCardDef {
  label: string;
  valuePath?: string;   // resolved by parent — data already mapped
  value: any;
  icon?: string;
  color?: string;       // hex color for the icon bg tint
  badge?: string;       // change label e.g. "+12%" or "90.3%"
  badgeClass?: string;
}

/**
 * KpiCardRowComponent
 *
 * Renders a horizontal row of KPI stat cards. The data shape expected from
 * dataMapping is an array of card definitions with pre-resolved values:
 *
 * dataMapping: {
 *   cards: [
 *     { label: "Matched", valuePath: "result.summary.matched.count",
 *       icon: "CircleCheck", color: "#22c55e" },
 *     ...
 *   ]
 * }
 *
 * The DashboardRuntimeService resolves each valuePath against the binding
 * response before passing data here, so `cards[n].value` is already resolved.
 */
@Component({
  selector: 'app-kpi-card-row-widget',
  standalone: false,
  template: `
    <div class="grid gap-3" [ngClass]="gridCols">
      <div *ngFor="let card of cards"
           class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-2">
        <div class="flex items-center justify-between">
          <div class="rounded-lg p-2" [style.background]="tintBg(card.color)">
            <lucide-icon *ngIf="card.icon" [name]="card.icon" class="w-5 h-5"
                         [style.color]="card.color || '#2A5CAA'"></lucide-icon>
          </div>
          <span *ngIf="card.badge" class="text-xs font-semibold px-2 py-0.5 rounded-full"
                [ngClass]="card.badgeClass || 'bg-gray-100 text-gray-600'">
            {{ card.badge }}
          </span>
        </div>
        <p class="text-2xl font-bold text-gray-800">
          {{ card.value != null ? (card.value | number) : '—' }}
        </p>
        <p class="text-xs text-gray-500">{{ card.label }}</p>
      </div>
    </div>
  `,
})
export class KpiCardRowComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  cards: KpiCardDef[] = [];

  get gridCols(): string {
    const count = this.cards.length || 4;
    const map: Record<number, string> = { 1: 'grid-cols-1', 2: 'grid-cols-2', 3: 'grid-cols-3', 4: 'grid-cols-4' };
    return map[Math.min(count, 4)] ?? 'grid-cols-4';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      this.buildCards();
    }
  }

  private buildCards(): void {
    const rawCards = this.data?.cards;
    if (!Array.isArray(rawCards)) { this.cards = []; return; }
    this.cards = rawCards.map((c: any) => ({
      label: c.label ?? '',
      value: c.value ?? c.valuePath,  // valuePath already resolved by runtime
      icon: c.icon,
      color: c.color,
      badge: c.badge,
      badgeClass: c.badgeClass,
    }));
  }

  tintBg(color?: string): string {
    return color ? `${color}1a` : '#2A5CAA1a';
  }
}
