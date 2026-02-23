import { Component, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { Subject, forkJoin, takeUntil } from 'rxjs';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ConfigshandlerService } from '../../../glconfigs/services/configshandler.service';
import { GfrService } from '../../gfr.service';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';

@Component({
  selector: 'app-view-gfr-configuration',
  templateUrl: './view-gfr-configuration.component.html',
  styleUrls: ['./view-gfr-configuration.component.sass'],
  standalone: false
})
export class ViewGfrConfigurationComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  gfr!: any;
  isLoading = true;
  entityName: any;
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
    private snackbar: SnackbarService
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
      fileConfig: this.configService.getAllFileConfigurations()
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
          skipLines: gfr?.reconTypes?.[0]?.fileTypes?.[0]?.skipLines,
          createdAt: gfr.createdAt,
          createdBy: gfr.createdBy
        });
        

        // Build tabs for Columns, Reference Pipeline, Balance Config
        this.buildTabs(gfr);

        // Build GFR features if available
        const fileType = gfr?.reconTypes?.[0]?.fileTypes?.[0];
        this.entityName = gl?.glName;
        if (fileType) {
          this.gfrFeatures = {
            leftColumn: fileType ? [
              { label: 'Amount Structure', value: fileType.amountFormat },
              { label: 'Delimiter', value: fileType.delimiter },
              { label: 'Total Columns', value: fileType.totalColumns },
              { label: 'Skip Lines', value: fileType.skipLines }
            ] : [],
            rightColumn: fileType.trantypeFilter ? [
              { label: 'Tran Type Identifier', value: fileType.trantypeFilter.tranTypeIdentifier },
              { label: 'Static Tran Type', value: fileType.trantypeFilter.staticTranType },
              { label: 'Debit Identifier', value: fileType.trantypeFilter.debitIdentifier },
              { label: 'Credit Identifier', value: fileType.trantypeFilter.creditIdentifier }
            ] : []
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

  formatTimestamp(timestamp: number): string {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleString(); 
  }

  formatDotNetDate(dateArray: number[]): string {
    if (!dateArray || dateArray.length < 3) return '';
    const [year, month, day] = dateArray;
    const jsDate = new Date(year, month - 1, day);
    return `${jsDate.getDate().toString().padStart(2, '0')}/` +
      `${(jsDate.getMonth() + 1).toString().padStart(2, '0')}/` +
      `${jsDate.getFullYear()}`;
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
      { label: 'Created On', value: this.formatTimestamp(gfr.createdAt) }
    ];

    this.entityActions = [
      { label: 'Edit', icon: 'edit.svg', onClick: () => this.editGFR() }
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
          { label: 'Action', field: 'action' },
          { label: 'Case Sensitive', field: 'caseSensitive' },
        ]
      });
    }

    // Columns Tab (ONLY mandatory columns)
    if (fileType?.columns?.length) {

      const mandatoryColumns = fileType.columns.filter(
        (col: any) => col.mandatory === true
      );

      if (mandatoryColumns.length) {
        tabs.push({
          label: 'Columns Mapped',
          icon: 'gl_icon.svg',
          data: mandatoryColumns,
          columns: [
            { label: 'Column Name', field: 'colName' },
            { label: 'Header', field: 'header' },
            { label: 'Type', field: 'type' },
            { label: 'Mandatory', field: 'mandatory' },
            { label: 'Format', field: 'format' }
          ]
        });
      }
    }

    // Reference Pipeline Tab
    const referencePipeline = fileType?.referencePipeline;
    if (referencePipeline && referencePipeline.rules?.length) {
      tabs.push({
        label: 'Reference Pipeline',
        icon: 'pipeline_icon.svg',
        data: referencePipeline.rules,
        columns: [
          { label: 'Rule ID', field: 'id' },
          { label: 'Description', field: 'description' },
          { label: 'Apply To', field: 'applyTo' },
          { label: 'Logic Operator', field: 'logicOperator' }
        ]
      });
    }

    // Balance Config Tab
    if (fileType?.balanceConfig) {
      tabs.push({
        label: 'Balance Extraction',
        icon: 'balance_icon.svg',
        data: [fileType.balanceConfig],
        columns: Object.keys(fileType.balanceConfig).map(key => ({
          label: key,
          field: key
        }))
      });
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