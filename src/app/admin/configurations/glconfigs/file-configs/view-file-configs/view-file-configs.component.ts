import { Component, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { FileConfiguration } from '../file-configs.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  standalone: false,
  selector: 'app-view-file-configs',
  templateUrl: './view-file-configs.component.html',
  styleUrls: ['./view-file-configs.component.sass']
})
export class ViewFileConfigsComponent implements OnInit {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  fileConfig!: any;
  loading = true;

  headerTitle = 'File Configuration Details';
  headerSubtitle = 'View configuration for this file';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];
  isLoading = false;

  sourceLocations: any[] = [];

  currentPage = 0;
  pageSize = 1000;
  sortBy = "id";
  sortDirection = "desc";

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fileConfigService: ConfigshandlerService,
    private snackbar: NotificationToastService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadFileConfig(id);
    }
  }

  loadFileConfig(id: number): void {
    this.loading = true;
    this.fileConfigService
      .getFileConfigurationById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.fileConfig = Array.isArray(res) ? res[0] : res;
          this.buildView(this.fileConfig);
          this.getSourceLocations(); 
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load File Configuration');
          this.loading = false;
        }
      });
  }

  getSourceLocations(): void {
    this.isLoading = true;

    this.fileConfigService.getAllFileSources(this.currentPage, this.pageSize, this.sortBy, this.sortDirection).subscribe({
      next: (res: any) => {
        const rawData = res.result?.data || [];

        this.sourceLocations = rawData
          .filter((item: any) =>
            item.reconFileConfig?.id === this.fileConfig.id
          )
          .map((item: any) => ({
            id: item.id,
            locationName: item.reconFileConfig?.fileName ?? 'N/A',
            path:
              item.localPath ||
              item.remotePath ||
              item.hostname ||
              'N/A',
            sourceType: item.sourceType ?? 'N/A',
            status: item.status
          }));

        const sourceTab = this.tabs.find(
          tab => tab.label === 'Source Locations'
        );

        if (sourceTab) {
          sourceTab.data = this.sourceLocations;

          if (
            this.viewDetailsComponent.activeTabIndex ===
            this.tabs.indexOf(sourceTab)
          ) {
            this.viewDetailsComponent.applyFilter();
          }
        }

        this.isLoading = false;
      },
      error: (err) => {
        this.snackbar.alertError(
          'Failed to load Source Locations: ' + err.message
        );
        this.isLoading = false;
      }
    });
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'File Name', value: data.fileName },
      { label: 'GL Account', value: data.glMaintenanceName },
      { label: 'File Type', value: data.fileType },
      { label: 'File Contains Multiple Balances', value: data.multipleBalances ? 'Yes' : 'No' },
    ];

    this.rightColumnFields = [
      { label: 'Source Type', value: data.sourceType },
      { label: 'Extension', value: data.fileExtension },
      { label: 'File Contains Date', value: data.fileHasDate ? 'Yes' : 'No' },
      { label: 'Date Format', value: data.fileHasDate ? (data.fileDateFormat || 'N/A') : 'N/A' },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: PermissionsReference.EDIT_FILE_CONFIGURATION,
        onClick: () => this.editFileConfiguration(this.fileConfig)
      }
    ];

    this.tabs = [
      {
        label: 'Source Locations',
        icon: 'files_icon.svg',
        data: this.sourceLocations ?? [],
        columns: [
          { label: 'Source Type', field: 'sourceType' },
          { label: 'Path / URL', field: 'path' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_FILE_SOURCE,
            onClick: (row: any) => this.viewSourceLocation(row)
          }
        ]
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/file-configs']);
  }

  editFileConfiguration(row: FileConfiguration): void {
    this.router.navigate(
      ['/admin/configurations/file-configs/create-config'],
      { queryParams: { id: row.id, mode: 'edit' }}
    );
  }

  viewSourceLocation(row: any): void {
    this.router.navigate([
      '/admin/configurations/src-location/file-sources/view',
      row.id
    ]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}