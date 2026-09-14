import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil, finalize } from 'rxjs';
import { SettlementService } from '../../../services/settlement-service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { RateConfig } from '../add-rate-configs/add-rate-configs.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-rate-configs',
  templateUrl: './view-rate-configs.component.html',
  standalone: false
})
export class ViewRateConfigsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  rateConfig!: RateConfig;
  loading = true;

  headerTitle = 'Rate Configuration Details';
  headerSubtitle = 'View rate configuration settings';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: NotificationToastService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadRateConfig(id);
    } else {
      this.snackbar.alertError('Invalid Rate Configuration ID');
      this.back();
    }
  }

  loadRateConfig(id: number): void {
    this.loading = true;
    this.settlementService.getRateConfigById(id)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.loading = false)
      )
      .subscribe({
        next: (data: RateConfig) => {
          this.rateConfig = data;
          this.buildView(data);
        },
        error: () => {
          this.snackbar.alertError('Failed to load rate configuration details');
        }
      });
  }

  buildView(data: RateConfig): void {
    this.leftColumnFields = [
      { label: 'Rate Type', value: data.rateType },
      { label: 'Percentage', value: `${data.percentage}%` }
    ];

    this.rightColumnFields = [
      { label: 'Module', value: data.moduleTypeName },
      { label: 'Subsidiary', value: data.subsidiaryName || '-' },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' }
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_RATES_CONFIG,
        onClick: () => this.editConfig()
      }
    ];

    this.tabs = [
      {
        label: 'Audit Information',
        icon: 'audit_icon.svg',
        data: [
          {
            createdBy: data.createdBy || '-',
            createdAt: data.createdAt ? this.formatDate(data.createdAt) : '-',
            verifiedBy: data.verifiedBy || '-',
            approvedAt: data.updatedAt ? this.formatDate(data.updatedAt) : '-',
            rejectionReason: data.reason || '-',
            status: data.status ? (data.status === true || data.status === 'Active' ? 'Active' : 'Inactive') : '-'
          }
        ],
        columns: [
          { label: 'Created By', field: 'createdBy' },
          { label: 'Created At', field: 'createdAt' },
          { label: 'Processed By', field: 'verifiedBy' },
          { label: 'Last Modified', field: 'approvedAt' },
          { label: 'Rejection Reason', field: 'rejectionReason' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: []
      }
    ];
  }

  formatDate(dateArray: any): string {
    if (!dateArray) return '-';
    if (Array.isArray(dateArray)) {
      if (dateArray.length < 3) return '-';
      const [year, month, day, hours, minutes, seconds] = dateArray;
      const jsDate = new Date(year, month - 1, day, hours || 0, minutes || 0, seconds || 0);
      const pad = (num: number) => num.toString().padStart(2, '0');
      return `${pad(jsDate.getDate())}/${pad(jsDate.getMonth() + 1)}/${jsDate.getFullYear()} ${pad(jsDate.getHours())}:${pad(jsDate.getMinutes())}`;
    }
    return new Date(dateArray).toLocaleString();
  }

  back(): void {
    this.router.navigate(['/admin/configurations/settlement/rate-configs']);
  }

  editConfig(): void {
    this.router.navigate([
      '/admin/configurations/settlement/rate-configs/edit',
      this.rateConfig.id
    ]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
