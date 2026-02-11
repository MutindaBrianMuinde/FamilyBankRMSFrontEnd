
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
          this.fileSource = fileSource;
          this.allFileConfigurations = allFileConfigs?.result?.data || allFileConfigs || [];

          // Filter file configurations that match this source's reconFileConfig
          this.fileConfigurations = this.getRelatedFileConfigurations();

          this.buildSourceFeatures(fileSource);
          this.buildColumns(fileSource);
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

    // Get the GL Account from the current file source's config
    const glAccountId = this.fileSource.reconFileConfig.glMaintenance?.id;
    
    if (!glAccountId) {
      return [this.fileSource.reconFileConfig];
    }

    // Find all file configurations that belong to the same GL Account
    return this.allFileConfigurations.filter(
      (config) => config.glMaintenance?.id === glAccountId
    );
  }

  // Helper method to get nested field value safely
  private getNestedValue(obj: any, path: string): any {
    return path.split('.').reduce((current, prop) => current?.[prop], obj);
  }

  buildSourceFeatures(source: FileSource): void {
    const sourceType = source.sourceType;

    // Common features for all source types
    const commonLeft = [
      { label: 'Source Type', value: sourceType },
      { label: 'Local Path', value: source.localPath || '-' },
    ];

    const commonRight = [
      { label: 'Status', value: source.status ? 'Active' : 'Inactive' },
      { label: 'Created By', value: source.createdBy || '-' },
      { label: 'Updated By', value: source.updatedBy || '-' },
    ];

    // Source-specific features
    switch (sourceType) {
      case SourceType.SFTP:
        this.sourceFeatures = {
          leftColumn: [
            ...commonLeft,
            { label: 'Remote Path', value: source.remotePath || '-' },
            { label: 'Hostname', value: source.hostname || '-' },
          ],
          rightColumn: [
            ...commonRight,
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Username', value: source.username || '-' },
          ],
        };
        break;

      case SourceType.EMAIL:
        this.sourceFeatures = {
          leftColumn: [
            ...commonLeft,
            { label: 'Email Server', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
          ],
          rightColumn: [
            ...commonRight,
            { label: 'Email Address', value: source.username || '-' },
          ],
        };
        break;

      case SourceType.DATABASE:
        this.sourceFeatures = {
          leftColumn: [
            ...commonLeft,
            { label: 'Remote Path', value: source.remotePath || '-' },
            { label: 'Database Type', value: source.databaseType || '-' },
            { label: 'Database Name', value: source.databaseName || '-' },
          ],
          rightColumn: [
            ...commonRight,
            { label: 'Hostname', value: source.hostname || '-' },
            { label: 'Port', value: source.port?.toString() || '-' },
            { label: 'Auth Database', value: source.authDatabase || '-' },
          ],
        };
        break;

      case SourceType.API:
        this.sourceFeatures = {
          leftColumn: [
            ...commonLeft,
            { label: 'Remote Path (Endpoint)', value: source.remotePath || '-' },
            { label: 'Hostname', value: source.hostname || '-' },
          ],
          rightColumn: [
            ...commonRight,
            { label: 'Port', value: source.port?.toString() || '-' },
          ],
        };
        break;

      default:
        this.sourceFeatures = {
          leftColumn: commonLeft,
          rightColumn: commonRight,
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
    this.tabs = [
      {
        label: 'File Configurations',
        icon: 'gl_icon.svg',
        data: fileConfigs,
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
                '/admin/configurations/gl-maintenance/view',
                row.glMaintenance?.id,
              ]),
          },
        ],
      },
      {
        label: 'Connection Details',
        icon: 'status_icon.svg',
        data: this.buildConnectionDetailsData(),
        columns: [
          { label: 'Property', field: 'property' },
          { label: 'Value', field: 'value' },
        ],
        actions: [],
      },
    ];
  }

  private buildConnectionDetailsData(): any[] {
    const source = this.fileSource;
    const details: any[] = [];

    // Always include these
    details.push(
      { property: 'Local Path', value: source.localPath || '-' },
      { property: 'Hostname', value: source.hostname || '-' },
      { property: 'Port', value: source.port?.toString() || '-' },
      { property: 'Username', value: source.username || '-' }
    );

    // Conditionally add based on source type
    if (source.remotePath) {
      details.push({ property: 'Remote Path', value: source.remotePath });
    }

    if (source.databaseType) {
      details.push({ property: 'Database Type', value: source.databaseType });
    }

    if (source.databaseName) {
      details.push({ property: 'Database Name', value: source.databaseName });
    }

    if (source.authDatabase) {
      details.push({ property: 'Auth Database', value: source.authDatabase });
    }

    details.push(
      { property: 'Created By', value: source.createdBy || '-' },
      { property: 'Updated By', value: source.updatedBy || '-' }
    );

    if (source.createdDate) {
      details.push({ property: 'Created Date', value: source.createdDate });
    }

    if (source.updatedDate) {
      details.push({ property: 'Updated Date', value: source.updatedDate });
    }

    return details;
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
    this.router.navigate(['/admin/configurations/src-location/edit', id], {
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

