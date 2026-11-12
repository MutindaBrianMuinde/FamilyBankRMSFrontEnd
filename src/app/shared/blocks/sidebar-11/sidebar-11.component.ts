import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ZardBreadcrumbImports } from '@/shared/zard/breadcrumb/breadcrumb.imports';
import { ZardSeparatorComponent } from '@/shared/zard/separator/separator.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

import { Sidebar11AppSidebarComponent } from './sidebar-11-app-sidebar.component';

@Component({
  selector: 'lib-sidebar-11',
  standalone: true,
  imports: [...ZardSidebarImports, ...ZardBreadcrumbImports, ZardSeparatorComponent, Sidebar11AppSidebarComponent],
  templateUrl: './sidebar-11.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar11Component {}
