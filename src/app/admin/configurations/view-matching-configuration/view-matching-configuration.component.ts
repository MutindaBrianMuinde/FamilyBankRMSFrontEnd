import { Component, ViewChild } from '@angular/core';
import { AddMatchingConfigurationComponent } from '../add-matching-configuration/add-matching-configuration.component';
import { finalize, forkJoin, Subject, takeUntil } from 'rxjs';
import { MatDialog } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ActivatedRoute, Router } from '@angular/router';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { MatchingConfigurationsService } from '../matching-configurations.service';
import { ConfigshandlerService } from '../glconfigs/services/configshandler.service';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';

@Component({
  selector: 'app-view-matching-configuration',
  standalone: false,
  templateUrl: './view-matching-configuration.component.html',
  styleUrl: './view-matching-configuration.component.sass'
})
export class ViewMatchingConfigurationComponent {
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
  loadingGLAccounts = false;
  private destroy$ = new Subject<void>();

  moduleTypesMap: Record<number, string> = {};
  glMap: Record<number, string> = {};
  isLoading = true;
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";

  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private matchingService: MatchingConfigurationsService,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private configService: ConfigshandlerService,
  ) { }

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.loading = true;
    const idParam = this.route.snapshot.paramMap.get('id');
    
    if (idParam) {
      // Load both module types and matching config in parallel
      forkJoin({
        modules: this.configService.getAllModuleTypes(this.page, this.size, this.sortBy, this.direction),
        matchingConfig: this.matchingService.getById(Number(idParam))
      })
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (results) => {
          // Process modules
          this.moduleTypes = results.modules || [];
          this.moduleTypesMap = this.moduleTypes.reduce((acc, module) => {
            acc[module.id] = module.moduleName;
            return acc;
          }, {} as Record<number, string>);

          this.dataSource = new MatTableDataSource(this.moduleTypes);
          this.dataSource.paginator = this.paginator;
          this.dataSource.sort = this.sort;

          // Process matching config
          this.matchingConfig = results.matchingConfig;
          
          // Now build the view with both data sets available
          this.buildView(this.matchingConfig);
          this.loading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load data: ' + err.message);
          this.loading = false;
        }
      });

      // Load GL accounts separately
      this.loadGLAccounts();
    }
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

          // ✅ Build the GL map
          this.glMap = this.glAccounts.reduce((acc, gl) => {
            acc[gl.id] = gl.name;
            return acc;
          }, {} as Record<number, string>);
        },
        error: (err) => {
          console.error("Error loading GL accounts:", err);
          this.snackbar.alertError("Failed to load GL accounts:" + err.message);
        },
      });
  }


  formatDotNetDate(dateArray: number[]): string {
    if (!dateArray || dateArray.length < 3) return '';
    const [year, month, day] = dateArray;
    const jsDate = new Date(year, month - 1, day);
    return `${jsDate.getDate().toString().padStart(2, '0')}/` +
      `${(jsDate.getMonth() + 1).toString().padStart(2, '0')}/` +
      `${jsDate.getFullYear()}`;
  }

  buildView(data: any): void {
    const moduleName = this.getModuleNameById(data.moduleTypeId);

    this.leftColumnFields = [
      { label: 'Config Name', value: data.matchingConfigName },
      { label: 'Module Type', value: moduleName } // ✅ use module name instead of ID
    ];

    this.rightColumnFields = [
      { label: 'Created By', value: data.createdBy },
      { label: 'Created On', value: this.formatDotNetDate(data.createdAt) },
    ];

    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit.svg',
        onClick: () => this.editMatchingConfig()
      }
    ];

    const flattenedMatchingConditions: any[] = [];
    if (data.rules && Array.isArray(data.rules)) {
      data.rules.forEach((rule: any, ruleIndex: number) => {
        if (rule.matchConditions && Array.isArray(rule.matchConditions) && rule.matchConditions.length > 0) {
          rule.matchConditions.forEach((condition: any) => {
            flattenedMatchingConditions.push({
              appliedTo: condition.appliedTo || '',
              applyToSpecificColumn: condition.applyToSpecificColumn ? 'Yes' : 'No',
              columnName: condition.columnName || '',
              operator: condition.operator || '',
              conditionValue: condition.conditionValue || '',
              logicalOperator: condition.logicalOperator || '',
              sequenceOrder: condition.sequenceOrder || 0,
              status: condition.status ? 'Active' : 'Inactive'
            });
          });
        }
      });
    }

    const flattenedCharges = (data.chargeIdentifiers || []).map(charge => ({
      ...charge,
      glName: this.glMap[charge.glMaintenanceId] || `${charge.glMaintenanceId}`,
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
      }
    ];

    // Add Matching Conditions tab only if there are conditions
    if (flattenedMatchingConditions.length > 0) {
      this.tabs.push({
        label: 'Matching Conditions',
        icon: 'conditions_icon.svg',
        data: flattenedMatchingConditions,
        columns: [
          { label: 'Source Type', field: 'appliedTo' },
          { label: 'Apply To Specific Column', field: 'applyToSpecificColumn' },
          { label: 'Column Name', field: 'columnName' },
          { label: 'Operator', field: 'operator' },
          { label: 'Condition Value', field: 'conditionValue' },
          { label: 'Logical Operator', field: 'logicalOperator' },
          { label: 'Status', field: 'status', type: 'badge' },
        ]
      });
    }

    // Add remaining tabs
    this.tabs.push(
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
    );
  }

  getModuleNameById(moduleId: number): string {
    // Find the module in moduleTypes array that matches the ID
    const module = this.moduleTypes.find(m => m.id === moduleId);
    return module ? module.moduleName : `ID: ${moduleId}`;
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
