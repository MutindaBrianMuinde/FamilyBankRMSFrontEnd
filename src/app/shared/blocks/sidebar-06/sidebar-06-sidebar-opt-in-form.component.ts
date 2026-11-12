import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ZardButtonComponent } from '@/shared/zard/button/button.component';
import { ZardCardImports } from '@/shared/zard/card/card.imports';
import { ZardInputComponent } from '@/shared/zard/input/input.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

@Component({
  selector: 'lib-sidebar-06-sidebar-opt-in-form',
  standalone: true,
  imports: [...ZardCardImports, ...ZardSidebarImports, ZardButtonComponent, ZardInputComponent],
  templateUrl: './sidebar-06-sidebar-opt-in-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sidebar06SidebarOptInFormComponent {}
