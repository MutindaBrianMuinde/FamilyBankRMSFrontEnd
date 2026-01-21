import { AfterViewInit, Component, ElementRef, ViewChild } from "@angular/core";
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
} from "chart.js";

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
);
@Component({
  selector: "app-data-ingestion-trends",
  standalone: false,
  templateUrl: "./data-ingestion-trends.component.html",
  styleUrl: "./data-ingestion-trends.component.sass",
})
export class DataIngestionTrendsComponent implements AfterViewInit {
  @ViewChild("lineChart") chartRef!: ElementRef<HTMLCanvasElement>;

  ngAfterViewInit(): void {
    this.initChart();
  }

  private initChart(): void {
  new Chart(this.chartRef.nativeElement, {
    type: 'line',
    data: {
      labels: [
        'January', 'February', 'March', 'April', 'May', 'June',
        'July', 'August', 'September', 'October', 'November', 'December'
      ],
      datasets: [
        {
          label: 'Source A',
          data: [610, 680, 520, 450, 400, 580, 460, 520, 500, 610, 540],
          borderColor: '#2A5CAA',
          tension: 0.4,
          borderWidth: 1,
          pointRadius: 0,
          pointHoverRadius: 0,
        },
        {
          label: 'Source B',
          data: [350, 410, 450, 490, 630, 460, 450, 380, 360, 540, 350],
          borderColor: '#F97316',
          tension: 0.4,
          borderWidth: 1,
          pointRadius: 0,
          pointHoverRadius: 0,
        },
        {
          label: 'Source C',
          data: [410, 390, 280, 420, 360, 400, 330, 450, 290, 410],
          borderColor: '#00A5E4',
          tension: 0.4,
          borderWidth: 1,
          pointRadius: 0,
          pointHoverRadius: 0,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: {
            boxWidth: 12,
            font: { size: 11 },
          },
        },
        tooltip: {
          mode: 'index',
          intersect: false,
        },
      },
      scales: {
        x: {
          position: 'bottom',
          grid: {
            display: false,
          },
          ticks: {
            font: { size: 10 },
          },
        },
        y: {
          beginAtZero: true,
          grid: {
            display: false,
          },
          ticks: {
            font: { size: 10 },
          },
        },
      },
    },
  });
}

}
