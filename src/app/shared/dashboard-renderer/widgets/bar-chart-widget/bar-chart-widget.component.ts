import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

/**
 * BarChartWidgetComponent
 *
 * ApexCharts bar chart widget.
 *
 * Expected data shape from dataMapping:
 * {
 *   categories: "path.to.labels.array",         // string[]
 *   series: [
 *     { name: "Exceptions", data: "path.to.counts" }  // { name, data: number[] }[]
 *   ]
 * }
 *
 * Props:
 *   colors: string[]    — bar colors (defaults to brand blue)
 *   height: number      — chart height px (default 220)
 *   stacked: boolean    — stacked bars (default false)
 */
@Component({
  selector: 'app-bar-chart-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-3 h-full">
      <h6 class="text-xs font-semibold text-gray-500 uppercase tracking-wide">{{ spec?.title }}</h6>
      <p *ngIf="spec?.subtitle" class="text-xs text-gray-400 -mt-2">{{ spec.subtitle }}</p>
      <div *ngIf="chartOptions">
        <apx-chart
          [series]="chartOptions.series"
          [chart]="chartOptions.chart"
          [xaxis]="chartOptions.xaxis"
          [yaxis]="chartOptions.yaxis"
          [colors]="chartOptions.colors"
          [dataLabels]="chartOptions.dataLabels"
          [stroke]="chartOptions.stroke"
          [fill]="chartOptions.fill"
          [grid]="chartOptions.grid"
          [tooltip]="chartOptions.tooltip"
          [legend]="chartOptions.legend">
        </apx-chart>
      </div>
      <div *ngIf="!chartOptions" class="flex-1 flex items-center justify-center text-xs text-gray-400">
        No data available
      </div>
    </div>
  `,
})
export class BarChartWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  chartOptions: any = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.buildChart();
    }
  }

  private buildChart(): void {
    // Guard against undefined/NaN data (e.g. dataMapping paths that didn't resolve) — ApexCharts
    // throws internally ("reading 'hidden'") on malformed series. Fall back to the empty state.
    const categories = this.data?.categories;
    const rawSeries = this.data?.series;
    const validCategories = Array.isArray(categories) && categories.length > 0;
    const validSeries = Array.isArray(rawSeries) && rawSeries.length > 0
      && rawSeries.every((s: any) => s && Array.isArray(s.data) && s.data.length > 0
        && s.data.every((n: any) => Number.isFinite(Number(n))));
    if (!validCategories || !validSeries) { this.chartOptions = null; return; }
    const series = rawSeries.map((s: any) => ({ name: s.name, data: s.data.map((n: any) => Number(n)) }));

    const props = this.spec?.props ?? {};
    const colors: string[] = props['colors']
      ?? ['#2A5CAA', '#00a5e4', '#2A5CAA99', '#00a5e499', '#2A5CAA4D', '#00a5e44D'];
    const height: number = props['height'] ?? 220;
    const stacked: boolean = props['stacked'] ?? false;

    this.chartOptions = {
      series,
      chart: { type: 'bar', height, toolbar: { show: false }, stacked, fontFamily: 'Inter, sans-serif' },
      colors,
      xaxis: {
        categories: this.data.categories,
        labels: { style: { fontSize: '10px', colors: '#94a3b8' } },
        axisBorder: { show: false }, axisTicks: { show: false },
      },
      yaxis: {
        labels: {
          style: { fontSize: '10px', colors: '#94a3b8' },
          formatter: (v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`,
        },
      },
      stroke: { show: true, width: 2, colors: ['transparent'] },
      fill: { opacity: 1 },
      dataLabels: { enabled: false },
      grid: { borderColor: '#f1f5f9', strokeDashArray: 4 },
      tooltip: { y: { formatter: (v: number) => v.toLocaleString() }, theme: 'light' },
      legend: {
        position: 'top', horizontalAlign: 'right', fontSize: '11px',
        markers: { size: 6 } as any,
      },
    };
  }
}
