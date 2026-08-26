import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from "src/app/admin/configurations/glconfigs/services/configshandler.service";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-gl-configs',
  templateUrl: './view-gl-configs.component.html',
  styleUrls: ['./view-gl-configs.component.sass'],
  standalone: false
})
export class ViewGlConfigsComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  glConfig!: any;
  loading = true;

  headerTitle = 'Settlement GL Config Details';
  headerSubtitle = 'View Settlement GL configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private glService: ConfigshandlerService,
    private snackbar: NotificationToastService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (id) {
      this.loadGlConfig(id);
    }
  }

  loadGlConfig(id: number): void {
    this.loading = true;

    this.glService.getSettlementGlConfigById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.glConfig = data;
          this.buildView(data);
          this.loading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load GL Config details');
          this.loading = false;
        }
      });
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'GL Account', value: data.glAccount },
      { label: 'Config Type', value: data.configType }
    ];

    this.rightColumnFields = [
      { label: 'Module Type', value: data.moduleTypeName },
      { label: 'Currency', value: data.currencyName },
      { label: 'Subsidiary', value: data.subsidiaryName || '-' }
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_SETTLEMENT_GL,
        onClick: () => this.editConfig(),
      }
    ];

    this.tabs = [
      {
        label: 'Audit',
        icon: 'audit_icon.svg',
        data: [
          {
            createdBy: data.createdBy,
            createdAt: this.formatDate(data.createdAt),
            verifiedBy: data.verifiedBy || '-',
            approvedAt: this.formatDate(data.updatedAt) || '-',
            rejectionReason: data.reason || '-'
          }
        ],
        columns: [
          { label: 'Created By', field: 'createdBy' },
          { label: 'Created At', field: 'createdAt' },
          { label: 'Processed By', field: 'verifiedBy' },
          { label: 'Last Modified', field: 'approvedAt' },
          { label: 'Rejection Reason', field: 'rejectionReason' }
        ],
        actions: []
      }
    ];
  }

  formatDate(dateArray: number[]): string {
    if (!dateArray || dateArray.length < 3) return '-';

    const [year, month, day, hours, minutes, seconds] = dateArray;
    const jsDate = new Date(year, month - 1, day, hours || 0, minutes || 0, seconds || 0);

    const pad = (num: number) => num.toString().padStart(2, '0');
    return `${pad(jsDate.getDate())}/${pad(jsDate.getMonth() + 1)}/${jsDate.getFullYear()} ${pad(jsDate.getHours())}:${pad(jsDate.getMinutes())}`;
  }

  back(): void {
    this.router.navigate(['/admin/configurations/settlement/gl-configs']);
  }

  editConfig(): void {
    this.router.navigate([
      '/admin/configurations/settlement/gl-configs/edit',
      this.glConfig.id
    ]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
