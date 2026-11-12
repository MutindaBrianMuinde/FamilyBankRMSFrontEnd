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
        <div *ngFor="let label of data?.labels; let i = index" class="flex items-center gap-1.5">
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
  showLegend = true;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data'] || changes['spec']) {
      this.buildChart();
    }
  }

  private buildChart(): void {
    if (!Array.isArray(this.data?.series)) { this.chartOptions = null; return; }

    const props = this.spec?.props ?? {};
    this.resolvedColors = props['colors'] ?? ['#2A5CAA', '#00a5e4', '#34d399', '#f59e0b', '#a78bfa'];
    this.showLegend = props['showLegend'] !== false;
    const height: number = props['height'] ?? 200;

    this.chartOptions = {
      series: this.data.series,
      chart: { type: 'donut', height, toolbar: { show: false }, fontFamily: 'Inter, sans-serif' },
      labels: this.data.labels ?? [],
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
