import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

export type KpiCardVariant = 'default' | 'danger';
export type KpiCardValueType = 'text' | 'percentage';
export type TrendDirection = 'up' | 'down';

export interface KpiCardFooterText {
  type: 'text';
  items: string[];
}

export interface KpiCardFooterProgress {
  type: 'progress';
  direction: TrendDirection;
  amount: number;
  period: string;
  isPositive: boolean;
}

export type KpiCardFooter = KpiCardFooterText | KpiCardFooterProgress;

export interface KpiCardData {
  title: string;
  value: string;
  valueType?: KpiCardValueType;
  icon: string;
  variant?: KpiCardVariant;
  footer?: KpiCardFooter;
  key?: string;
}

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './kpi-card.component.html',
  styleUrl: './kpi-card.component.scss',
})
export class KpiCardComponent {
  @Input({ required: true }) data!: KpiCardData;
  @Output() cardClick = new EventEmitter<string | undefined>();

  get textFooter(): KpiCardFooterText | null {
    return this.data.footer?.type === 'text'
      ? (this.data.footer as KpiCardFooterText)
      : null;
  }

  get progressFooter(): KpiCardFooterProgress | null {
    return this.data.footer?.type === 'progress'
      ? (this.data.footer as KpiCardFooterProgress)
      : null;
  }

  get valueClass(): string {
    if (this.data.variant === 'danger') return 'value-danger';
    return this.data.valueType === 'percentage' ? 'value-percentage' : 'value-default';
  }

  get titleClass(): string {
    return this.data.variant === 'danger' ? 'title-danger' : 'title-default';
  }

  onClick(): void {
    this.cardClick.emit(this.data.key);
  }
}
