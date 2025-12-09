import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-dynamic-tables',
  standalone: false,
  templateUrl: './dynamic-tables.component.html',
  styleUrl: './dynamic-tables.component.sass'
})
export class DynamicTablesComponent {
 @Input() columns: { label: string; field: string }[] = [];
  @Input() data: any[] = [];

  // Optional: actions (e.g. view/edit/delete)
  @Input() actions: any[] = [];
}
