import { Component, ViewChild } from '@angular/core';
import { AddMatchingConfigurationComponent } from '../add-matching-configuration/add-matching-configuration.component';
import { finalize, Subject, takeUntil } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { MatchingConfigurationsService } from '../matching-configurations.service';
import { ConfigshandlerService } from '../glconfigs/services/configshandler.service';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-matching-configuration',
  standalone: false,
  templateUrl: './view-matching-configuration.component.html',
  styleUrl: './view-matching-configuration.component.sass'
})
export class ViewMatchingConfigurationComponent {
  protected readonly permissionsReference = PermissionsReference;
  private subject = new Subject<void>();
  matchingConfig: any;
  loading = true;

  headerTitle = 'Matching Configuration Details';
  headerSubtitle = 'View matching configuration';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  glAccounts: any[] = [];
  moduleTypes: any[] = [];
  moduleName: any = '';
  loadingGLAccounts = false;
  private destroy$ = new Subject<void>();

  moduleTypesMap: Record<number, string> = {};
  glMap: Record<number, string> = {};
  isLoading = true;
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "desc";

  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private matchingService: MatchingConfigurationsService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
  ) { }

  // ngOnInit(): void {
  //   this.getModules();
  //   this.loadGLAccounts();
  //   const idParam = this.route.snapshot.paramMap.get('id');
  //   if (idParam) this.loadMatchingConfig(Number(idParam));
  // }

  ngOnInit(): void {
  const idParam = this.route.snapshot.paramMap.get('id');

  this.getModules(() => {
    this.loadGLAccounts();
    if (idParam) {
      this.loadMatchingConfig(Number(idParam));
    }
  });
}

  loadMatchingConfig(id: number): void {
    this.loading = true;
    this.matchingService.getById(id)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          this.matchingConfig = res;
          this.buildView(res);
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load matching config: ' + err.message);
          this.loading = false;
        }
      });
  }

  getModules(callback?: () => void): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {

        this.moduleTypes = res || [];

          this.moduleTypesMap = this.moduleTypes.reduce((acc: any, module: any) => {
            acc[module.id] = module.moduleName;
            return acc;
          }, {});

          console.log("moduleTypes:", this.moduleTypes);
          console.log("moduleTypesMap:", this.moduleTypesMap);

          this.isLoading = false;

          if (callback) callback();
        },
        error: (err) => {
          this.snackbar.alertError("Failed to load Module Types: " + err.message);
          this.isLoading = false;
        },
      });
  }

  private loadGLAccounts(): void {
    this.loadingGLAccounts = true;
    this.configService.getAllGLAccounts()
      .pipe(
        finalize(() => (this.loadingGLAccounts = false)),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response) => {
          const data = response.result?.data || response;
          this.glAccounts = Array.isArray(data)
            ? data.map((item: any) => ({
              id: item.id,
              name: item.glName,
              code: item.glNumber,
            }))
            : [];

          this.glMap = this.glAccounts.reduce((acc: any, gl: any) => {
            acc[gl.id] = gl.name;
            return acc;
          }, {});
        },
        error: (err) => {
          console.error("Error loading GL accounts:", err);
          this.snackbar.alertError("Failed to load GL accounts:" + err.message);
        },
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
        return `${year}-${month}-${day}`;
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

  buildView(data: any): void {
    this.moduleName = this.moduleTypesMap[data.moduleTypeId] || `ID: ${data.moduleTypeId}`;

    this.leftColumnFields = [
      { label: 'Module Type', value: this.moduleName },
      { label: 'Status', value: data.status ? 'Active' : 'Inactive' }
    ];

    this.rightColumnFields = [
      { label: 'Created By', value: data.createdBy },
      { label: 'Created On', value: this.formatReconDateTime(data.createdAt) },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        permission: this.permissionsReference.EDIT_MATCHING_CONFIGURATION,
        onClick: () => this.editMatchingConfig()
      }
    ];

    const flattenedCharges = (data.chargeIdentifiers || []).map(charge => ({
      ...charge,
      glName: this.glMap[charge.glMaintenanceId] || `ID: ${charge.glMaintenanceId}`,
      conditionColumn: charge.conditions?.column || '',
      conditionOperator: charge.conditions?.operator || '',
      conditionValue: charge.conditions?.value || ''
    }));

    const duplicateKeyMappings = (
      data.duplicateKeyResponseDTO?.sourceColumns || []
    ).map((sourceCol: string, index: number) => ({
      sourceColumn: sourceCol,
      destinationColumn:
        data.duplicateKeyResponseDTO?.destinationColumns?.[index] || ''
    }));

    this.tabs = [
      {
        label: 'Pair Identifiers',
        icon: 'gl_icon.svg',
        data: data.pairIdentifiers || [],
        columns: [
          { label: 'Source Column', field: 'sourceColumn' },
          { label: 'Destination Column', field: 'destinationColumn' },
          { label: 'Operator', field: 'operator' },
          { label: 'Value', field: 'value' },
          { label: 'Status', field: 'status', type: 'badge' },
        ]
      },
      {
        label: 'Matching Rules',
        icon: 'rules_icon.svg',
        data: data.rules || [],
        columns: [
          { label: 'Rule Name', field: 'matchingRuleName' },
          { label: 'Source Column', field: 'sourceColumn' },
          { label: 'Destination Column', field: 'destinationColumn' },
          { label: 'Operator', field: 'operator' },
          { label: 'Tolerance', field: 'tolerance' },
          { label: 'Priority', field: 'priority' },
          { label: 'Status', field: 'status', type: 'badge' },
        ]
      },
      {
        label: 'Duplicate Keys',
        icon: 'duplicate_icon.svg',
        data: duplicateKeyMappings,
        columns: [
          { label: 'Source Column', field: 'sourceColumn' },
          { label: 'Destination Column', field: 'destinationColumn' }
        ]
      },
      {
        label: 'Charges',
        icon: 'charge_icon.svg',
        data: flattenedCharges,
        columns: [
          { label: 'GL Account', field: 'glName' },
          { label: 'Source Type', field: 'sourceType' },
          { label: 'Identification Type', field: 'identificationType' },
          { label: 'Column', field: 'conditionColumn' },
          { label: 'Operator', field: 'conditionOperator' },
          { label: 'Value', field: 'conditionValue' },
        ]
      }
    ];
  }

  editMatchingConfig(): void {
    if (!this.matchingConfig) return;

    this.router.navigate([
      '/admin/configurations/matching-configurations/edit',
      this.matchingConfig.id
    ]);
  }

  back(): void {
    this.router.navigate(['/admin/configurations/matching-configurations']);
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}