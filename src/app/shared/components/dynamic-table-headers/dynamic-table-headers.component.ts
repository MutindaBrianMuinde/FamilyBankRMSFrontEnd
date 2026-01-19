import { Component, Input, Output, EventEmitter } from '@angular/core';

export type HeaderVariant = 'primary' | 'accent' | 'danger' | 'outline' | 'ghost';

export interface HeaderButton {
  id: string;
  label?: string;
  icon?: string;
  variant?: HeaderVariant;
  tooltip?: string;
  visible?: boolean;
  disabled?: boolean;
}

@Component({
  selector: 'app-dynamic-table-headers',
  standalone: false,
  templateUrl: './dynamic-table-headers.component.html',
  styleUrl: './dynamic-table-headers.component.scss'
})
export class DynamicTableHeadersComponent {

 @Input() title?: string;
  @Input() showSearch = true;
  @Input() searchPlaceholder = 'Filter...';
  @Input() ModuleTypefilter = 'Filter...';
  @Input() buttons: HeaderButton[] = [];

  @Output() search = new EventEmitter<string>();
  @Output() buttonClick = new EventEmitter<string>();

  searchText: string = '';

  onKey(event: Event) {
    const v = (event.target as HTMLInputElement).value;
    this.search.emit(v);
  }

  clearSearch() {
    this.searchText = '';
    this.search.emit('');
  }

  handleClick(btn: HeaderButton) {
    if (btn.disabled) return;
    this.buttonClick.emit(btn.id);
  }
}
