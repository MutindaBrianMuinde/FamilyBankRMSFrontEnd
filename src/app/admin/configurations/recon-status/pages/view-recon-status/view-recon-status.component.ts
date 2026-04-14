import { Component, Inject, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconService, StatusCondition } from '../../recon.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-recon-status',
  standalone: false,
  templateUrl: './view-recon-status.component.html',
  styleUrl: './view-recon-status.component.sass',
})
export class ViewReconStatusComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();

  statusClassification: any;
  loading = true;

  headerTitle = 'Status Classification Details';
  headerSubtitle = 'View status configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  moduleFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configService: ReconService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (!idParam) return;

    const id = Number(idParam);
    this.loading = true;

    this.configService.getAllStatusConditions().pipe(takeUntil(this.subject)).subscribe({
      next: (res) => {
        const statuses = res || [];
        const status = statuses.find(s => s.id === id);

        if (!status) {
          this.snackbar.alertError('Status Classification not found');
          this.loading = false;
          return;
        }

        this.statusClassification = status;
        this.buildView(status);
        this.loading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load status classifications');
        this.loading = false;
      }
    });
  }


  loadStatusClassification(id: number) {
    this.configService.getAllStatusConditions(id).pipe(takeUntil(this.subject)).subscribe({
      next: (res) => {
        this.statusClassification = res;
        this.buildView(res);
        this.loading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load Status Classification');
        this.loading = false;
      }
    });
  }

  formatReconDateTime(dateTimeString: string): string {
    if (!dateTimeString) return '-';
    
    try {
      // Handle format like "2026-03-19 10:33:49"
      const date = new Date(dateTimeString);
      if (!isNaN(date.getTime())) {
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
      
      // Fallback to string parsing
      const parts = dateTimeString.split(' ');
      if (parts.length === 2) {
        const datePart = parts[0];
        const timePart = parts[1].substring(0, 5);
        return `${datePart}, ${timePart}`;
      }
      return dateTimeString;
    } catch (e) {
      return dateTimeString;
    }
  }

  buildView(data: any) {
    this.leftColumnFields = [
      { label: 'Status Name', value: data.statusName },
      { label: 'Priority', value: data.priority },
    ];

    this.rightColumnFields = [
      { label: 'Module', value: data.moduleName },
      { label: 'Created On', value: this.formatReconDateTime(data.createdAt) },
    ];

    this.moduleFeatures = {
      leftColumn: [
        {
          label: 'Carried Forward',
          value: data.isCarriedForward ? 'True' : 'False',
        },
        {
          label: 'Manual Matching',
          value: data.hasManualMatching ? 'True' : 'False',
        },
      ],
      rightColumn: [
         {
          label: 'Used in Other Statuses',
          value: data.isUsedToProcessOtherStatuses ? 'True' : 'False',
        },
        {
          label: 'Reason',
          value: data.reason || '-',
        },
      ],
    };

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_STATUS_CLASSIFICATION,
        onClick: () => this.editStatus()
      }
    ];

    this.tabs = [
      {
        label: 'Conditions',
        icon: 'conditions_icon.svg',
        data: data.conditions || [],
        columns: [
          { label: 'Operation Type', field: 'operationType' },
          { label: 'Category', field: 'conditionCategory' },
          { label: 'Field A', field: 'fieldA' },
          { label: 'Operator', field: 'operator' },
          { label: 'Field B', field: 'fieldB' },
          { label: 'Literal Value', field: 'literalValue' }
        ],
        actions: []
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/recon-status/recon-configurations']);
  }

  editStatus(): void {
    if (!this.statusClassification) return;

    console.log('Navigating to edit with data:', this.statusClassification);

    this.router.navigate(['edit', this.statusClassification.id], {
      relativeTo: this.route.parent, // important
      state: { statusCondition: this.statusClassification }
    });
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
