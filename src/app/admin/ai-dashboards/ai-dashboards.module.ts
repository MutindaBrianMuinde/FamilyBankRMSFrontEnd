import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import {
  ArrowRight, ArrowUpRight, BookmarkPlus, Database, LayoutDashboard, Loader,
  LucideAngularModule, MoreHorizontal, Pencil, Plus, Sparkles,
  Trash2, X,
} from 'lucide-angular';

import { AiDashboardsRoutingModule } from './ai-dashboards-routing.module';
import { ManageDashboardsComponent } from './pages/manage-dashboards/manage-dashboards.component';
import { DashboardCardComponent } from './components/dashboard-card/dashboard-card.component';
import { SaveDashboardDialogComponent } from './components/save-dashboard-dialog/save-dashboard-dialog.component';
import { NewDashboardCanvasComponent } from './components/new-dashboard-canvas/new-dashboard-canvas.component';

@NgModule({
  declarations: [
    ManageDashboardsComponent,
    DashboardCardComponent,
    SaveDashboardDialogComponent,
    NewDashboardCanvasComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AiDashboardsRoutingModule,
    LucideAngularModule.pick({
      ArrowRight,
      ArrowUpRight,
      BookmarkPlus,
      Database,
      LayoutDashboard,
      Loader,
      MoreHorizontal,
      Pencil,
      Plus,
      Sparkles,
      Trash2,
      X,
    }),
  ],
  exports: [
    SaveDashboardDialogComponent,
    NewDashboardCanvasComponent,
  ],
})
export class AiDashboardsModule {}
