import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucidePanelLeft } from '@ng-icons/lucide';

import { ZardBreadcrumbImports } from '@/shared/zard/breadcrumb/breadcrumb.imports';
import { ZardButtonComponent } from '@/shared/zard/button/button.component';
import { ZardSeparatorComponent } from '@/shared/zard/separator/separator.component';
import { ZardSidebarService } from '@/shared/zard/sidebar/sidebar.service';

import { Sidebar16SearchFormComponent } from './sidebar-16-search-form.component';

@Component({
  selector: 'lib-sidebar-16-site-header',
  standalone: true,
  imports: [
    ...ZardBreadcrumbImports,
    ZardButtonComponent,
    ZardSeparatorComponent,
    Sidebar16SearchFormComponent,
    NgIcon,
  ],
  viewProviders: [provideIcons({ lucidePanelLeft })],
  templateUrl: './sidebar-16-site-header.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
})
export class Sidebar16SiteHeaderComponent {
  protected readonly sidebar = inject(ZardSidebarService);
}
