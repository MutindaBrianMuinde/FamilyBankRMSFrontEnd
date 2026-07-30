import { Component, Input, OnChanges } from '@angular/core';

export interface SegmentItem {
  item: string;
  value: number;
}

interface Segment extends SegmentItem {
  percentage: number;
  color: string;
}

@Component({
  selector: 'app-segmented-bar',
  standalone: false,
  templateUrl: './segmented-bar.component.html',
  styleUrl: './segmented-bar.component.scss',
})
export class SegmentedBarComponent implements OnChanges {
  @Input() title: string = '';
  @Input() items: SegmentItem[] = [];

  segments: Segment[] = [];

  ngOnChanges(): void {
    this.buildSegments();
  }

  private buildSegments(): void {
    const sorted = [...this.items].sort((a, b) => a.value - b.value);
    const total = sorted.reduce((sum, i) => sum + i.value, 0);
    const colors = this.buildColorScale(sorted.length);
    this.segments = sorted.map((item, i) => ({
      ...item,
      percentage: total > 0 ? (item.value / total) * 100 : 0,
      color: colors[i],
    }));
  }

  private buildColorScale(count: number): string[] {
    if (count === 0) return [];
    if (count === 1) return ['#02A5E4'];
    if (count === 2) return ['#02A5E4', '#E85454'];
    if (count === 3) return ['#02A5E4', '#2B5CAA', '#E85454'];

    const colors: string[] = ['#02A5E4', '#2B5CAA'];
    const intermediaryCount = count - 3;
    for (let i = 0; i < intermediaryCount; i++) {
      const t = (i + 1) / (intermediaryCount + 1);
      colors.push(this.interpolateHex('#2B5CAA', '#E85454', t));
    }
    colors.push('#E85454');
    return colors;
  }

  private interpolateHex(c1: string, c2: string, t: number): string {
    const parse = (c: string) => [
      parseInt(c.slice(1, 3), 16),
      parseInt(c.slice(3, 5), 16),
      parseInt(c.slice(5, 7), 16),
    ];
    const [r1, g1, b1] = parse(c1);
    const [r2, g2, b2] = parse(c2);
    const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');
    return `#${hex(r1 + (r2 - r1) * t)}${hex(g1 + (g2 - g1) * t)}${hex(b1 + (b2 - b1) * t)}`;
  }
}
