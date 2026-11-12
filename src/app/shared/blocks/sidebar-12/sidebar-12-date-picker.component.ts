import { ChangeDetectionStrategy, Component } from '@angular/core';

import { ZardCalendarComponent } from '@/shared/zard/calendar/calendar.component';
import { ZardSidebarImports } from '@/shared/zard/sidebar/sidebar.imports';

@Component({
  selector: 'lib-sidebar-12-date-picker',
  standalone: true,
  imports: [...ZardSidebarImports, ZardCalendarComponent],
  templateUrl: './sidebar-12-date-picker.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
})
export class Sidebar12DatePickerComponent {}
