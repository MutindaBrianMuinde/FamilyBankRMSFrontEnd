import { Component, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { MatchingConfigurationsService } from '../../../matching-configurations.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ReconService } from '../../../recon-status/recon.service';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

@Component({
  selector: 'app-view-module-types',
  templateUrl: './view-module-types.component.html',
  styleUrl: './view-module-types.component.sass',
  standalone: false,
})
export class ViewModuleTypesComponent {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  loading = true;

  page = 0;
  size = 100;
  sortBy = "id";
  direction = "desc";

  module!: any;
  isLoading = true;
  moduleTypes: any[] = [];
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  glAccounts: any[] = [];
  matchingRules: any[] = [];
  statusConditions: any[] = [];

  tabs: ViewTab<any>[] = [];
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];

  headerTitle = 'Module Details';
  headerSubtitle = 'View module configuration';

  moduleFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigshandlerService,
    private matchingService: MatchingConfigurationsService,
    private statusService: ReconService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog
  ) { }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      this.loadModuleDetails(id);
    }
  }

  loadModuleDetails(id: number): void {
    this.loading = true;

    forkJoin({
      module: this.configService.getModuleTypeById(id),
      gls: this.configService.getAllGLAccounts(),
      matching: this.matchingService.getAll(),
      statuses: this.statusService.getAllStatusConditions(0, 100, 'id', 'desc')
    }).pipe(takeUntil(this.subject))
      .subscribe({
        next: ({ module, gls, matching, statuses }) => {
          this.module = module;

          this.moduleFeatures = {
            leftColumn: [
              { label: 'Third Party Combined Files', value: module.isThirdPartyCombinedFiles ? 'True' : 'False' },
              { label: 'Core Combined Files', value: module.isCoreCombinedFiles ? 'True' : 'False' },
              { label: 'Many-to-Many Matching (Auto)', value: module.hasManyToManyMatching ? 'True' : 'False' },
              { label: 'Bypass-Normal-Matching', value: module.byPassNormalMatching ? 'True' : 'False' },
              { label: 'Many-to-Many (Manual)', value: module.hasManyToManyManualMatching ? 'True' : 'False' },
              { label: 'GL Number Match With Statement Account', value: module.glNumberMatchWithStatementAccount ? 'True' : 'False' },
              { label: 'Bridge File', value: module.postingFile ? 'True' : 'False'},
              { label: 'Auto Balance Matching', value: module.autoBalanceMatching ? 'True' : 'False' },
              { label: 'Disable Balance Carry Forward', value: module.skipBalanceCarryForward ? 'True' : 'False' },
            ],
            rightColumn: [
              { label: 'Has Source Balance', value: module.hasSourceBalance ? 'True' : 'False' },
              { label: 'Has Destination Balance', value: module.hasDestBalance ? 'True' : 'False' },
              { label: 'Variance Check', value: module.hasVarianceCheck ? 'True' : 'False' },
              { label: 'Auto Posting', value: module.autoPosting ? 'True' : 'False' },
              { label: 'Posting File', value: module.postingFile ? 'True' : 'False' },
              { label: 'Has Sessions', value: module.hasSessions ? 'True' : 'False' },
              { label: 'Auto Clean Duplicates', value: module.autoCleanDuplicates ? 'True' : 'False' },
              { label: 'Scan Core Files', value: module.scanCoreFiles ? 'True' : 'False' },
              { label: 'Credit Amortization', value: module.creditAmortizationEnabled ? 'True' : 'False' },
            ]
          };

          this.glAccounts = (gls?.result?.data ?? []).filter(
            (gl: any) => gl.moduleTypeId === module.id
          );

          this.matchingRules = (matching || [])
          .filter(config => config.moduleTypeId === module.id)
          .flatMap(config => (config.rules ?? []).map(rule => ({
            ...rule,
            matchingConfigName: config.matchingConfigName,
            matchingConfigId: config.id
          })));

          this.statusConditions = (statuses || []).filter(
            (status: any) => status.moduleTypeId === module.id
          );

          this.buildColumns(module);
          this.buildTabs(this.glAccounts, this.matchingRules, this.statusConditions);

          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load module data: ' + err.message);
          this.loading = false;
        }
      });
  }

  buildColumns(module: any): void {
    this.leftColumnFields = [
      { label: 'Module Name', value: module.moduleName },
      { label: 'Recon Type', value: module.reconType },
    ];

    this.rightColumnFields = [
      { label: 'Process Type', value: module.processType },
      { label: 'Subsidiary', value: module.subsidiaryName },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_MODULE_TYPE,
        onClick: () => this.editModuleType(this.module.id)
      },
      {
        label: 'Export',
        icon: 'file_download',
        permission: this.permissionsReference.EXPORT_MODULE_TYPE,
        onClick: () => this.exportModuleType(this.module.id)
      }
    ];
  }

  buildTabs(gls: any[], matching: any[], statuses: any[]): void {
    this.tabs = [
      {
        label: 'GL Accounts',
        icon: 'gl_icon.svg',
        data: gls,
        columns: [
          { label: 'Gl Account', field: 'glName' },
          { label: 'Gl Number', field: 'glNumber' },
          { label: 'Statement Account Number', field: 'statementAccountNumber' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_GL_MAINTENANCE,
            onClick: (row: any) => this.router.navigate([
              "/admin/configurations/gl-maintenance/view",
              row.id,
            ]),
          }
        ]
      },
      {
        label: 'Matching Rules',
        icon: 'matching_icon.svg',
        data: this.matchingRules,
        columns: [
          { label: 'Rule Name', field: 'matchingRuleName' },
          { label: 'Source Column', field: 'sourceColumn' },
          { label: 'Destination Column', field: 'destinationColumn' },
          { label: 'Operator', field: 'operator' },
          { label: 'Status', field: 'status', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_MATCHING_CONFIGURATION,
            onClick: (row: any) => this.router.navigate([
              "/admin/configurations/matching-configurations/view",
              row.matchingConfigId,
            ]),
          }
        ]
      },
      {
        label: 'Status Classifications',
        icon: 'status_icon.svg',
        data: this.statusConditions,
        columns: [
          { label: 'Status Name', field: 'statusName' },
          { label: 'Priority', field: 'priority' },
          { label: 'Description', field: 'reason' },
          { label: 'Status', field: 'isActive', type: 'badge' }
        ],
        actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_STATUS_CLASSIFICATION,
            onClick: (row: any) => this.router.navigate([
              "/admin/configurations/recon-status/recon-configurations/view",
              row.id,
            ]),
          }
        ]
      }
    ];
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }

  editModuleType(moduleTypeId: number): void {
    // Navigate to the existing edit route for module types
    this.router.navigate([
      '/admin/configurations/module-types/edit',
      moduleTypeId
    ]);
  }

  exportModuleType(moduleTypeId: number): void {
    this.configService.exportModuleType(moduleTypeId).pipe(takeUntil(this.subject)).subscribe({
      next: (response: any) => {
        const payload = response?.entity ?? response ?? {};
        const moduleName = (payload?.export_meta?.module_name ?? this.module?.moduleName ?? 'module')
          .toString()
          .trim()
          .replace(/\s+/g, '_');
        const fileName = `${moduleName}_full_export.json`;
        const content = JSON.stringify(payload, null, 2);
        const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = fileName;
        anchor.click();
        window.URL.revokeObjectURL(url);
        this.snackbar.alertSuccess('Module export downloaded successfully');
      },
      error: (err) => {
        const message = err?.error?.message || err?.message || 'Failed to export module';
        this.snackbar.alertError(message);
      }
    });
  }

  confirmHardDeleteModuleType(): void {
    const moduleName = this.module?.moduleName || 'this module';
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'Hard Delete Module Type',
        message: `Are you sure you want to hard delete "${moduleName}" and all related configuration records? This action is permanent and cannot be undone.`,
        confirmText: 'Hard Delete',
        cancelText: 'Cancel',
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (!result) return;
      this.hardDeleteModuleType();
    });
  }

  private hardDeleteModuleType(): void {
    const moduleTypeId = this.module?.id;
    if (!moduleTypeId) {
      this.snackbar.alertError('Module type id is missing');
      return;
    }

    this.configService.hardDeleteModuleType(moduleTypeId).pipe(takeUntil(this.subject)).subscribe({
      next: () => {
        this.snackbar.alertSuccess(`Module type "${this.module?.moduleName}" hard deleted successfully`);
        this.router.navigate(['/admin/configurations/module-types']);
      },
      error: (err) => {
        const message = err?.error?.message || err?.message || 'Failed to hard delete module type';
        this.snackbar.alertError(message);
      }
    });
  }

  viewGlAccount(): void {
    this.router.navigate([
      '/admin/configurations/gl-maintenance/view',
    ]);
  }
}