
import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ConfigshandlerService } from '../../../glconfigs/services/configshandler.service';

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

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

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
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ fileSource, allFileConfigs }) => {
          // Handle nested result structure from API
          this.fileSource = fileSource.result || fileSource;
          
          // Extract data from nested structure
          const configsData = allFileConfigs?.result?.data || allFileConfigs?.data || allFileConfigs || [];
          this.allFileConfigurations = configsData;

          // Filter file configurations that match this source's GL Account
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
    if (!this.fileSource.reconFileConfig) {
      return [];
    }

    // Get the GL Account ID from the current source's reconFileConfig
    const glAccountId = this.fileSource.reconFileConfig.glMaintenance?.id;
    
    if (!glAccountId) {
      return [this.fileSource.reconFileConfig];
    }

    // Find all file configurations that belong to the same GL Account
    // API response has flat structure: glMaintenanceId instead of nested glMaintenance.id
    return this.allFileConfigurations.filter(
      (config) => config.glMaintenanceId === glAccountId || config.glMaintenance?.id === glAccountId
    );
  }

  // Helper method to get nested field value safely
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, prop) => current?.[prop], obj);
  }

  private truncateTo20Ch(value?: string): string {
    if (!value) return '-';
    return value.length > 60 ? value.substring(0, 60) + '...' : value;
  }

  buildSourceFeatures(source: FileSource): void {
    const sourceType = source.sourceType;

    // Helper to format date array to string
    const formatDate = (dateArray: any): string => {
      if (!dateArray || !Array.isArray(dateArray)) return '-';
      // dateArray format: [year, month, day, hour, minute, second, nanosecond]
      const [year, month, day, hour, minute, second] = dateArray;
      return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    };

    // Source-specific features with all connection details distributed evenly
    switch (sourceType) {
      case SourceType.SFTP:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: this.truncateTo20Ch(source.localPath) || '-' },
            { label: 'Remote Path', value: this.truncateTo20Ch(source.remotePath) || '-' },
            { label: 'Hostname', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Username', value: source.username || '-' },
          ],
          rightColumn: [
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
            { label: 'Created At', value: formatDate((source as any).createdAt) },
            { label: 'Updated At', value: formatDate((source as any).updatedAt) },
          ],
        };
        break;

      case SourceType.EMAIL:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: source.localPath || '-' },
            { label: 'Email Server', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Email Address', value: source.username || '-' },
          ],
          rightColumn: [
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
            { label: 'Created At', value: formatDate((source as any).createdAt) },
            { label: 'Updated At', value: formatDate((source as any).updatedAt) },
          ],
        };
        break;

      case SourceType.DATABASE:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: source.localPath || '-' },
            { label: 'Remote Path', value: source.remotePath || '-' },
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
            { label: 'Local Path', value: source.localPath || '-' },
            { label: 'Remote Path (Endpoint)', value: source.remotePath || '-' },
            { label: 'Hostname', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
          ],
          rightColumn: [
            { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
            { label: 'Created By', value: source.createdBy || '-' },
            { label: 'Updated By', value: source.updatedBy || '-' },
            { label: 'Created At', value: formatDate((source as any).createdAt) },
            { label: 'Updated At', value: formatDate((source as any).updatedAt) },
          ],
        };
        break;

      default:
        this.sourceFeatures = {
          leftColumn: [
            { label: 'Source Type', value: sourceType },
            { label: 'Local Path', value: source.localPath || '-' },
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
        onClick: () => this.editSourceLocation(this.fileSource.id),
      },
    ];
  }

  buildTabs(fileConfigs: any[]): void {
    // Transform file configs to match the display structure
    const transformedConfigs = fileConfigs.map(config => ({
      ...config,
      // Add nested structure for compatibility with table rendering
      glMaintenance: {
        id: config.glMaintenanceId,
        glName: config.glMaintenanceName,
        glNumber: config.glMaintenanceNumber,
        status: config.status
      }
    }));

    this.tabs = [
      {
        label: 'File Configurations',
        icon: 'gl_icon.svg',
        data: transformedConfigs,
        columns: [
          { label: 'File Name', field: 'fileName' },
          { label: 'File Type', field: 'fileType' },
          { label: 'Source Type', field: 'sourceType' },
          { label: 'GL Account', field: 'glMaintenance.glName' },
          { label: 'GL Number', field: 'glMaintenance.glNumber' },
          { label: 'Status', field: 'glMaintenance.status', type: 'badge' },
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            onClick: (row: any) =>
              this.router.navigate([
                "/admin/configurations/file-configs/view",
                row.id,
              ]),
          },
        ],
      },
    ];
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