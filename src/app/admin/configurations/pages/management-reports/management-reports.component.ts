import { Component, OnInit } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntil } from 'rxjs';
import { ManagementReportsService } from 'src/app/data/services/management-reports.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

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
    private router: Router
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
    const today = this.datePipe.transform(new Date(), 'yyyy-MM-dd') as string;
    this.maxDate = today;
    this.reconDate = today;
    this.fetchModules();
  }

  onDateChange(value: string): void {
    if (!value) return;
    this.reconDate = value;
    this.fetchModules();
  }

  onInitiationFilterChange(value: boolean | null): void {
    this.initiated = value ?? true;
    this.fetchModules();
  }

  refresh(): void {
    this.fetchModules();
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
}
