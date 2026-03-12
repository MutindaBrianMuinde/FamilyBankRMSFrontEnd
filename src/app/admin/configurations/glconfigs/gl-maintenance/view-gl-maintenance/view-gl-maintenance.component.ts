import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ReconService } from '../../../recon-status/recon.service';
import { ServiceService } from 'src/app/users/services/service.service';
import { HttpParams } from '@angular/common/http';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-gl-maintenance',
  standalone: false,
  templateUrl: './view-gl-maintenance.component.html',
  styleUrls: ['./view-gl-maintenance.component.sass']
})
export class ViewGlMaintenanceComponent implements OnInit {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  glAccount!: any;
  moduleId: number;
  loading = true;
  rollbacks: any[] = [];

  headerTitle = 'GL Account Details';
  headerSubtitle = 'View GL maintenance configuration';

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
    private rollbackService: ServiceService,
    private reconService: ReconService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.moduleId = Number(this.route.snapshot.queryParamMap.get('moduleTypeId'));
    console.log('module id', this.moduleId)
    if (id) {
      this.loadGlAccount(id);
    }
  }

  loadGlAccount(id: number): void {
    this.loading = true;

    forkJoin({
      gl: this.glService.getGLAccountById(id),
      files: this.glService.getFileConfigurationByGlId(id),
      recons: this.reconService.getReconsByModuleType(0, 100, this.moduleId)
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ gl, files, recons }) => {
          this.glAccount = gl;
          this.buildView(gl, files, recons, id);
          this.getRollbacks(id);
          this.loading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load GL details');
          this.loading = false;
        }
      });
  }

  private buildRollbackParams(status: 'APPROVED' | 'PENDING_APPROVAL' | 'REJECTED'): HttpParams {
    return new HttpParams()
      .set('requestStatus', status)
      .set('page', 0)
      .set('size', 100)
      .set('sortBy', 'id')
      .set('direction', 'desc');
  }

  getRollbacks(glId: number): void {
    this.loading = true;

    forkJoin({
      approved: this.rollbackService.fetchRollback(this.buildRollbackParams('APPROVED')),
      pending: this.rollbackService.fetchRollback(this.buildRollbackParams('PENDING_APPROVAL')),
      rejected: this.rollbackService.fetchRollback(this.buildRollbackParams('REJECTED'))
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ approved, pending, rejected }) => {
          const allRollbacks = [
            ...(approved.result?.data || []),
            ...(pending.result?.data || []),
            ...(rejected.result?.data || [])
          ];

          // Filter by GL ID when glMaintenanceId is an array
          const filteredRollbacks = allRollbacks
            .filter((rollback: any) => rollback.glMaintenanceId.includes(glId))
            .map((rollback: any) => ({
              ...rollback,
              reconDateFormatted: this.formatDotNetDate(
                // find index of the current glId in the array
                rollback.reconDate // keep as-is if single
              ),
              rollbackDateFormatted: this.formatDotNetDate(rollback.createdAt),
              requestStatus: rollback.requestStatus,
              glName: rollback.glMaintenanceName[
                rollback.glMaintenanceId.findIndex((id: number) => id === glId)
              ] // pick the corresponding GL name
            }));
          console.log('filtered rollback', filteredRollbacks);

          this.rollbacks = filteredRollbacks;

          // Update Rollbacks tab dynamically
          const rollbackTab = this.tabs.find(tab => tab.label === 'Rollbacks');
          if (rollbackTab) {
            rollbackTab.data = this.rollbacks;

            if (
              this.viewDetailsComponent?.activeTabIndex ===
              this.tabs.indexOf(rollbackTab)
            ) {
              this.viewDetailsComponent.applyFilter();
            }
          }
          console.log('tab rollback', rollbackTab)

          this.loading = false;
        },
        error: (err) => {
          console.log('error', err.error.message);
          // this.snackbar.alertError('Failed to load rollbacks: ' + err.error.message);
          this.loading = false;
        }
      });
  }

  formatDotNetDate(dateArray: number[]): string {
    if (!dateArray || dateArray.length < 3) return '';
    const [year, month, day] = dateArray;
    const jsDate = new Date(year, month - 1, day);
    return `${jsDate.getDate().toString().padStart(2, '0')}/` +
    `${(jsDate.getMonth() + 1).toString().padStart(2, '0')}/` +
    `${jsDate.getFullYear()}`;
  }

  buildView(data: any, files: any[] = [], recons: any[] = [], glId: number): void {
    this.leftColumnFields = [
      { label: 'GL Name', value: data.glName },
      { label: 'GL Number', value: data.glNumber },
    ];

    this.rightColumnFields = [
      { label: 'Module Type', value: data.moduleTypeName },
      { label: 'Currency', value: data.currencyName },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_GL_MAINTENANCE,
        onClick: () => this.editGlAccount()
      }
    ];

    const mappedFiles = files.map(file => ({
      ...file,
      status: file.status ? 'Active' : 'Inactive'
    }));

    const mappedRecons = recons
      .filter(recon =>
        recon.glMaintenances?.some((gl: any) => gl.id === glId)
      )
      .map(recon => {
        const gl = recon.glMaintenances.find((g: any) => g.id === glId);

        return {
          reconId: recon.id,
          moduleName: recon.moduleName,
          processType: recon.processType,
          reconType: recon.reconType,
          subsidiaryName: recon.subsidiaryName,
          tolerance: gl?.tolerance ?? '-',
          currency: gl?.currencyName ?? '-',
          status: recon.status ? 'Active' : 'Inactive'
        };
      });

    // Initialize tabs with Rollbacks tab empty; will update after fetching
    this.tabs = [
      {
        label: 'Files',
        icon: 'files_icon.svg',
        data: mappedFiles,
        columns: [
          { label: 'File Name', field: 'fileName' },
          { label: 'Extension', field: 'fileExtension' },
          { label: 'File Type', field: 'fileType' },
          { label: 'Source Type', field: 'sourceType' },
          { label: 'Date Format', field: 'fileDateFormat' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_FILE_CONFIGURATION,
            onClick: (row: any) => this.viewFile(row)
          }
        ]
      },
      {
        label: 'Recon',
        icon: 'recon_icon.svg',
        data: mappedRecons,
        columns: [
          { label: 'Module', field: 'moduleName' },
          { label: 'Process Type', field: 'processType' },
          { label: 'Recon Type', field: 'reconType' },
          { label: 'Subsidiary', field: 'subsidiaryName' },
          { label: 'Tolerance', field: 'tolerance' },
          { label: 'Currency', field: 'currency' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => this.viewFile(row)
          }
        ]
      },
      {
        label: 'Rollbacks',
        icon: 'rollback_icon.svg',
        data: [], // will update after getRollbacks()
        columns: [
          { label: 'Recon Date', field: 'reconDateFormatted' },
          { label: 'Rollback Date', field: 'rollbackDateFormatted' },
          { label: 'Reason', field: 'reason' },
          { label: 'Status', field: 'requestStatus', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) => this.viewRollback(row)
          }
        ]
      }
    ];

    // Fetch and populate rollbacks for this GL
    this.getRollbacks(glId);
  }

  back(): void {
    this.router.navigate(['/admin/configurations/gl-maintenance']);
  }

  editGlAccount(): void {
    this.router.navigate([
      '/admin/configurations/gl-maintenance/edit',
      this.glAccount.id
    ]);
  }

  viewFile(row: any): void {
    this.router.navigate([
      'admin/configurations/file-configs/view', row.id,
    ]);
  }

  viewRollback(row: any): void {
    this.router.navigate([
      '/users/rollback/view', row.id,
    ]);
  }

  downloadFile(file: any): void {
    console.log('Download', file);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}