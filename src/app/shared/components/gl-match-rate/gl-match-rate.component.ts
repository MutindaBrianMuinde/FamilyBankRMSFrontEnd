import { Component, Input } from '@angular/core';

export interface GlMatchRateItem {
  label: string;
  percentage: number;
}

@Component({
  selector: 'app-gl-match-rate',
  standalone: false,
  templateUrl: './gl-match-rate.component.html',
  styleUrl: './gl-match-rate.component.scss',
})
export class GlMatchRateComponent {
  @Input() title: string = 'Match rate by GL';
  @Input() items: GlMatchRateItem[] = [];

  getBarColor(pct: number): string {
    if (pct >= 80) return '#02A5E4';
    if (pct >= 60) return '#2B5CAA';
    return '#E85454';
  }

  getPctClass(pct: number): string {
    if (pct >= 80) return 'pct-good';
    if (pct >= 60) return 'pct-mid';
    return 'pct-bad';
  }

}
