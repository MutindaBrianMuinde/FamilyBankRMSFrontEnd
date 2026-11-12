import { ChangeDetectionStrategy, Component } from '@angular/core';

import { NgIcon, provideIcons } from '@ng-icons/core';
import { lucideSearch } from '@ng-icons/lucide';

import { ZardFieldImports } from '@/shared/zard/field/field.imports';
import { ZardInputComponent } from '@/shared/zard/input/input.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

@Component({
  selector: 'lib-sidebar-01-search-form',
  standalone: true,
  imports: [...ZardSidebarImports, ...ZardFieldImports, ZardInputComponent, NgIcon],
  viewProviders: [provideIcons({ lucideSearch })],
  templateUrl: './sidebar-01-search-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar01SearchFormComponent {}
