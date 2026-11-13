import { Component, Input, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import {
  DashboardSpec,
  DataBinding,
  ResolvedBindings,
  WidgetSpec,
  WidgetLoadState,
} from 'src/app/data/types/dashboard-spec.types';
import { DashboardRuntimeService } from './services/dashboard-runtime.service';
import { VizLog } from 'src/app/core/service/visualize-logger';

/**
 * DashboardRendererComponent
 *
 * Top-level renderer for an AI-generated DashboardSpec. It:
 *   1. Renders a skeleton grid immediately (layout is known from the spec)
 *   2. Calls DashboardRuntimeService to execute all data bindings in parallel
 *   3. Transitions each widget from skeleton → real component as data resolves
 *
 * Usage:
 *   <app-dashboard-renderer [spec]="spec" [conversationId]="convId">
 *   </app-dashboard-renderer>
 */
@Component({
  selector: 'app-dashboard-renderer',
  standalone: false,
  templateUrl: './dashboard-renderer.component.html',
})
export class DashboardRendererComponent implements OnChanges {
  @Input() spec!: DashboardSpec;
  @Input() conversationId: string = '';

  resolvedBindings: ResolvedBindings = {};
  widgetStates: Record<string, WidgetLoadState> = {};
  /**
   * Mapped data per widget id, computed ONCE when bindings resolve. The template binds to this cache
   * (not a method) so each widget's [data] keeps a stable object reference across change-detection
   * cycles — otherwise mapping on every CD tick would hand ApexCharts a new object each time and the
   * charts would re-animate forever.
   */
  widgetData: Record<string, any> = {};
  isResolving = false;

  constructor(
    private runtime: DashboardRuntimeService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['spec']?.currentValue) {
      this.resolveAll();
    }
  }

  /** CSS grid class based on the spec's column count. */
  get gridClass(): string {
    const cols = this.spec?.layout?.columns ?? 4;
    const map: Record<number, string> = {
      1: 'grid-cols-1',
      2: 'grid-cols-2',
      3: 'grid-cols-3',
      4: 'grid-cols-4',
    };
    return map[cols] ?? 'grid-cols-4';
  }

  /** CSS colspan class for a widget. */
  colspanClass(widget: WidgetSpec): string {
    const span = widget.colspan ?? 1;
    const map: Record<number, string> = {
      1: 'col-span-1',
      2: 'col-span-2',
      3: 'col-span-3',
      4: 'col-span-4',
    };
    return map[span] ?? 'col-span-1';
  }

  /** Minimum height class for rowspan. */
  rowspanStyle(widget: WidgetSpec): string {
    return widget.rowspan === 2 ? 'min-height: 360px;' : '';
  }

  /** Get the mapped data for a widget — a stable reference from the cache (see widgetData docs). */
  getWidgetData(widget: WidgetSpec): any {
    return this.widgetData[widget.id] ?? null;
  }

  /** The DataBinding backing a widget — needed by the interactive table's server-side mode. */
  bindingFor(widget: WidgetSpec): DataBinding | null {
    return this.spec?.dataBindings?.find(b => b.id === widget.dataSource) ?? null;
  }

  /** The raw (unmapped) binding response — the interactive table reads rows/total from it directly. */
  rawBindingFor(widget: WidgetSpec): any {
    return this.resolvedBindings[widget.dataSource]?.data ?? null;
  }

  private resolveAll(): void {
    if (!this.spec?.widgets?.length) return;

    this.isResolving = true;
    this.resolvedBindings = {};
    this.widgetData = {};

    // Set all widgets to loading immediately — skeleton renders right away
    this.spec.widgets.forEach(w => {
      this.widgetStates[w.id] = 'loading';
    });

    VizLog.group('4. Dashboard render — resolving bindings', this.spec.title);
    VizLog.step('conversationId', this.conversationId);
    VizLog.step('dataBindings', this.spec.dataBindings);
    VizLog.time('resolveBindings');
    VizLog.groupEnd();

    this.runtime.resolveBindings(this.spec, this.conversationId).subscribe({
      next: (results) => {
        this.resolvedBindings = results;
        VizLog.group('5. Bindings resolved');
        VizLog.timeEnd('resolveBindings', 'all bindings');
        // Transition each widget to ready or error based on its binding result
        this.spec.widgets.forEach(w => {
          const r = results[w.dataSource];
          this.widgetStates[w.id] = r?.success ? 'ready' : 'error';
          if (r?.success) {
            // Map ONCE here and cache it — the template reads this.widgetData (a stable reference),
            // never re-maps per CD tick.
            const mapped = this.runtime.mapWidgetData(w, results);
            this.widgetData[w.id] = mapped;
            // Raw binding payload AND the post-dataMapping shape the widget actually receives —
            // this one-time log is the key diagnostic for "widget shows no data" (a mismatched
            // dataMapping path resolves to undefined here).
            VizLog.ok(`widget "${w.id}" (${w.componentType}) ← binding "${w.dataSource}"`, {
              dataMapping: w.dataMapping,
              rawBindingData: r.data,
              mappedData: mapped,
            });
          } else {
            VizLog.warn(`widget "${w.id}" (${w.componentType}) ← binding "${w.dataSource}" FAILED`, r?.error);
          }
        });
        this.isResolving = false;
        VizLog.groupEnd();
        this.cdr.detectChanges();
      },
      error: (err) => {
        VizLog.error('resolveBindings stream errored', err);
        this.spec.widgets.forEach(w => {
          this.widgetStates[w.id] = 'error';
        });
        this.isResolving = false;
        this.cdr.detectChanges();
      },
    });
  }
}
