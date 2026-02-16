import { Component, Inject, OnInit, ViewChild } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ReconService } from '../../../recon-status/recon.service';
import { Rows } from 'lucide-angular';

@Component({
  selector: 'app-view-gl-maintenance',
  standalone: false,
  templateUrl: './view-gl-maintenance.component.html',
  styleUrls: ['./view-gl-maintenance.component.sass']
})
export class ViewGlMaintenanceComponent implements OnInit {
  private destroy$ = new Subject<void>();

  glAccount!: any;
  loading = true;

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
    private reconService: ReconService,
    private snackbar: SnackbarService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (id) {
      this.loadGlAccount(id);
    }
  }

  loadGlAccount(id: number): void {
    this.loading = true;
    const moduleTypeId = this.route.snapshot.queryParamMap.get('moduleTypeId');

    forkJoin({
      gl: this.glService.getGLAccountById(id),
      files: this.glService.getFileConfigurationByGlId(id),
      recons: this.reconService.getReconsByModuleType(0, 100, Number(moduleTypeId))
    })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: ({ gl, files, recons }) => {
          this.glAccount = gl;
          this.buildView(gl, files, recons, id);
          this.loading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load GL details');
          this.loading = false;
        }
      });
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
        data: data.rollbacks ?? [],
        columns: [
          { label: 'Rollback Date', field: 'rollbackDate' },
          { label: 'Reason', field: 'reason' },
          { label: 'Status', field: 'status', type: 'badge' },
        ]
      }
    ];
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

  downloadFile(file: any): void {
    console.log('Download', file);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
