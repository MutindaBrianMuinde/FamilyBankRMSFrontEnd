import { Component, Inject, OnInit, ViewChild } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, takeUntil } from 'rxjs';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { FileConfiguration } from '../file-configs.component';

@Component({
  standalone: false,
  selector: 'app-view-file-configs',
  templateUrl: './view-file-configs.component.html',
  styleUrls: ['./view-file-configs.component.sass']
})
export class ViewFileConfigsComponent implements OnInit {
  private destroy$ = new Subject<void>();

  fileConfig!: any;
  loading = true;

  headerTitle = 'File Configuration Details';
  headerSubtitle = 'View configuration for this file';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private fileConfigService: ConfigshandlerService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadFileConfig(id);
    }
  }

  loadFileConfig(id: number): void {
    this.fileConfigService
      .getFileConfigurationByGlId(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          // API might return a single object or array
          this.fileConfig = Array.isArray(res) ? res[0] : res;
          this.buildView(this.fileConfig);
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load File Configuration');
          this.loading = false;
        }
      });
  }

  buildView(data: any): void {
    this.leftColumnFields = [
      { label: 'File Name', value: data.fileName },
      { label: 'GL Account', value: data.glMaintenanceName },
       { label: 'File Type', value: data.fileType },
    ];

    this.rightColumnFields = [
      { label: 'Source Type', value: data.sourceType },
      { label: 'Extension', value: data.fileExtension },
      { label: 'Date Format', value: data.fileDateFormat },
    ];

    // Actions
    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        onClick: () => this.editFileConfiguration(this.fileConfig)
      }
    ];

    // Tabs: Source Locations
    this.tabs = [
      {
        label: 'Source Locations',
        icon: 'source_icon.svg',
        data: data.sourceLocations ?? [], // expects array of source locations
        columns: [
          { label: 'Location Name', field: 'name' },
          { label: 'Path / URL', field: 'path' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'Edit',
            icon: 'edit',
            onClick: (row: any) => this.editSourceLocation(row)
          }
        ]
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/configurations/file-configs']);
  }

  editFileConfig(): void {
    this.router.navigate([
      '/admin/configurations/file-configs/edit',
      this.fileConfig.id
    ]);
  }

  editFileConfiguration(row: FileConfiguration): void {
    this.router.navigate(
      ['/admin/configurations/file-configs/create-config'],
      {
        queryParams: { id: row.id, mode: 'edit' }
      }
    );
  }

  editSourceLocation(row: any): void {
    this.router.navigate([
      '/admin/configurations/source-locations/edit',
      row.id
    ]);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
