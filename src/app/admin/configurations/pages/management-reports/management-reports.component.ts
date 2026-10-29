import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { take, takeUntil } from 'rxjs';
import {
  ApexChart, ApexAxisChartSeries, ApexXAxis, ApexYAxis,
  ApexStroke, ApexFill, ApexDataLabels, ApexTooltip, ApexGrid,
  ApexLegend, ApexPlotOptions,
} from 'ng-apexcharts';
import { ManagementReportsService } from 'src/app/data/services/management-reports.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

export type InitiationTrendChartOptions = {
  series: ApexAxisChartSeries;
  chart: ApexChart;
  xaxis: ApexXAxis;
  yaxis: ApexYAxis;
  stroke: ApexStroke;
  fill: ApexFill;
  dataLabels: ApexDataLabels;
  tooltip: ApexTooltip;
  grid: ApexGrid;
  colors: string[];
  legend: ApexLegend;
  plotOptions: ApexPlotOptions;
};

@Component({
  selector: 'app-management-reports',
  templateUrl: './management-reports.component.html',
  styleUrls: ['./management-reports.component.scss'],
  standalone: false
})
export class ManagementReportsComponent extends BaseComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;

  columns = [
    { label: "#", field: "index" },
    { label: "Module Name", field: "moduleName" },
    { label: "Recon Type", field: "reconType" },
    { label: "Initiated", field: "initiated", type: "badge" },
    {
      label: "Last Initiated Date",
      field: "lastInitiatedDate",
      formatter: (row: any) =>
        row?.lastInitiatedDate ? (this.datePipe.transform(row.lastInitiatedDate, 'd MMM yyyy') || row.lastInitiatedDate) : 'Never',
    },
    {
      label: "Days Elapsed",
      field: "daysSinceLastInitiated",
      formatter: (row: any) =>
        row?.daysSinceLastInitiated === null || row?.daysSinceLastInitiated === undefined
          ? 'Never'
          : row.daysSinceLastInitiated,
    },
    {
      label: "Assigned To",
      field: "assignedTo",
      formatter: (row: any) =>
        row?.assignedTo?.length
          ? row.assignedTo.map((assignee: any) => assignee.name).join(', ')
          : 'Unassigned',
    },
  ];

  actions = [
    {
      label: "View",
      icon: "visibility",
      permission: this.PermissionsReference.MANAGEMENT_REPORTS,
      onClick: (row: any) => this.viewRecord(row),
    },
  ];

  modules: any[] = [];
  isLoading = true;

  maxDate: string;
  reconDate: string;
  initiated = true;

  trendChart!: InitiationTrendChartOptions;
  isTrendLoading = true;

  // The backend endpoint only accepts a single initiated=true|false value at a time
  // (no "all" option exists), so the shared table's built-in "All records" choice is
  // suppressed (includeAllCustomFilterOption=false) and defaults to "Initiated".
  initiationFilters = [
    { label: 'Initiated', value: true },
    { label: 'Not Initiated', value: false },
  ];

  constructor(
    private managementReportsService: ManagementReportsService,
    private snackbar: NotificationToastService,
    private datePipe: DatePipe,
    private router: Router,
    private dialog: MatDialog
  ) {
    super();
  }

  viewRecord(row: any): void {
    this.router.navigate(
      ['/admin/configurations/management-reports/view', row.moduleTypeId],
      { queryParams: { reconDate: this.reconDate, initiated: this.initiated } }
    );
  }

  ngOnInit(): void {
    // Recon runs are for the prior business day, so default to (and cap picking at) yesterday
    // rather than today — "days elapsed" is computed by the backend relative to whatever
    // reconDate is selected, so this is what makes it count from yesterday instead of today.
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = this.datePipe.transform(yesterday, 'yyyy-MM-dd') as string;
    this.maxDate = yesterdayStr;
    this.reconDate = yesterdayStr;
    this.fetchModules();
    this.fetchTrend();
  }

  onDateChange(value: string): void {
    if (!value) return;
    this.reconDate = value;
    this.fetchModules();
    this.fetchTrend();
  }

  onInitiationFilterChange(value: boolean | null): void {
    this.initiated = value ?? true;
    this.fetchModules();
  }

  refresh(): void {
    this.fetchModules();
  }

  exportRecords(): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '500px',
      disableClose: true,
      data: {
        title: 'Export Module Initiation Report',
        message: `Choose a format to export the report for <strong>${this.reconDate}</strong>.`,
        confirmText: 'PDF',
        secondaryConfirmText: 'Excel',
        cancelText: 'Cancel',
      }
    });

    dialogRef.componentInstance.confirmed.pipe(take(1)).subscribe(() => {
      this.downloadReport(dialogRef, 'pdf');
    });
    dialogRef.componentInstance.secondaryConfirmed.pipe(take(1)).subscribe(() => {
      this.downloadReport(dialogRef, 'excel');
    });
  }

  private downloadReport(dialogRef: MatDialogRef<ConfirmDialogComponent>, format: 'pdf' | 'excel'): void {
    this.managementReportsService.exportReport(this.reconDate, format).subscribe({
      next: (res) => {
        const a = document.createElement('a');
        document.body.appendChild(a);
        const url = window.URL.createObjectURL(res.data);
        a.href = url;
        a.download = `Module_Initiation_Report_${this.reconDate}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
        a.click();
        window.URL.revokeObjectURL(url);
        dialogRef.close(true);
        this.snackbar.alertSuccess('Report generated successfully');
      },
      error: (err) => {
        dialogRef.close(true);
        this.snackbar.alertError(err?.error?.message || 'Report could not be generated');
      }
    });
  }

  fetchModules(): void {
    this.isLoading = true;
    this.managementReportsService
      .getModulesByInitiationStatus(this.reconDate, this.initiated)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.isLoading = false;
          const data = res || [];
          this.modules = data.map((module: any, index: number) => ({
            ...module,
            index: index + 1,
          }));
        },
        error: (err) => {
          this.isLoading = false;
          this.modules = [];
          this.snackbar.alertError(err?.error?.message || 'Failed to load modules by initiation status');
        },
      });
  }

  fetchTrend(): void {
    this.isTrendLoading = true;
    this.managementReportsService
      .getInitiationTrend(this.reconDate)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.isTrendLoading = false;
          this.buildTrendChart(res || []);
        },
        error: (err) => {
          this.isTrendLoading = false;
          this.snackbar.alertError(err?.error?.message || 'Failed to load initiation trend');
        },
      });
  }

  private buildTrendChart(days: { date: string; initiatedCount: number; notInitiatedCount: number }[]): void {
    const categories = days.map((day) => this.datePipe.transform(day.date, 'd MMM') || day.date);

    this.trendChart = {
      series: [
        { name: 'Initiated', data: days.map((day) => day.initiatedCount) },
        { name: 'Not Initiated', data: days.map((day) => day.notInitiatedCount) },
      ],
      chart: {
        type: 'bar',
        height: 260,
        stacked: true,
        toolbar: { show: false },
        fontFamily: 'Inter, sans-serif',
      },
      colors: ['#2a78d6', '#eb6834'],
      plotOptions: {
        bar: { borderRadius: 4, borderRadiusApplication: 'end' } as any,
      },
      stroke: { show: true, width: 2, colors: ['#ffffff'] },
      fill: { opacity: 1 },
      dataLabels: { enabled: false },
      xaxis: {
        categories,
        tickAmount: 10,
        labels: {
          style: { fontSize: '9px', colors: '#94a3b8' },
          rotate: -45,
          trim: true,
        },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: {
        labels: { style: { fontSize: '10px', colors: '#94a3b8' } },
      },
      grid: { borderColor: '#f1f5f9', strokeDashArray: 4 },
      tooltip: { shared: true, intersect: false },
      legend: {
        position: 'top',
        horizontalAlign: 'right',
        fontSize: '11px',
        markers: { size: 6 } as any,
      },
    };
  }
}
