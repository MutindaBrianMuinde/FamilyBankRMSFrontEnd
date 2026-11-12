import { Component, Input, OnChanges, SimpleChanges, ChangeDetectorRef } from '@angular/core';
import {
  DashboardSpec,
  ResolvedBindings,
  WidgetSpec,
  WidgetLoadState,
} from 'src/app/data/types/dashboard-spec.types';
import { DashboardRuntimeService } from './services/dashboard-runtime.service';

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

  /** Get the mapped data for a widget. Returns null if not ready. */
  getWidgetData(widget: WidgetSpec): any {
    const result = this.resolvedBindings[widget.dataSource];
    if (!result?.success) return null;
    return this.runtime.mapWidgetData(widget, this.resolvedBindings);
  }

  private resolveAll(): void {
    if (!this.spec?.widgets?.length) return;

    this.isResolving = true;
    this.resolvedBindings = {};

    // Set all widgets to loading immediately — skeleton renders right away
    this.spec.widgets.forEach(w => {
      this.widgetStates[w.id] = 'loading';
    });

    this.runtime.resolveBindings(this.spec, this.conversationId).subscribe({
      next: (results) => {
        this.resolvedBindings = results;
        // Transition each widget to ready or error based on its binding result
        this.spec.widgets.forEach(w => {
          const r = results[w.dataSource];
          this.widgetStates[w.id] = r?.success ? 'ready' : 'error';
        });
        this.isResolving = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.spec.widgets.forEach(w => {
          this.widgetStates[w.id] = 'error';
        });
        this.isResolving = false;
        this.cdr.detectChanges();
      },
    });
  }
}
