import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ManagementReportsService } from 'src/app/data/services/management-reports.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-management-report',
  templateUrl: './view-management-report.component.html',
  styleUrl: './view-management-report.component.sass',
  standalone: false,
})
export class ViewManagementReportComponent implements OnInit {
  protected readonly permissionsReference = PermissionsReference;
  loading = true;

  record: any;
  reconDate: string;
  initiated: boolean;

  headerTitle = 'Module Initiation Details';
  headerSubtitle = 'View module initiation status';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  tabs: ViewTab<any>[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private managementReportsService: ManagementReportsService,
    private snackbar: NotificationToastService,
  ) { }

  ngOnInit(): void {
    const moduleTypeId = Number(this.route.snapshot.paramMap.get('id'));
    this.reconDate = this.route.snapshot.queryParamMap.get('reconDate') || '';
    this.initiated = this.route.snapshot.queryParamMap.get('initiated') === 'true';

    if (!moduleTypeId || !this.reconDate) {
      this.loading = false;
      return;
    }

    this.loadRecord(moduleTypeId);
  }

  loadRecord(moduleTypeId: number): void {
    this.loading = true;

    this.managementReportsService.getModulesByInitiationStatus(this.reconDate, this.initiated)
      .subscribe({
        next: (res) => {
          const data = res || [];
          this.record = data.find((module: any) => module.moduleTypeId === moduleTypeId);

          if (this.record) {
            this.buildView(this.record);
          } else {
            this.snackbar.alertError('Record not found for the selected recon date');
          }

          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError(err?.error?.message || 'Failed to load module initiation details');
          this.loading = false;
        }
      });
  }

  buildView(record: any): void {
    this.leftColumnFields = [
      { label: 'Module Name', value: record.moduleName },
      { label: 'Recon Type', value: record.reconType },
      {
        label: 'Retry Count',
        value: record.retryCount === null || record.retryCount === undefined ? 'Never Attempted' : String(record.retryCount),
      },
      { label: 'Failure Reason', value: record.failureReason || 'None' },
    ];

    this.rightColumnFields = [
      { label: 'Recon Date', value: this.reconDate },
      { label: 'Initiated', value: record.initiated ? 'Yes' : 'No' },
      { label: 'Last Initiated Date', value: record.lastInitiatedDate || 'Never' },
      {
        label: 'Days Elapsed',
        value: record.daysSinceLastInitiated === null || record.daysSinceLastInitiated === undefined
          ? 'Never'
          : String(record.daysSinceLastInitiated),
      },
    ];

    this.tabs = [
      {
        label: record.initiated ? 'Initiated By' : 'Eligible To Initiate',
        data: record.assignedTo || [],
        columns: [
          { label: 'Name', field: 'name' },
          { label: 'Email', field: 'email' },
        ],
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/management-reports']);
  }
}
