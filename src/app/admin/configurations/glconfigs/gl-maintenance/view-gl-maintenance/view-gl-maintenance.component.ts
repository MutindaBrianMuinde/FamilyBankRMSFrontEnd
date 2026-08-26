import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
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
    private snackbar: NotificationToastService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadGlAccount(id);
    }
  }

  loadGlAccount(id: number): void {
    this.loading = true;

    this.glService.getGLAccountById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (gl) => {
          this.glAccount = gl;
          this.moduleId = gl.moduleTypeId;
          console.log('GL Account loaded:', gl);
          console.log('module id from GL account', this.moduleId);
          
          this.loadAdditionalData(id);
        },
        error: (error) => {
          console.error('Failed to load GL details', error);
          this.snackbar.alertError('Failed to load GL details');
          this.loading = false;
        }
      });
  }

  loadAdditionalData(glId: number): void {
    console.log('Loading additional data for moduleId:', this.moduleId);
    
    forkJoin({
      files: this.glService.getFileConfigurationByGlId(glId),
      recons: this.reconService.getReconsByModuleType(0, 1000, this.moduleId)
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ files, recons }) => {
          console.log('Files loaded:', files);
          console.log('Recons raw response:', recons);
          
          this.buildView(this.glAccount, files, recons, glId);
          this.getRollbacks(glId);
          this.loading = false;
        },
        error: (error) => {
          console.error('Failed to load additional data', error);
          this.snackbar.alertError('Failed to load additional data');
          this.loading = false;
        }
      });
  }

  getRollbacks(glId: number): void {
    this.loading = true;

    const params = new HttpParams()
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', 'id')
      .set('direction', 'desc');
    this.rollbackService.fetchRollback(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res) => {
          const allRollbacks = res.result?.data || [];

          // Filter by GL ID when glMaintenanceId is an array
          const filteredRollbacks = allRollbacks
            .filter((rollback: any) => rollback.glMaintenanceId.includes(glId))
            .map((rollback: any) => ({
              ...rollback,
              reconDate: rollback.reconDate,
              startDate: rollback.startDate || null,
              rollbackDateFormatted: this.formatReconDateTime(rollback.createdAt),
              requestedBy: rollback.requestedBy,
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
            rollbackTab.columns = this.getRollbackTabColumns(this.rollbacks);
          }

          this.loading = false;
        },
        error: (err) => {
          console.log('error', err.error.message);
          this.snackbar.alertError('Failed to load rollbacks: ' + err.error.message);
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
        const seconds = date.getSeconds().toString().padStart(2, '0');
        return `${year}-${month}-${day}, ${hours}:${minutes}:${seconds}`;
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

  getRollbackTabColumns(rollbacks: any[]): any[] {
    const hasStartDate = rollbacks.some((rollback: any) => Boolean(rollback?.startDate));

    if (hasStartDate) {
      return [
        { label: 'Start Date', field: 'startDate' },
        { label: 'End Date', field: 'reconDate' },
        { label: 'Rollback Date', field: 'rollbackDateFormatted' },
        { label: 'Requested By', field: 'requestedBy' },
        { label: 'Reason', field: 'reason' },
        { label: 'Status', field: 'requestStatus', type: 'badge' },
      ];
    }

    return [
      { label: 'Recon Date', field: 'reconDate' },
      { label: 'Rollback Date', field: 'rollbackDateFormatted' },
      { label: 'Requested By', field: 'requestedBy' },
      { label: 'Reason', field: 'reason' },
      { label: 'Status', field: 'requestStatus', type: 'badge' },
    ];
  }

  buildView(data: any, files: any[] = [], recons: any, glId: number): void {
    console.log('Building view with data:', { data, files, recons, glId });

    this.leftColumnFields = [
      { label: 'GL Name', value: data.glName },
      { label: 'GL Number', value: data.glNumber },
      { label: 'Currency', value: Array.isArray(data.currencyNames) ? data.currencyNames.join(', ') : (data.currencyName || '-') },
    ];

    this.rightColumnFields = [
      { label: 'Module Type', value: data.moduleTypeName },
      { label: 'Allow Missing Files', value: data.allowFileMiss ? 'Yes' : 'No' },
      { label: 'Flag Variance As Charge', value: data.flagVarianceAsCharge ? 'Yes' : 'No' },
    ];

    this.entityActions = [
      {
        label: 'Export',
        icon: 'file_download',
        permission: this.permissionsReference.EXPORT_GL_MAINTENANCE,
        onClick: () => this.exportGlAccount()
      },
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_GL_MAINTENANCE,
        onClick: () => this.editGlAccount()
      }
    ];

    const mappedFiles = Array.isArray(files) ? files.map(file => ({
      ...file,
      status: file.status ? 'Active' : 'Inactive'
    })) : [];

    console.log('Mapped files:', mappedFiles);

    // Map recon data from the payload structure
    let mappedRecons: any[] = [];
    
    if (recons) {
      console.log('Processing recons:', recons);
      
      // Check if recons has payload property
      if (recons.payload && Array.isArray(recons.payload)) {
        console.log('Recons payload array:', recons.payload);
        
        mappedRecons = recons.payload.map((recon: any) => {
          console.log('Mapping recon:', recon);
          
          return {
            reconDate: recon.reconDate || '-',
            moduleName: recon.moduleName,
            processType: recon.processType,
            reconType: recon.reconType,
            status: recon.status,
            processingTimeSeconds: recon.processingTimeSeconds || 0,
            glCount: recon.glCount || 0,
          };
        });
        
        console.log('Mapped recons:', mappedRecons);
      } else if (Array.isArray(recons)) {
        // Fallback if recons is directly an array
        console.log('Recons is an array:', recons);
        mappedRecons = recons.map((recon: any) => ({
          reconDate: recon.reconDate || '-',
          moduleName: recon.moduleName,
          processType: recon.processType,
          reconType: recon.reconType,
          status: recon.status,
          processingTimeSeconds: recon.processingTimeSeconds || 0,
          glCount: recon.glCount || 0,
        }));
      }
    }

    console.log('Final mapped recons:', mappedRecons);

    // Initialize tabs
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
          { label: 'GL Count', field: 'glCount' },
          { label: 'Processing Time(s)', field: 'processingTimeSeconds' },
          { label: 'Recon Date', field: 'reconDate' },
          { label: 'Module', field: 'moduleName' },
          { label: 'Process Type', field: 'processType' },
          { label: 'Recon Type', field: 'reconType' },
          { label: 'Status', field: 'status', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_RECON_MANAGEMENT_RECORDS,
            onClick: (row: any) => this.viewRecon(row)
          }
        ]
      },
      {
        label: 'Rollbacks',
        icon: 'rollback_icon.svg',
        data: [], // will be updated by getRollbacks()
        columns: this.getRollbackTabColumns([]),
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_ROLLBACK,
            onClick: (row: any) => this.viewRollback(row)
          }
        ]
      }
    ];
    
    console.log('Tabs initialized:', this.tabs);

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

  exportGlAccount(): void {
    if (!this.glAccount?.id) {
      this.snackbar.alertError('GL account details are not available for export');
      return;
    }

    this.glService.exportGlConfiguration(this.glAccount.id).subscribe({
      next: (response: any) => {
        const payload = response?.entity ?? response ?? {};
        const glName = (payload?.export_meta?.gl_name ?? this.glAccount.glName ?? 'gl')
          .toString()
          .trim()
          .replace(/\s+/g, '_');
        const fileName = `${glName}_export.json`;
        const content = JSON.stringify(payload, null, 2);
        const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.click();
        window.URL.revokeObjectURL(url);
        this.snackbar.alertSuccess('GL configuration exported successfully');
      },
      error: (error) => {
        const message = error?.error?.message || error?.message || 'Failed to export GL configuration';
        this.snackbar.alertError(message);
      }
    });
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

  viewRecon(row: any): void {
    this.router.navigate(["/users/reconciliation-dashboard/mgt"], {
      state: {
        reconType: row.reconType.charAt(0) + row.reconType.slice(1).toLowerCase(),
        moduleName: row.moduleName,
        reconDate: row.reconDate,
        moduleTypeId: row.moduleTypeId
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
