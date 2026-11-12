import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ZardBreadcrumbImports } from '@/shared/zard/breadcrumb/breadcrumb.imports';
import { ZardSeparatorComponent } from '@/shared/zard/separator/separator.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

import { Sidebar10AppSidebarComponent } from './sidebar-10-app-sidebar.component';
import { Sidebar10NavActionsComponent } from './sidebar-10-nav-actions.component';

@Component({
  selector: 'lib-sidebar-10',
  standalone: true,
  imports: [
    ...ZardSidebarImports,
    ...ZardBreadcrumbImports,
    ZardSeparatorComponent,
    Sidebar10AppSidebarComponent,
    Sidebar10NavActionsComponent,
  ],
  templateUrl: './sidebar-10.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar10Component {}
