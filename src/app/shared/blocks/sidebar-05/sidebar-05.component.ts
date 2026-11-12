import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ZardBreadcrumbImports } from '@/shared/zard/breadcrumb/breadcrumb.imports';
import { ZardSeparatorComponent } from '@/shared/zard/separator/separator.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

import { Sidebar05AppSidebarComponent } from './sidebar-05-app-sidebar.component';

@Component({
  selector: 'lib-sidebar-05',
  standalone: true,
  imports: [...ZardSidebarImports, ...ZardBreadcrumbImports, ZardSeparatorComponent, Sidebar05AppSidebarComponent],
  templateUrl: './sidebar-05.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar05Component {}
