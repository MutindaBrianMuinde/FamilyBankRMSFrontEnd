
import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { forkJoin, of, Subject, takeUntil } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from '../../../glconfigs/services/configshandler.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import {
  SchedulerConfigDialogComponent,
  SchedulerConfigDialogData,
} from '../scheduler-config-dialog/scheduler-config-dialog.component';

export enum SourceType {
  EMAIL = 'EMAIL',
  SFTP = 'SFTP',
  API = 'API',
  DATABASE = 'DATABASE',
}

interface FileSource {
  id: number;
  sourceType: SourceType;
  localPath: string;
  remotePath?: string;
  hostname: string;
  port: number;
  username: string;
  status: boolean;
  createdBy: string;
  updatedBy: string;
  createdDate?: string;
  updatedDate?: string;
  databaseType?: string;
  databaseName?: string;
  authDatabase?: string;
  reconFileConfig?: {
    id: number;
    fileName: string;
    fileType: string;
    sourceType: string;
    glMaintenance?: {
      id: number;
      glNumber: string;
      glName: string;
      status: boolean;
    };
  };
}


@Component({
  selector: 'app-viewsources',
  standalone: false,
  templateUrl: './viewsources.component.html',
  styleUrl: './viewsources.component.sass'
})
export class ViewsourcesComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();
  loading = true;

  fileSource!: FileSource;
  fileConfigurations: any[] = [];
  allFileConfigurations: any[] = [];

  tabs: ViewTab<any>[] = [];
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];

  headerTitle = 'Source Location Details';
  headerSubtitle = 'View source location configuration';

  sourceFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  scheduler: any[] | null = null;

  constructor(
    private route: ActivatedRoute,
    public router: Router,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
  ) { }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      this.loadSourceLocationDetails(id);
    }
  }

  loadSourceLocationDetails(id: number): void {
    this.loading = true;

    forkJoin({
      fileSource: this.configService.getFileSourceById(id),
      allFileConfigs: this.configService.getAllFileConfigurations(),
      scheduler: this.configService.getSchedulerConfigBySourceId(id).pipe(
        catchError(() => of(null))
      ),
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ fileSource, allFileConfigs, scheduler }) => {
          this.fileSource = fileSource.result || fileSource;
          // API returns result.data as a paginated array
          const schedulerData: any[] = scheduler?.result?.data ?? scheduler?.data ?? [];
          this.scheduler = schedulerData.length ? schedulerData : null;

          const configsData = allFileConfigs?.result?.data || allFileConfigs?.data || allFileConfigs || [];
          this.allFileConfigurations = configsData.map((config: any) => ({
            ...config,
            glMaintenanceName:
              config.glMaintenanceName || config.glMaintenance?.glName,
            glMaintenanceNumber:
              config.glMaintenanceNumber || config.glMaintenance?.glNumber,
            glMaintenanceId:
              config.glMaintenanceId || config.glMaintenance?.id,
          }));
          this.fileConfigurations = this.getRelatedFileConfigurations();

          this.buildSourceFeatures(this.fileSource);
          this.buildColumns(this.fileSource);
          this.buildTabs(this.fileConfigurations);

          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError(
            'Failed to load source location data: ' + err.message
          );
          this.loading = false;
        },
      });
  }

  private getRelatedFileConfigurations(): any[] {
    if (!this.fileSource?.reconFileConfig) {
      return [];
    }

    const fileConfigId = this.fileSource.reconFileConfig.id;

    // Try to get from all configs
    let relatedConfigs = this.allFileConfigurations.filter(
      (config) => config.id === fileConfigId
    );

    // If not found, use embedded config and NORMALIZE it
    if (relatedConfigs.length === 0) {
      const embedded = this.fileSource.reconFileConfig;

      return [
        {
          id: embedded.id,
          fileName: embedded.fileName,
          fileType: embedded.fileType,
          sourceType: embedded.sourceType,

          // IMPORTANT: flatten GL fields
          glMaintenanceId: embedded.glMaintenance?.id,
          glMaintenanceName: embedded.glMaintenance?.glName,
          glMaintenanceNumber: embedded.glMaintenance?.glNumber,
          status: embedded.glMaintenance?.status,
        },
      ];
    }

    return relatedConfigs;
  }

  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, prop) => current?.[prop], obj);
  }

  private truncateTo20Ch(value?: string): string {
    if (!value) return '-';
    return value.length > 60 ? value.substring(0, 60) + '...' : value;
  }

  private formatDate(dateValue: any): string {
    if (!dateValue) return '-';

    try {
      const date = new Date(dateValue);
      if (isNaN(date.getTime())) {
        return '-';
      }
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      return `${year}-${month}-${day}, ${hours}:${minutes}`;
    } catch (error) {
      return '-';
    }
  }

  buildSourceFeatures(source: FileSource): void {
    const sourceType = source.sourceType;

    switch (sourceType) {
      case SourceType.SFTP:
        this.sourceFeatures = {
          leftColumn: [
            // { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: this.truncateTo20Ch(source.localPath) || '-' },
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Hostname', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Username', value: source.username || '-' },
          ],
          rightColumn: [
            { label: 'Remote Path', value: this.truncateTo20Ch(source.remotePath) || '-' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
            { label: 'Created At', value: this.formatDate((source as any).createdAt) },
            { label: 'Updated At', value: this.formatDate((source as any).updatedAt) },
          ],
        };
        break;

      case SourceType.EMAIL:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: this.truncateTo20Ch(source.localPath) || '-' },
            { label: 'Email Server', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Email Address', value: source.username || '-' },
          ],
          rightColumn: [
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
            { label: 'Created At', value: this.formatDate((source as any).createdAt) },
            { label: 'Updated At', value: this.formatDate((source as any).updatedAt) },
          ],
        };
        break;

      case SourceType.DATABASE:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: this.truncateTo20Ch(source.localPath) || '-' },
            { label: 'Remote Path', value: this.truncateTo20Ch(source.remotePath) || '-' },
            { label: 'Database Type', value: source.databaseType || '-' },
            { label: 'Database Name', value: source.databaseName || '-' },
            { label: 'Auth Database', value: source.authDatabase || '-' },
          ],
          rightColumn: [
            { label: 'Hostname', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Username', value: source.username || '-' },
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
          ],
        };
        break;

      case SourceType.API:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: this.truncateTo20Ch(source.localPath) || '-' },
            { label: 'Remote Path (Endpoint)', value: this.truncateTo20Ch(source.remotePath) || '-' },
            { label: 'Hostname', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
          ],
          rightColumn: [
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
            { label: 'Created At', value: this.formatDate((source as any).createdAt) },
            { label: 'Updated At', value: this.formatDate((source as any).updatedAt) },
          ],
        };
        break;

      default:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: this.truncateTo20Ch(source.localPath) || '-' },
          ],
          rightColumn: [
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
          ],
        };
    }
  }

  buildColumns(source: FileSource): void {
    const sourceTypeDisplay = this.getSourceTypeDisplay(source.sourceType);

    this.leftColumnFields = [
      { label: 'Source Type', value: sourceTypeDisplay },
      { label: 'Hostname', value: source.hostname || '-' },
    ];

    this.rightColumnFields = [
      { label: 'Port', value: source.port?.toString() || '-' },
      { label: 'Username/Email', value: source.username || '-' },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_FILE_SOURCE,
        onClick: () => this.editSourceLocation(this.fileSource.id),
      },
    ];
  }

  buildTabs(fileConfigs: any[]): void {
    // this.scheduler is now an array (result.data[]) or null
    const schedulerRows = (this.scheduler ?? []).map((s: any) => ({
      id: s.id,
      scheduleType: s.scheduleType ?? '-',
      fileName: s.fileName ?? '-',
      glMaintenanceName: s.glMaintenanceName ?? '-',
      frequency: s.frequency ?? '-',
      inputTime: s.inputTime ?? '-',
      customRegex: s.customRegex || '-',
      enabled: s.enabled,
    }));

    this.tabs = [
      {
        label: 'File Configurations',
        icon: 'gl_icon.svg',
        data: fileConfigs,
        columns: [
          { label: 'File Name', field: 'fileName' },
          { label: 'File Type', field: 'fileType' },
          { label: 'Source Type', field: 'sourceType' },
          { label: 'GL Account', field: 'glMaintenanceName' },
          { label: 'GL Number', field: 'glMaintenanceNumber' },
          { label: 'GL Status', field: 'status', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_FILE_CONFIGURATION,
            onClick: (row: any) =>
              this.router.navigate([
                '/admin/configurations/file-configs/view',
                row.id,
              ]),
          },
        ],
      },
      {
        label: 'Upload Scheduler',
        icon: 'scheduler_icon.svg',
        data: schedulerRows,
        columns: [
          { label: 'File Name', field: 'fileName' },
          { label: 'Source Type', field: 'scheduleType' },
          { label: 'GL Account', field: 'glMaintenanceName' },
          { label: 'Frequency', field: 'frequency' },
          { label: 'Upload Time', field: 'inputTime' },
          { label: 'Custom Regex', field: 'customRegex' },
          { label: 'Status', field: 'enabled', type: 'badge' },
        ],
        actions: [
          {
            label: 'Edit Schedule',
            icon: 'edit',
            permission: this.permissionsReference.EDIT_FILE_SCHEDULER,
            onClick: (row: any) => this.openSchedulerDialog(row.id),
          },
        ],
      },
    ];
  }

  openSchedulerDialog(existingSchedulerId?: number): void {
    const data: SchedulerConfigDialogData = {
      sourceLocationId: this.fileSource.id,
      sourceType: this.fileSource.sourceType,
      reconFileConfigName: this.fileSource.reconFileConfig?.fileName,
      existingSchedulerId,
    };

    const ref = this.dialog.open(SchedulerConfigDialogComponent, {
      width: '480px',
      maxWidth: '95vw',
      disableClose: false,
      panelClass: 'scheduler-config-dialog-panel',
      data,
    });

    ref.afterClosed().subscribe((result) => {
      if (result?.saved) {
        this.loadSourceLocationDetails(this.fileSource.id);
      }
    });
  }

  private getSourceTypeDisplay(sourceType: SourceType): string {
    const displayMap: { [key in SourceType]: string } = {
      [SourceType.EMAIL]: 'Email',
      [SourceType.SFTP]: 'SFTP',
      [SourceType.API]: 'API',
      [SourceType.DATABASE]: 'Database',
    };
    return displayMap[sourceType] || sourceType;
  }

  editSourceLocation(id: number): void {
    this.router.navigate(['/admin/configurations/src-location/file-sources/add', id], {
      state: {
        function_type: 'EDIT',
        data: this.fileSource,
      },
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}