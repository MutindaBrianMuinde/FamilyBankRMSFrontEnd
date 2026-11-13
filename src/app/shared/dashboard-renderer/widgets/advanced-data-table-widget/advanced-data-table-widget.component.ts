import { Component, Input, OnChanges, SimpleChanges } from '@angular/core';
import { WidgetSpec, DataBinding } from 'src/app/data/types/dashboard-spec.types';
import { DashboardRuntimeService } from '../../services/dashboard-runtime.service';
import { CustomFilterOption } from 'src/app/shared/components/dynamic-tables/dynamic-tables.component';

/**
 * Per-column filter the backend tool exposes as a parameter (server-side mode only).
 */
interface ServerFilter {
  param: string;
  label?: string;
  options: CustomFilterOption[];
}

/**
 * Optional server-side configuration a dashboard spec may attach to a data-table widget's props.
 * When present (and a binding is supplied) the table runs in SERVER mode: every search / page /
 * sort / filter re-calls the bound tool with these parameter names and re-reads rows + total from
 * the fresh response. Absent → the table runs in CLIENT mode over the rows already fetched.
 */
interface ServerSideConfig {
  searchParam?: string;
  pageParam?: string;     // zero-based page index param
  sizeParam?: string;
  sortByParam?: string;
  sortDirParam?: string;
  rowsPath: string;       // dot-path to the rows array in the tool's raw response
  totalPath?: string;     // dot-path to the total record count (falls back to rows.length)
  filters?: ServerFilter[];
}

/**
 * AdvancedDataTableWidgetComponent
 *
 * The interactive table widget for AI dashboards. It is a thin wrapper around the app-wide
 * {@link DynamicTablesComponent}, so AI dashboards inherit the exact house table: search, multi-column
 * sort, pagination, Excel/PDF export and badge/date cell rendering — with zero changes to that shared
 * component or any of its existing call sites.
 *
 * Two modes (hybrid):
 *  - CLIENT (default): rows from dataMapping.rows are handed to the table in client mode; search / sort /
 *    pagination all run in-browser over the fetched rows.
 *  - SERVER (opt-in via props.serverSide + a binding): the table's events re-call the bound tool with
 *    fresh params, so search / pagination / filtering hit the live endpoint and scale past one page.
 *
 * props:
 *   columns: [{ key, label, type?: 'badge'|'date'|..., width? }]  — required for meaningful headers
 *   showExport?: boolean                                           — show Excel/PDF (default true)
 *   searchPlaceholder?: string
 *   serverSide?: ServerSideConfig                                  — enables SERVER mode (see above)
 */
@Component({
  selector: 'app-advanced-data-table-widget',
  standalone: false,
  template: `
    <div class="bg-white rounded-xl shadow-sm border border-gray-100 p-4 flex flex-col gap-2 h-full">
      <h6 *ngIf="spec?.title" class="text-xs font-semibold text-gray-500 uppercase tracking-wide">
        {{ spec?.title }}
      </h6>
      <app-dynamic-tables
        [pageTitle]="''"
        [showAddButton]="false"
        [showSearch]="true"
        [searchPlaceholder]="searchPlaceholder"
        [showExcel]="showExport"
        [showPdf]="showExport"
        [columns]="columns"
        [data]="rows"
        [isLoading]="loading"
        [serverSideSearch]="serverMode"
        [serverSideSorting]="serverMode"
        [totalDataCount]="serverMode ? total : 0"
        [pageSize]="pageSize"
        [customFilters]="customFilters"
        [customFilterLabel]="customFilterLabel"
        (search)="onSearch($event)"
        (paginationChange)="onPage($event)"
        (sortChange)="onSort($event)"
        (customFilterChange)="onFilter($event)">
      </app-dynamic-tables>
    </div>
  `,
})
export class AdvancedDataTableWidgetComponent implements OnChanges {
  @Input() spec!: WidgetSpec;
  /** Mapped data (client mode): expects { rows: any[] }. */
  @Input() data: any;
  /** The binding backing this widget (toolId + base params) — required for SERVER mode. */
  @Input() binding: DataBinding | null = null;
  /** The raw (unmapped) binding response — used for SERVER mode's initial rows/total. */
  @Input() rawBindingData: any = null;
  @Input() conversationId = '';

  columns: any[] = [];
  rows: any[] = [];
  total = 0;
  loading = false;
  pageSize = 10;
  searchPlaceholder = 'Search';
  showExport = true;

  customFilters: CustomFilterOption[] = [];
  customFilterLabel = 'Filter';

  // SERVER-mode request state
  private serverCfg: ServerSideConfig | null = null;
  private page = 0;
  private searchTerm = '';
  private sortBy: string | null = null;
  private sortDir: 'asc' | 'desc' | null = null;
  private filterValue: any = null;

  constructor(private runtime: DashboardRuntimeService) {}

