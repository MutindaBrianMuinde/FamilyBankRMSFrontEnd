import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec } from 'src/app/data/types/dashboard-spec.types';

/**
 * DonutChartWidgetComponent
 *
 * ApexCharts donut chart.
 *
 * Expected data shape from dataMapping:
 * {
 *   series: ["path.matched.count", "path.exception.count", ...],  // number[]
 *   labels: ["Matched", "Exceptions", ...]                        // string[]
 * }
 *
 * Props:
 *   colors: string[]  — segment colors
 *   height: number    — chart height px (default 220)
 *   showLegend: bool  — show legend below (default true)
 */
@Component({
  selector: 'app-donut-chart-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-3 h-full">
      <h6 class="text-xs font-semibold text-gray-500 uppercase tracking-wide">{{ spec?.title }}</h6>
      <p *ngIf="spec?.subtitle" class="text-xs text-gray-400 -mt-2">{{ spec.subtitle }}</p>
      <div *ngIf="chartOptions">
        <apx-chart
          [series]="chartOptions.series"
          [chart]="chartOptions.chart"
          [labels]="chartOptions.labels"
          [colors]="chartOptions.colors"
          [legend]="chartOptions.legend"
          [dataLabels]="chartOptions.dataLabels"
          [plotOptions]="chartOptions.plotOptions"
          [tooltip]="chartOptions.tooltip">
        </apx-chart>
      </div>
      <!-- Legend rows (manual, cleaner than apex built-in for small charts) -->
      <div *ngIf="chartOptions && showLegend" class="flex flex-wrap gap-x-4 gap-y-1 mt-1">
        <div *ngFor="let label of resolvedLabels; let i = index" class="flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full flex-shrink-0"
                [style.background]="resolvedColors[i]"></span>
          <span class="text-[11px] text-gray-500">{{ label }}</span>
        </div>
      </div>
      <div *ngIf="!chartOptions" class="flex-1 flex items-center justify-center text-xs text-gray-400">
        No data available
      </div>
    </div>
  `,
})
export class DonutChartWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  @Input() data: any;

  chartOptions: any = null;
  resolvedColors: string[] = [];
  resolvedLabels: string[] = [];
  showLegend = true;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.buildChart();
    }
  }

  private buildChart(): void {
    // ApexCharts throws internally ("reading 'hidden'") on undefined/NaN series points. Rather than
    // discard the whole chart when ONE point is bad, drop only the non-finite points and their paired
    // labels/colors. This tolerates a dataMapping that over-specifies slices (e.g. the Brain assumed a
    // "Locked" bucket the API didn't return, leaving series [2, 2, undefined]) — we render [2, 2].
    const rawSeries = Array.isArray(this.data?.series) ? this.data.series : [];
    const rawLabels = Array.isArray(this.data?.labels) ? this.data.labels : [];
    const props = this.spec?.props ?? {};
    // Brand-only palette: the two primaries then their opacity variants (no off-brand hues).
    const palette: string[] = props['colors']
      ?? ['#2A5CAA', '#00a5e4', '#2A5CAA99', '#00a5e499', '#2A5CAA4D', '#00a5e44D'];

    const series: number[] = [];
    this.resolvedLabels = [];
    const colors: string[] = [];
    rawSeries.forEach((v: any, i: number) => {
      const n = Number(v);
      if (!Number.isFinite(n)) return; // skip unresolved/absent data point and its label
      series.push(n);
      this.resolvedLabels.push(rawLabels[i] ?? `Series ${series.length}`);
      colors.push(palette[i % palette.length]);
    });

    if (series.length === 0) {
      this.chartOptions = null;
      this.resolvedColors = [];
      return;
    }

    this.resolvedColors = colors;
    this.showLegend = props['showLegend'] !== false;
    const height: number = props['height'] ?? 200;

    this.chartOptions = {
      series,
      chart: { type: 'donut', height, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
      labels: this.resolvedLabels,
      colors: this.resolvedColors,
      legend: { show: false },
      dataLabels: { enabled: false },
      plotOptions: {
        pie: {
          donut: {
            size: '65%',
            labels: {
              show: true,
              total: {
                show: true, label: 'Total', fontSize: '11px', color: '#64748b',
                formatter: (w: any) =>
                  w.globals.seriesTotals.reduce((a: number, b: number) => a + b, 0).toLocaleString(),
              },
            },
          },
        },
      },
      tooltip: { y: { formatter: (v: number) => v.toLocaleString() } },
    };
  }
}
