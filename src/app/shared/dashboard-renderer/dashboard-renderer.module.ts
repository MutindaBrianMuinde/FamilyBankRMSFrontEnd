import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgApexchartsModule } from 'ng-apexcharts';
import { MatIconModule } from '@angular/material/icon';
import {
  AlertCircle, LayoutDashboard, LucideAngularModule, Sparkles,
} from 'lucide-angular';

import { DashboardRendererComponent } from './dashboard-renderer.component';
import { WidgetHostComponent } from './widget-host/widget-host.component';
import { KpiCardRowComponent } from './widgets/kpi-card-row/kpi-card-row.component';
import { BarChartWidgetComponent } from './widgets/bar-chart-widget/bar-chart-widget.component';
import { DonutChartWidgetComponent } from './widgets/donut-chart-widget/donut-chart-widget.component';
import { LineChartWidgetComponent } from './widgets/line-chart-widget/line-chart-widget.component';
import { DataTableWidgetComponent } from './widgets/data-table-widget/data-table-widget.component';
import { AdvancedDataTableWidgetComponent } from './widgets/advanced-data-table-widget/advanced-data-table-widget.component';
import { ComponentsModule } from 'src/app/shared/components/components.module';
import { BreakdownCardListWidgetComponent } from './widgets/breakdown-card-list-widget/breakdown-card-list-widget.component';
import { StatSummaryCardWidgetComponent } from './widgets/stat-summary-card-widget/stat-summary-card-widget.component';
import { ReconStatusBandWidgetComponent } from './widgets/recon-status-band-widget/recon-status-band-widget.component';

/**
 * DashboardRendererModule
 *
 * Self-contained module for all AI dashboard rendering primitives.
 * Import this into any feature module that needs to render a DashboardSpec:
 *   - ReconMainDashboardModule (landing page tabs)
 *   - AiDashboardsModule (manage page preview — future phase)
 *
 * Exports DashboardRendererComponent as the single public entry point.
 */
@NgModule({
  declarations: [
    DashboardRendererComponent,
    WidgetHostComponent,
    KpiCardRowComponent,
    BarChartWidgetComponent,
    DonutChartWidgetComponent,
    LineChartWidgetComponent,
    DataTableWidgetComponent,
    AdvancedDataTableWidgetComponent,
    BreakdownCardListWidgetComponent,
    StatSummaryCardWidgetComponent,
    ReconStatusBandWidgetComponent,
  ],
  imports: [
    CommonModule,
    NgApexchartsModule,
    MatIconModule,
    ComponentsModule,
    LucideAngularModule.pick({
      AlertCircle,
      LayoutDashboard,
      Sparkles,
    }),
  ],
  exports: [
    DashboardRendererComponent,
  ],
})
export class DashboardRendererModule {}
