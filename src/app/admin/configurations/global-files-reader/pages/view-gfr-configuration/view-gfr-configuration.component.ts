import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { Subject, forkJoin, takeUntil } from 'rxjs';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfigshandlerService } from '../../../glconfigs/services/configshandler.service';
import { GfrService } from '../../gfr.service';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';

@Component({
  selector: 'app-view-gfr-configuration',
  templateUrl: './view-gfr-configuration.component.html',
  styleUrls: ['./view-gfr-configuration.component.sass'],
  standalone: false
})
export class ViewGfrConfigurationComponent implements OnInit, OnDestroy {
  protected readonly permissionsReference = PermissionsReference;
  private destroy$ = new Subject<void>();

  gfr!: any;
  isLoading = true;
  entityName: any;
  entityStatus: any;
  idForDetails!: number;

  tabs: ViewTab<any>[] = [];
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  gfrFeatures?: { leftColumn: any[]; rightColumn: any[] };

  headerTitle = 'Global File Reader Details';
  headerSubtitle = 'View GFR configuration';

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private gfrService: GfrService,
    private configService: ConfigshandlerService,
    private snackbar: NotificationToastService
  ) {}

  ngOnInit(): void {
    const gpcIdParam = this.route.snapshot.paramMap.get('gpcId');
    if (gpcIdParam) {
      this.fetchDetailsByGpcId(Number(gpcIdParam));
    } else {
      this.snackbar.alertError('No GFR configuration provided');
      this.isLoading = false;
    }
  }

  fetchDetailsByGpcId(gpcId: number): void {
    this.isLoading = true;

    this.gfrService.fetchAllFileConfigurations(0, 1000, null)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (res: any) => {
          const allConfigs = res?.data || [];
          const matchedConfig = allConfigs.find((c: any) => c.gpcId === gpcId);

          if (!matchedConfig) {
            this.snackbar.alertError('GFR configuration not found');
            this.isLoading = false;
            return;
          }

          this.idForDetails = matchedConfig.id || matchedConfig.gpcId;
          this.getDetailedGFR(this.idForDetails);
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load configurations: ' + err.message);
          this.isLoading = false;
        }
      });
  }

  getDetailedGFR(id: number): void {
    this.isLoading = true;

    forkJoin({
      gfr: this.gfrService.getConfigurationByProductConfig(id),
      gls: this.configService.getAllGLAccounts(),
      fileConfig: this.configService.getAllFileConfigurationsForDropdown()
    })
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: ({ gfr, gls, fileConfig }) => {
        if (!gfr) {
          this.snackbar.alertError('Detailed GFR configuration not found');
          this.isLoading = false;
          return;
        }

        this.gfr = gfr;
        console.log('gfr', this.gfr);

        // Map actual GL and File Configuration names
        const allGLs = gls?.result?.data || [];
        const allFiles = fileConfig?.result?.data || [];

        const gl = allGLs.find((item: any) => item.id === gfr.glMaintenanceId);
        const file = allFiles.find((item: any) => item.id === gfr.fileConfigId);

        // Build left/right columns
        this.buildColumns({
          ...gfr,
          glConfig: gl?.glName || 'N/A',
          fileConfigName: file?.fileName || 'N/A',
          mgtType: gfr?.reconTypes?.[0]?.mgtType,
          parsingMethod: gfr?.reconTypes?.[0]?.fileTypes?.[0]?.parsingMethod,
          delimiter: gfr?.reconTypes?.[0]?.fileTypes?.[0]?.delimiter,
          amountFormat: gfr?.reconTypes?.[0]?.fileTypes?.[0]?.amountFormat,
          totalColumns: gfr?.reconTypes?.[0]?.fileTypes?.[0]?.totalColumns,
          skipLines: gfr?.reconTypes?.[0]?.fileTypes?.[0]?.skipLines
        });

        // Build tabs
        this.buildTabs(gfr);

        // Build GFR features if available
        const fileType = gfr?.reconTypes?.[0]?.fileTypes?.[0];
        this.entityName = gl?.glName;
        this.entityStatus = gl?.status;
        if (fileType) {
          const trantypeFilter = fileType.trantypeFilter;
          const rightColumn = trantypeFilter
            ? [
                { label: 'Tran Type Identifier', value: trantypeFilter.tranTypeIdentifier },
                { label: 'Static Tran Type', value: trantypeFilter.staticTranType },
                { label: 'Has Negative Amounts', value: trantypeFilter.hasNegativeAmounts },
              ]
            : [];

          if (trantypeFilter?.hasNegativeAmounts) {
            rightColumn.push({
              label: 'Negative Amount Handling', value: trantypeFilter.negativeAmountHandling,
            });
          }

          this.gfrFeatures = {
            leftColumn: fileType ? [
              { label: 'Amount Structure', value: fileType.amountFormat },
              { label: 'Delimiter', value: fileType.delimiter },
              { label: 'Total Columns', value: fileType.totalColumns },
              { label: 'Skip Lines', value: fileType.skipLines }
            ] : [],
            rightColumn,
          };
        }

        this.isLoading = false;
      },
      error: (err) => {
        this.snackbar.alertError('Failed to load detailed GFR: ' + err.message);
        this.isLoading = false;
      }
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

  buildColumns(gfr: any): void {
    this.leftColumnFields = [
      { label: 'GL Account', value: gfr.glConfig },
      { label: 'File Configuration', value: gfr.fileConfigName },
      { label: 'Management Type', value: gfr.mgtType }
    ];

    this.rightColumnFields = [
      { label: 'Parsing Method', value: gfr.parsingMethod },
      { label: 'Created By', value: gfr.createdBy },
      { label: 'Created On', value: this.formatReconDateTime(gfr.createdAt) }
    ];

    this.entityActions = [
      { 
        label: 'Edit', 
        icon: 'edit.svg', 
        permission: this.permissionsReference.EDIT_GLOBAL_FILE_READER,
        onClick: () => this.editGFR() 
      }
    ];
  }

  buildTabs(gfr: any): void {
    const tabs: ViewTab<any>[] = [];
    const fileType = gfr.reconTypes?.[0]?.fileTypes?.[0];

    //Line Filters tab
    if (fileType?.lineFilters?.length) {
      tabs.push({
        label: 'Line Filters',
        icon: 'status.svg',
        data: fileType.lineFilters,
        columns: [
          { label: 'Type', field: 'type' },
          { label: 'Applied To', field: 'applyTo' },
          { label: 'Value', field: 'value' },
          { label: 'Priority', field: 'priority' },
          { label: 'Action', field: 'action' },
          { label: 'Case Sensitive', field: 'caseSensitive', type: 'badge' },
        ]
      });
    }

    //Columns Mapped tab 
    if (fileType?.columns?.length) {
      tabs.push({
        label: 'Columns Mapped',
        icon: 'gl_icon.svg',
        data: fileType.columns,
        columns: [
          { label: 'Column Name', field: 'colName' },
          { label: 'Header', field: 'header' },
          { label: 'Type', field: 'type' },
          { label: 'Format', field: 'format' }
        ]
      });
    }

    // Reference Pipeline Tab
    const referencePipeline = fileType?.referencePipeline;
    if (referencePipeline && referencePipeline.rules?.length) {
      tabs.push({
        label: 'Reference Pipeline',
        icon: 'pipeline.svg',
        data: referencePipeline.rules,
        columns: [
          { label: 'Rule Name', field: 'name' },
          { label: 'Rule Type', field: 'type' },
          { label: 'Regex Pattern', field : 'regex' },
          { label: 'Priority', field: 'priorityOrder' },
        ]
      });
    }

    // Balance Config Tab
    if (fileType?.balanceConfig?.enabled) {
      const balanceData: any[] = [];
      const openingRule = fileType.balanceConfig.openingBalanceRule;
      const closingRule = fileType.balanceConfig.closingBalanceRule;

      if (openingRule?.enabled) {
        balanceData.push({
          ruleType: 'Opening Balance',
          extractionMethod: openingRule.extractionMethod,
          balanceColumnIndex: openingRule.balanceColumnIndex,
          searchDirection: openingRule.searchDirection,
          regexPattern: openingRule.regexPattern,
          useConditionalFiltering: openingRule.useConditionalFiltering
        });
      }

      if (closingRule?.enabled) {
        balanceData.push({
          ruleType: 'Closing Balance',
          extractionMethod: closingRule.extractionMethod,
          balanceColumnIndex: closingRule.balanceColumnIndex,
          searchDirection: closingRule.searchDirection,
          regexPattern: closingRule.regexPattern,
          useConditionalFiltering: closingRule.useConditionalFiltering
        });
      }

      if (balanceData.length) {
        tabs.push({
          label: 'Balance Extraction',
          icon: 'balance.svg',
          data: balanceData,
          columns: [
            { label: 'Balance Type', field: 'ruleType' },
            { label: 'Extraction Method', field: 'extractionMethod' },
            { label: 'Balance Column Index', field: 'balanceColumnIndex' },
            { label: 'Search Direction', field: 'searchDirection' },
            { label: 'Regex Pattern', field: 'regexPattern' },
            { label: 'Conditional Filtering', field: 'useConditionalFiltering', type: 'badge' }
          ]
        });
      }
    }

    this.tabs = tabs;
  }

  back(): void {
    this.router.navigate(['/admin/configurations/global-files-reader/view']);
  }

  editGFR(): void {
    this.router.navigate(['/admin/configurations/global-files-reader'], {
      queryParams: { action: 'edit', id: this.idForDetails }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}