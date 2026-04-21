import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SettlementService } from '../../../services/settlement-service';

@Component({
  selector: 'app-view-participant',
  standalone: false,
  templateUrl: './view-participant.component.html',
  styleUrl: './view-participant.component.sass',
})
export class ViewParticipantComponent {
  private destroy$ = new Subject<void>();

  participant!: any;
  loading = true;

  headerTitle    = 'Participant Details';
  headerSubtitle = 'View participant configuration';

  leftColumnFields:  any[] = [];
  rightColumnFields: any[] = [];
  entityActions:     any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private settlementService: SettlementService,
    private snackbar: SnackbarService,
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
          this.participant = response?.result ?? response;
          this.buildView(this.participant);
          this.loading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load participant details');
          this.loading = false;
        }
      });
  }

  buildView(data: any): void {

    // ── Main columns ────────────────────────────────────────────────
    this.leftColumnFields = [
      { label: 'Participant Name',  value: data.name           || '-' },
      { label: 'Legacy Code',  value: data.legacyCode     || '-' },
    ];

    this.rightColumnFields = [
      { label: 'Subsidiary',   value: data.subsidiaryName || '-' },
      { label: 'Module Type',  value: data.moduleTypeName || '-' },
    ];

    // ── Actions ──────────────────────────────────────────────────────
    this.entityActions = [
      {
        label:   'Edit',
        icon:    'edit.svg',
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
    this.router.navigate(['/admin/configurations/settlement/participants']);
  }

  editBranch(): void {
    this.router.navigate([
      '/admin/configurations/settlement/participants/edit',
      this.participant.id
    ]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
