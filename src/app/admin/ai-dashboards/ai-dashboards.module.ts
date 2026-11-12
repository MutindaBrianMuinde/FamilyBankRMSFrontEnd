import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';

import {
  ArrowUpRight, BookmarkPlus, Database, LayoutDashboard, Loader,
  LucideAngularModule, MoreHorizontal, Pencil, Plus, Sparkles,
  Trash2, X,
} from 'lucide-angular';

import { AiDashboardsRoutingModule } from './ai-dashboards-routing.module';
import { ManageDashboardsComponent } from './pages/manage-dashboards/manage-dashboards.component';
import { DashboardCardComponent } from './components/dashboard-card/dashboard-card.component';
import { SaveDashboardDialogComponent } from './components/save-dashboard-dialog/save-dashboard-dialog.component';

@NgModule({
  declarations: [
    ManageDashboardsComponent,
    DashboardCardComponent,
    SaveDashboardDialogComponent,
  ],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    AiDashboardsRoutingModule,
    LucideAngularModule.pick({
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
  ],
})
export class AiDashboardsModule {}
