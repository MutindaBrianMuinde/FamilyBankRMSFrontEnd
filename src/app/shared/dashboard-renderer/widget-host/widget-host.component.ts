import { Component, Input } from '@angular/core';
import { WidgetSpec, DataBinding } from 'src/app/data/types/dashboard-spec.types';

/**
 * WidgetHostComponent
 *
 * Dispatches to the correct widget component based on spec.componentType.
 * Acts as the @switch router for the dashboard renderer — keeps the renderer
 * template clean and makes adding new widget types a single-file change here.
 *
 * All widgets receive the same two inputs:
 *   spec  — the full WidgetSpec (for title, subtitle, props, dataMapping)
 *   data  — the already-mapped data object from DashboardRuntimeService.mapWidgetData()
 *
 * Adding a new widget type:
 *   1. Create the component in widgets/<name>/
 *   2. Add it to DashboardRendererModule declarations
 *   3. Add a @case here
 */
@Component({
  selector: 'app-widget-host',
  standalone: false,
  template: `
    <ng-container [ngSwitch]="spec?.componentType">

      <app-kpi-card-row-widget
        *ngSwitchCase="'kpi-card-row'"
        [spec]="spec"
        [data]="data">
      </app-kpi-card-row-widget>

      <app-bar-chart-widget
        *ngSwitchCase="'bar-chart'"
        [spec]="spec"
        [data]="data">
      </app-bar-chart-widget>

      <app-donut-chart-widget
        *ngSwitchCase="'donut-chart'"
        [spec]="spec"
        [data]="data">
      </app-donut-chart-widget>

      <app-line-chart-widget
        *ngSwitchCase="'line-chart'"
        [spec]="spec"
        [data]="data">
      </app-line-chart-widget>

      <app-advanced-data-table-widget
        *ngSwitchCase="'data-table'"
        [spec]="spec"
        [data]="data"
        [binding]="binding"
        [rawBindingData]="rawBindingData"
        [conversationId]="conversationId">
      </app-advanced-data-table-widget>

      <app-breakdown-card-list-widget
        *ngSwitchCase="'breakdown-card-list'"
        [spec]="spec"
        [data]="data">
      </app-breakdown-card-list-widget>

      <app-stat-summary-card-widget
        *ngSwitchCase="'stat-summary-card'"
        [spec]="spec"
        [data]="data">
      </app-stat-summary-card-widget>

      <app-recon-status-band-widget
        *ngSwitchCase="'recon-status-band'"
        [spec]="spec"
        [data]="data">
      </app-recon-status-band-widget>

      <!-- Unknown component type fallback -->
      <div *ngSwitchDefault
           class="bg-white rounded-xl shadow-sm border border-dashed border-gray-200 p-4 flex items-center justify-center">
        <p class="text-xs text-gray-400">Unknown widget type: {{ spec?.componentType }}</p>
      </div>

    </ng-container>
  `,
})
export class WidgetHostComponent {
  @Input() spec!: WidgetSpec;
  @Input() data: any;
  /** Extra context consumed only by the interactive (server-side) data-table widget. */
  @Input() binding: DataBinding | null = null;
  @Input() rawBindingData: any = null;
  @Input() conversationId = '';
}
