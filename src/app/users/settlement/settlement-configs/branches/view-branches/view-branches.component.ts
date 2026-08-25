import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SettlementService } from '../../../services/settlement-service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-branches',
  templateUrl: './view-branches.component.html',
  styleUrls: ['./view-branches.component.sass'],
  standalone: false
})
export class ViewBranchesComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  branch!: any;
  loading = true;

  headerTitle    = 'Branch Details';
  headerSubtitle = 'View branch configuration';

  leftColumnFields:  any[] = [];
  rightColumnFields: any[] = [];
  entityActions:     any[] = [];
  tabs: ViewTab<any>[] = [];

  moduleFeatures?: {
    leftColumn:  { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route:             ActivatedRoute,
    private router:            Router,
    private settlementService: SettlementService,
    private snackbar:          NotificationToastService,
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) this.loadBranch(id);
  }

  loadBranch(id: number): void {
    this.loading = true;
    this.settlementService.getBranchById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: any) => {
          this.branch = response?.result ?? response;
          this.buildView(this.branch);
          this.loading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load branch details');
          this.loading = false;
        }
      });
  }

  buildView(data: any): void {

    // ── Main columns ────────────────────────────────────────────────
    this.leftColumnFields = [
      { label: 'Branch Name',  value: data.name           || '-' },
      { label: 'Branch Code',  value: data.branchCode     || '-' },
      { label: 'Legacy Code',  value: data.legacyCode     || '-' },
    ];

    this.rightColumnFields = [
      { label: 'Currency',     value: data.currency       || '-' },
      { label: 'Subsidiary',   value: data.subsidiaryName || '-' },
      { label: 'Module Type',  value: data.moduleTypeName || '-' },
    ];

    // ── Branch Features (moduleFeatures panel) ───────────────────────
    this.moduleFeatures = {
      leftColumn: [
        {
          label: 'Special Rate',
          value: data.isSpecialRate === 'Y' ? 'Yes' : 'No',
        },
        {
          label: 'Special Rate Code',
          value: data.isSpecialRate === 'Y' ? (data.specialRateCode || '-') : '-',
        },
        {
          label: 'Head Office',
          value: data.isHeadOffice ? 'Yes' : 'No',
        },
        {
          label: 'Settlement Account',
          value: data.settlementAccount  || '-',
        },
        {
          label: 'Commission Account',
          value: data.commissionAccount  || '-',
        },
      ],
      rightColumn: [
        {
          label: 'FX Gain Account',
          value: data.fxgainAccount      || '-',
        },
        {
          label: 'Shared Account',
          value: data.sharedAccount      || '-',
        },
      { label: 'Type',         value: data.type           || '-' },

      { label: 'Status',       value: data.status         || '-' },

      ],
    };

    // ── Actions ──────────────────────────────────────────────────────
    this.entityActions = [
      {
        label:   'Edit',
        icon:    'edit.svg',
        permission: this.permissionsReference.EDIT_BRANCH_CONFIG,
        onClick: () => this.editBranch(),
      }
    ];

    // ── Audit tab ────────────────────────────────────────────────────
    this.tabs = [
      {
        label: 'Audit',
        icon:  'audit_icon.svg',
        data: [
          {
            createdBy:    data.createdBy                    || '-',
            createdDate:  this.formatDate(data.createdDate),
            verifiedBy:   data.verifiedBy                   || '-',
            verifiedDate: this.formatDate(data.verifiedDate),
            updatedBy:    data.updatedBy                    || '-',
            updatedDate:  this.formatDate(data.updatedDate),
          }
        ],
        columns: [
          { label: 'Created By',    field: 'createdBy'    },
          { label: 'Created Date',  field: 'createdDate'  },
          { label: 'Verified By',   field: 'verifiedBy'   },
          { label: 'Verified Date', field: 'verifiedDate' },
          { label: 'Updated By',    field: 'updatedBy'    },
          { label: 'Last Modified', field: 'updatedDate'  },
        ],
        actions: []
      }
    ];
  }

  formatDate(value: any): string {
    if (!value) return '-';
    if (Array.isArray(value)) {
      if (value.length < 3) return '-';
      const [year, month, day, hours = 0, minutes = 0] = value;
      return this.formatJsDate(new Date(year, month - 1, day, hours, minutes));
    }
    if (typeof value === 'string') {
      const d = new Date(value);
      return isNaN(d.getTime()) ? '-' : this.formatJsDate(d);
    }
    return '-';
  }

  private formatJsDate(d: Date): string {
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ` +
           `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  back(): void {
    this.router.navigate(['/admin/configurations/settlement/branches']);
  }

  editBranch(): void {
    this.router.navigate([
      '/admin/configurations/settlement/branches/edit',
      this.branch.id
    ]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}