  get serverMode(): boolean {
    return !!(this.serverCfg && this.binding?.toolId);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['spec'] || changes['data'] || changes['rawBindingData']) {
      this.configure();
    }
  }

  private configure(): void {
    const props = this.spec?.props ?? {};
    this.showExport = props['showExport'] !== false;
    this.searchPlaceholder = props['searchPlaceholder'] ?? 'Search';
    this.pageSize = props['pageSize'] ?? 10;
    this.serverCfg = (props['serverSide'] as ServerSideConfig) ?? null;

    this.buildColumns(props['columns']);

    if (this.serverMode) {
      // Seed from the already-resolved raw response (no extra fetch on first render).
      const cfg = this.serverCfg!;
      this.rows = this.asArray(this.resolvePath(this.rawBindingData, cfg.rowsPath));
      this.total = cfg.totalPath != null
        ? Number(this.resolvePath(this.rawBindingData, cfg.totalPath)) || this.rows.length
        : this.rows.length;

      const filter = cfg.filters?.[0];
      this.customFilters = filter?.options ?? [];
      this.customFilterLabel = filter?.label ?? 'Filter';
    } else {
      this.rows = this.asArray(this.data?.rows);
      this.total = this.rows.length;
      this.customFilters = [];
      // Auto-generate columns from the first row when the spec didn't define any.
      if (!this.columns.length && this.rows.length) {
        this.columns = Object.keys(this.rows[0]).slice(0, 6).map(k => ({
          field: k, label: this.humanize(k), sortable: true,
        }));
      }
    }
  }

  private buildColumns(raw: any): void {
    this.columns = Array.isArray(raw)
      ? raw.map((c: any) => ({
          field: c.key ?? c.field,
          label: c.label ?? this.humanize(c.key ?? c.field ?? ''),
          type: c.type,          // 'badge' | 'date' handled by DynamicTables; others fall through
          width: c.width,
          sortable: c.sortable !== false,
        })).filter((c: any) => !!c.field)
      : [];
  }

  // ── SERVER-mode event handlers (no-ops in client mode; DynamicTables handles those locally) ──

  onSearch(text: string): void {
    if (!this.serverMode) return;
    this.searchTerm = text ?? '';
    this.page = 0;
    this.fetch();
  }

  onPage(e: { pageNumber: number; pageSize: number }): void {
    if (!this.serverMode) return;
    this.page = e.pageNumber;
    this.pageSize = e.pageSize;
    this.fetch();
  }

  onSort(e: { field: string; direction: 'asc' | 'desc' | null }): void {
    if (!this.serverMode) return;
    this.sortBy = e.direction ? e.field : null;
    this.sortDir = e.direction;
    this.page = 0;
    this.fetch();
  }

  onFilter(value: any): void {
    if (!this.serverMode) return;
    this.filterValue = value;
    this.page = 0;
    this.fetch();
  }

  // ── SERVER-mode fetch ────────────────────────────────────────────────────

  private fetch(): void {
    const cfg = this.serverCfg;
    const binding = this.binding;
    if (!cfg || !binding?.toolId) return;

    this.loading = true;
    this.runtime.fetchBinding(binding.id, binding.toolId, this.buildParams(cfg, binding.params ?? {}),
      this.conversationId).subscribe({
      next: (raw) => {
        this.rows = this.asArray(this.resolvePath(raw, cfg.rowsPath));
        this.total = cfg.totalPath != null
          ? Number(this.resolvePath(raw, cfg.totalPath)) || this.rows.length
          : this.rows.length;
        this.loading = false;
      },
      error: () => { this.loading = false; },
    });
  }

  private buildParams(cfg: ServerSideConfig, base: Record<string, any>): Record<string, any> {
    const params: Record<string, any> = { ...base };
    if (cfg.pageParam) params[cfg.pageParam] = this.page;
    if (cfg.sizeParam) params[cfg.sizeParam] = this.pageSize;
    if (cfg.searchParam) {
      if (this.searchTerm) params[cfg.searchParam] = this.searchTerm;
      else delete params[cfg.searchParam];
    }
    if (cfg.sortByParam && this.sortBy) params[cfg.sortByParam] = this.sortBy;
    if (cfg.sortDirParam && this.sortDir) params[cfg.sortDirParam] = this.sortDir;
    const filterParam = cfg.filters?.[0]?.param;
    if (filterParam) {
      if (this.filterValue != null && this.filterValue !== '') params[filterParam] = this.filterValue;
      else delete params[filterParam];
    }
    return params;
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private asArray(v: any): any[] {
    return Array.isArray(v) ? v : [];
  }

  /** Resolve a dot-path against an object; "$"/"" returns the whole value (raw-array responses). */
  private resolvePath(obj: any, path: string): any {
    if (obj == null) return undefined;
    if (path === '$' || path === '' || path == null) return obj;
    return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), obj);
  }

  private humanize(key: string): string {
    return String(key).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
}
