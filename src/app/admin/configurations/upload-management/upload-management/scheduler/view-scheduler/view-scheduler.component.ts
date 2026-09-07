import { Component, Inject, OnInit, ViewChild, OnDestroy } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  standalone: false,
  selector: 'app-view-scheduler',
  templateUrl: './view-scheduler.component.html',
  styleUrl: './view-scheduler.component.sass'
})
export class ViewSchedulerComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  scheduler!: any;
  loading = true;

  headerTitle = 'Scheduler Details';
  headerSubtitle = 'View configuration for this scheduler';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];
  isLoading = false;

  sourceLocations: any[] = [];
  fileSources: any[] = [];

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadScheduler(id);
    }
  }

  loadScheduler(id: number): void {
    this.loading = true;
    this.configService
      .getSchedulerConfigById(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          this.scheduler = res.result || res;
          console.log('Loaded scheduler:', this.scheduler);
          this.buildView(this.scheduler);
          this.getFileSources();
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load Scheduler');
          this.loading = false;
        }
      });
  }

  getFileSources(): void {
    this.isLoading = true;

    this.configService.getAllFileSourcesForDropdown().subscribe({
      next: (res: any) => {
        const rawData = (res.result?.data || res.data || res) || [];

        this.fileSources = rawData.map((item: any) => ({
          ...item,
          id: Number(item.id),
          reconFileConfigName: item.reconFileConfig?.fileName ?? 'N/A',
        }));

        // Find matching source location
        const matchingSource = this.fileSources.find((item: any) => item.id === this.scheduler.sourceLocationId);
        this.sourceLocations = matchingSource ? [matchingSource] : [];

        const sourceTab = this.tabs.find(tab => tab.label === 'Source Location');
        if (sourceTab) {
          sourceTab.data = this.sourceLocations;
          if (this.viewDetailsComponent.activeTabIndex === this.tabs.indexOf(sourceTab)) {
            this.viewDetailsComponent.applyFilter();
          }
        }

        this.isLoading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load Source Locations: ' + err.message);
        this.isLoading = false;
      }
    });
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      // { label: 'File Name', value: data.fileName || 'N/A' },
      { label: 'Schedule Type', value: data.scheduleType || 'N/A' },
      { label: 'Frequency', value: data.frequency || 'N/A' },
    ];

    this.rightColumnFields = [
      { label: 'Input Time', value: data.inputTime || 'N/A' },
      // { label: 'Custom Regex', value: data.customRegex || 'N/A' },
      { label: 'Status', value: data.enabled ? 'Active' : 'Inactive', type: 'badge' },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        // permission: PermissionsReference.EDIT_FILE_CONFIGURATION,
        onClick: () => this.editScheduler(data)
      }
    ];

    this.tabs = [
      {
        label: 'Source Location',
        icon: 'files_icon.svg',
        data: this.sourceLocations ?? [],
        columns: [
          { label: 'Source ID', field: 'id' },
          { label: 'Source Type', field: 'sourceType' },
          { label: 'File Name', field: 'reconFileConfigName' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: PermissionsReference.VIEW_FILE_SOURCE,
            onClick: (row: any) => this.viewSource(row)
          }
        ]
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/upload-management/scheduler']);
  }

  editScheduler(data: any): void {
    this.router.navigate(['/admin/configurations/upload-management/scheduler/edit', data.id]);
  }

  viewSource(row: any): void {
    this.router.navigate(['/admin/configurations/upload-management/file-sources/view', row.id]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}

