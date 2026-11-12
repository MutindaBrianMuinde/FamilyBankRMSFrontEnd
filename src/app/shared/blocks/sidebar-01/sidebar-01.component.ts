import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ZardBreadcrumbImports } from '@/shared/zard/breadcrumb/breadcrumb.imports';
import { ZardSeparatorComponent } from '@/shared/zard/separator/separator.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

import { Sidebar01AppSidebarComponent } from './sidebar-01-app-sidebar.component';

@Component({
  selector: 'lib-sidebar-01',
  standalone: true,
  imports: [...ZardSidebarImports, ...ZardBreadcrumbImports, ZardSeparatorComponent, Sidebar01AppSidebarComponent],
  templateUrl: './sidebar-01.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar01Component {}
