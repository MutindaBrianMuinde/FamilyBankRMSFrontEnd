import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, forkJoin } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { BranchMaintenanceService, BranchMaintenanceConfig } from '../branch-maintenance.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatchingConfigurationsService } from '../../matching-configurations.service';

@Component({
  selector: 'app-view-branch-maintenance',
  standalone: false,
  templateUrl: './view-branch-maintenance.component.html',
  styleUrls: ['./view-branch-maintenance.component.sass']
})
export class ViewBranchMaintenanceComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  branch!: BranchMaintenanceConfig;
  reconRecords: any[] = [];
  loading = true;

  headerTitle = 'Branch Details';
  headerSubtitle = 'View float branch maintenance configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private branchService: BranchMaintenanceService,
    private matchingService: MatchingConfigurationsService,
    private snackbar: NotificationService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadBranch(id);
    }
  }

  loadBranch(id: number): void {
    this.loading = true;

    this.branchService.getById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (branch) => {
          this.branch = branch;
          this.loadAdditionalData(branch);
        },
        error: (error) => {
          this.snackbar.alertError('Failed to load branch details');
          this.loading = false;
        }
      });
  }

  loadAdditionalData(branch: BranchMaintenanceConfig): void {
    forkJoin({
      moduleTypes: this.matchingService.getAllModuleTypes(),
      recons: this.branchService.getReconRecords(branch.moduleTypeId, 0, 100)
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ moduleTypes, recons }) => {
          const mt = moduleTypes.find((m: any) => m.id === branch.moduleTypeId);
          (this.branch as any).moduleTypeName = mt ? (mt.moduleName || mt.name) : `Module ${branch.moduleTypeId}`;
          
          this.reconRecords = recons?.entity?.data || recons?.entity?.content || [];
          
          this.buildView(this.branch);
          this.loading = false;
        },
        error: (error) => {
          this.snackbar.alertError('Failed to load additional module data');
          this.buildView(branch); // build with what we have
          this.loading = false;
        }
      });
  }

  buildView(data: BranchMaintenanceConfig | any): void {
    this.leftColumnFields = [
      { label: 'Branch Name', value: data.branchName || '-' },
      { label: 'Module Type', value: data.moduleTypeName || '-' },
      { label: 'Float Code', value: data.floatCode || '-' },
      { label: 'Float Mpesa Name', value: data.floatMpesaName || '-' },
      { label: 'Created By', value: data.createdBy || 'N/A' },
    ];

    this.rightColumnFields = [
      { label: 'Super Agency Code', value: data.superAgencyCode || '-' },
      { label: 'Super A. Mpesa Name', value: data.superAgencyMpesaName || '-' },
      { label: 'Created At', value: data.createdAt ? new Date(data.createdAt).toLocaleDateString() : 'N/A' },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' }
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
       // permission: this.permissionsReference.EDIT_BRANCH_MAINTENANCE,
        onClick: () => this.editBranch()
      }
    ];

    this.tabs = [
      {
        label: 'Float EXT Entries',
        icon: 'files_icon.svg',
        data: data.floatExtEntries || [],
        columns: [
          { label: 'EXT Code', field: 'extCode' },
          { label: 'EXT Mpesa Name', field: 'extMpesaName' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => console.log('Viewing Float EXT', row)
          }
        ]
      },
      {
        label: 'Super Agency EXT Entries',
        icon: 'files_icon.svg',
        data: data.superAgencyExtEntries || [],
        columns: [
          { label: 'EXT Code', field: 'extCode' },
          { label: 'EXT Mpesa Name', field: 'extMpesaName' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => console.log('Viewing Super EXT', row)
          }
        ]
      },
      {
        label: 'Recon Results',
        icon: 'recon_icon.svg',
        data: this.reconRecords.map(r => ({ ...r, formattedDate: this.formatReconDateTime(r.reconDate) })),
        columns: [
          { label: 'Recon Date', field: 'formattedDate' },
          { label: 'Status', field: 'status', type: 'badge' },
          { label: 'Message', field: 'message' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => this.viewRecon(row)
          }
        ]
      }
    ];
  }

  formatReconDateTime(dateTime: any): string {
    if (!dateTime) return '-';
    try {
      if (Array.isArray(dateTime)) {
        const [year, month, day, hour, minute] = dateTime;
        return `${day.toString().padStart(2, '0')}/${month.toString().padStart(2, '0')}/${year} ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
      }
      const date = new Date(dateTime);
      return date.toLocaleString();
    } catch (e) {
      return dateTime;
    }
  }

  back(): void {
    this.router.navigate(['/admin/configurations/branch-maintenance']);
  }

  editBranch(): void {
    if(this.branch.id) {
       this.router.navigate(['/admin/configurations/branch-maintenance/edit', this.branch.id]);
    }
  }

  viewRecon(row: any): void {
     this.router.navigate(["/users/reconciliation-dashboard/mgt"], {
      state: {
        reconDate: row.reconDate,
        moduleTypeId: this.branch.moduleTypeId
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
