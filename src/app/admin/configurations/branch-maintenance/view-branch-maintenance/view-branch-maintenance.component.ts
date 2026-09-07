import { Component, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { BranchMaintenanceService, BranchMaintenanceConfig } from '../branch-maintenance.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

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
  floatModuleName = '';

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
    private snackbar: NotificationService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadFloatModuleAndBranch(id);
    }
  }

  loadFloatModuleAndBranch(branchId: number): void {
    this.loading = true;

    // First load the Float module info
    this.branchService.getFloatModule()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (module) => {
          this.floatModuleName = module.moduleName;
          this.loadBranch(branchId);
        },
        error: () => {
          this.floatModuleName = 'Unknown Module';
          this.loadBranch(branchId);
        }
      });
  }

  loadBranch(id: number): void {
    this.branchService.getById(id)
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.loading = false)
      )
      .subscribe({
        next: (branch) => {
          this.branch = branch;
          (this.branch as any).moduleTypeName = this.floatModuleName;
          this.loadReconRecords(branch);
        },
        error: () => {
          this.snackbar.alertError('Failed to load branch details');
        }
      });
  }

  loadReconRecords(branch: BranchMaintenanceConfig): void {
    this.branchService.getReconRecords(branch.moduleTypeId, 0, 100)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (recons) => {
          this.reconRecords = recons?.entity?.data || recons?.entity?.content || [];
          this.buildView(this.branch);
        },
        error: () => {
          this.reconRecords = [];
          this.buildView(this.branch);
        }
      });
  }

  buildView(data: BranchMaintenanceConfig | any): void {
    // Build all float codes string (main + EXT)
    const allFloatCodes = [data.floatCode || ''];
    if (data.floatExtEntries && data.floatExtEntries.length > 0) {
      data.floatExtEntries.forEach((ext: any) => {
        if (ext.extCode) allFloatCodes.push(ext.extCode);
      });
    }
    const floatCodesDisplay = allFloatCodes.filter(c => c).join(', ') || '-';

    // Build all super agency codes string (main + EXT)
    const allSaCodes = [data.superAgencyCode || ''];
    if (data.superAgencyExtEntries && data.superAgencyExtEntries.length > 0) {
      data.superAgencyExtEntries.forEach((ext: any) => {
        if (ext.extCode) allSaCodes.push(ext.extCode);
      });
    }
    const saCodesDisplay = allSaCodes.filter(c => c).join(', ') || '-';

    this.leftColumnFields = [
      { label: 'Branch Code', value: data.branchCode ?? '-' },
      { label: 'Branch Name', value: data.branchName || '-' },
      { label: 'Module Type', value: data.moduleTypeName || '-' },
      { label: 'Float Code (Main)', value: data.floatCode || '-' },
      { label: 'All Float Codes', value: floatCodesDisplay },
      { label: 'Float Mpesa Name', value: data.floatMpesaName || '-' },
      { label: 'Created By', value: data.createdBy || 'N/A' },
    ];

    this.rightColumnFields = [
      { label: 'Super Agency Code (Main)', value: data.superAgencyCode || '-' },
      { label: 'All Super Agency Codes', value: saCodesDisplay },
      { label: 'Super A. Mpesa Name', value: data.superAgencyMpesaName || '-' },
      { label: 'Float EXT Count', value: data.floatExtEntries?.length || 0 },
      { label: 'Super Agency EXT Count', value: data.superAgencyExtEntries?.length || 0 },
      { label: 'Created At', value: data.createdAt ? new Date(data.createdAt).toLocaleDateString() : 'N/A' },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' }
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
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
