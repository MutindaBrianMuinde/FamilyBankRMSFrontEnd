import { Component, Input, Output, EventEmitter } from '@angular/core';
import { SavedDashboard } from 'src/app/data/types/saved-dashboard.types';

@Component({
  selector: 'app-dashboard-card',
  standalone: false,
  templateUrl: './dashboard-card.component.html',
})
export class DashboardCardComponent {
  @Input() dashboard!: SavedDashboard;
  @Output() open = new EventEmitter<SavedDashboard>();
  @Output() rename = new EventEmitter<SavedDashboard>();
  @Output() delete = new EventEmitter<SavedDashboard>();

  showMenu = false;

  get widgetCount(): number {
    return this.dashboard?.spec?.widgets?.length ?? 0;
  }

  get sourceCount(): number {
    return this.dashboard?.spec?.dataBindings?.length ?? 0;
  }

  get formattedDate(): string {
    if (!this.dashboard?.createdAt) return '';
    return new Date(this.dashboard.createdAt).toLocaleDateString('en-GB', {
      day: 'numeric', month: 'short', year: 'numeric',
    });
  }

  toggleMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.showMenu = !this.showMenu;
  }

  closeMenu(): void {
    this.showMenu = false;
  }

  onOpen(): void {
    this.open.emit(this.dashboard);
  }

  onRename(event: MouseEvent): void {
    event.stopPropagation();
    this.showMenu = false;
    this.rename.emit(this.dashboard);
  }

  onDelete(event: MouseEvent): void {
    event.stopPropagation();
    this.showMenu = false;
    this.delete.emit(this.dashboard);
  }
}
