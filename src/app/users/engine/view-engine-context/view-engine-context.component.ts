import { Component, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject, takeUntil } from 'rxjs';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-engine-context',
  standalone: false,
  templateUrl: './view-engine-context.component.html',
  styleUrl: './view-engine-context.component.sass',
})
export class ViewEngineContextComponent {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  loading = true;

  page = 0;
  size = 1000;
  sortBy = "id";
  direction = "desc";

  engine!: any;
  isLoading = true;
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  modules: any[] = [];
  tabs: ViewTab<any>[] = [];
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];

  headerTitle = 'Engine Context Details';
  headerSubtitle = 'View engine configuration';

  engineFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService
  ) { }

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      const id = Number(idParam);
      this.loadEngineDetails(id);
    }
  }

  loadEngineDetails(id: number): void {
    this.loading = true;

    forkJoin({
      engine: this.configService.getEngineContextById(id),
      module: this.configService.getAllModuleTypes(),
    }).pipe(takeUntil(this.subject))
      .subscribe({
        next: ({ engine, module }) => {
          this.engine = engine;

          this.engineFeatures = {
            leftColumn: [
              { label: 'Description', value: engine.description },
              { label: 'Operartion Value', value: engine.operationValue },
            ],
            rightColumn: [
              { label: 'Has Value Streaming', value: engine.engageValueStreaming ? 'True' : 'False' },
              { label: 'Has Multi-Pairer Resolution', value: engine.engageMultiPairerResolution ? 'True' : 'False' },
              { label: 'Is Controlled GL', value: engine.isControlledGl ? 'True' : 'False' },

            ]
          };

          this.modules = (module ?? []).filter(
            (modules: any) => modules.moduleName === engine.moduleTypeName
          );

          this.buildColumns(engine);
          this.buildTabs(this.modules);

          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load engine data: ' + err.message);
          this.loading = false;
        }
      });
  }

  buildColumns(engine: any): void {
    this.leftColumnFields = [
      { label: 'Module Name', value: engine.moduleTypeName },
      { label: 'Source Type', value: engine.sourceType },
    ];

    this.rightColumnFields = [
      { label: 'Column Name', value: engine.columnName },
      { label: 'Operation', value: engine.operation },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_ENGINE_CONTEXT,
        onClick: () => this.editEngine(this.engine.id)
      }
    ];
  }

  buildTabs(modules: any[]): void {
    this.tabs = [
      {
        label: 'Modules',
        icon: 'modules_icon.svg',
        data: modules,
        columns: [
          { label: 'Module Name', field: 'moduleName' },
          { label: 'Process Type', field: 'processType' },
          { label: 'Recon Type', field: 'reconType' },
          { label: 'Status', field: 'status', type: 'badge' },
        ],
          actions: [
          {
            label: 'View',
            icon: 'visibility',
            permission: this.permissionsReference.VIEW_MODULE_TYPE,
            onClick: (row: any) => this.router.navigate(["/admin/configurations/module-types/view", row.id]),
          }
        ]
      }
    ];
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }

  editEngine(engineId: number): void {
    this.router.navigate(['/users/engine-context/edit', engineId]);
  }

  back(): void {
    this.router.navigate(['/users/engine-context']);
  }
}