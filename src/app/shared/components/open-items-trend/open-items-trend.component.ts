import { AfterViewInit, Component, ElementRef, Input, OnChanges, ViewChild } from '@angular/core';
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Filler,
} from 'chart.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Filler);

@Component({
  selector: 'app-open-items-trend',
  standalone: false,
  templateUrl: './open-items-trend.component.html',
  styleUrl: './open-items-trend.component.scss',
})
export class OpenItemsTrendComponent implements AfterViewInit, OnChanges {
  @ViewChild('trendChart', { static: true }) chartRef!: ElementRef<HTMLCanvasElement>;

  @Input() title: string = 'Open items trend — 30 days';
  @Input() data: number[] = [9760, 9400, 9100, 8900, 8750, 8500, 8400, 8300, 8214];
  @Input() labels: string[] = ['Jun 1', 'Jun 5', 'Jun 9', 'Jun 13', 'Jun 17', 'Jun 21', 'Jun 25', 'Jun 28', 'Jun 30'];
  @Input() fromValue: number = 9760;
  @Input() toValue: number = 8214;

  private chart!: Chart;

  get isTrendingDown(): boolean {
    return this.toValue < this.fromValue;
  }

  get footerText(): string {
    const dir = this.isTrendingDown ? 'Backlog trending down' : 'Backlog trending up';
    return `${dir} · ${this.fromValue.toLocaleString()} → ${this.toValue.toLocaleString()}`;
  }

  ngAfterViewInit(): void {
    this.buildChart();
  }

  ngOnChanges(): void {
    if (this.chart) {
      this.chart.data.labels = this.labels;
      this.chart.data.datasets[0].data = this.data;
      this.chart.update();
    }
  }

  private buildChart(): void {
    const canvas = this.chartRef.nativeElement;
    const ctx = canvas.getContext('2d')!;

    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.offsetHeight || 200);
    gradient.addColorStop(0, 'rgba(2, 165, 228, 0.15)');
    gradient.addColorStop(1, 'rgba(2, 165, 228, 0)');

    this.chart = new Chart(canvas, {
      type: 'line',
      data: {
        labels: this.labels,
        datasets: [
          {
            data: this.data,
            borderColor: '#02A5E4',
            borderWidth: 2,
            tension: 0.35,
            pointRadius: 0,
            pointHoverRadius: 4,
            pointHoverBackgroundColor: '#02A5E4',
            fill: true,
            backgroundColor: gradient,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            mode: 'index',
            intersect: false,
            callbacks: {
              label: ctx => ctx.parsed.y.toLocaleString(),
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: { font: { size: 10 }, color: '#9ca3af' },
          },
          y: {
            grid: { color: '#f3f4f6' },
            border: { display: false, dash: [4, 4] },
            ticks: {
              font: { size: 10 },
              color: '#9ca3af',
              callback: v => Number(v).toLocaleString(),
            },
          },
        },
      },
    });
  }
}
