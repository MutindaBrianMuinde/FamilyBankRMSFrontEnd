import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';

/**
 * One row in the dashboard switcher popover. The parent (ReconMainDashboardComponent)
 * builds these from the permanent default dashboard, the open session tabs, and the
 * user's saved AI dashboards, then reacts to (select)/(toggleFavourite).
 */
export interface SwitcherEntry {
  /** Stable key for *ngFor tracking. */
  key: string;
  label: string;
  subtitle?: string;
  kind: 'default' | 'saved';
  favourite: boolean;
  active: boolean;
  /** Backend id when this entry maps to a saved dashboard. */
  savedId?: string;
  /** Session tab id when this entry is an open, not-yet-saved AI tab. */
  tabId?: string;
}

/**
 * DashboardSwitcherComponent
 *
 * Replaces the old z-tab-group strip + "Welcome Back" banner. Renders the active
 * dashboard title as a dropdown trigger; the popover groups entries into Favourites
 * and Recently used, with search, a per-row favourite star, and footer actions.
 *
 * Purely presentational — all state (entries, active title) is pushed in via @Input
 * and every action is emitted back to the parent, which owns the session/tab model.
 */
@Component({
  selector: 'app-dashboard-switcher',
  standalone: false,
  templateUrl: './dashboard-switcher.component.html',
})
export class DashboardSwitcherComponent {

  @Input() entries: SwitcherEntry[] = [];
  @Input() activeLabel = 'Dashboard';
  @Input() activeSubtitle = '';
  @Input() activeIsSaved = false;
  @Input() isRefreshing = false;
  /** Whether to show the Refresh/Export actions (only meaningful on the default dashboard). */
  @Input() showActions = true;

  @Output() select = new EventEmitter<SwitcherEntry>();
  @Output() toggleFavourite = new EventEmitter<SwitcherEntry>();
  @Output() browseAll = new EventEmitter<void>();
  @Output() createNew = new EventEmitter<void>();
  @Output() refresh = new EventEmitter<void>();
  @Output() export = new EventEmitter<void>();

  open = false;
  query = '';

  /** Fixed row height (px) used by the Recently-used virtual scroll viewport. */
  readonly rowHeight = 48;
  /** Max rows shown before the Recently-used viewport starts scrolling. */
  private readonly maxVisibleRecents = 6;

  get totalCount(): number {
    return this.entries.length;
  }

  /**
   * Height of the virtual-scroll viewport: grows with the number of recents up to
   * `maxVisibleRecents` rows, then stays fixed so the rest scroll inside it.
   */
  get recentsViewportHeight(): number {
    return Math.min(this.recents.length, this.maxVisibleRecents) * this.rowHeight;
  }

  private matchesQuery(e: SwitcherEntry): boolean {
    const q = this.query.trim().toLowerCase();
    return !q || e.label.toLowerCase().includes(q);
  }

  get favourites(): SwitcherEntry[] {
    return this.entries.filter(e => e.favourite && this.matchesQuery(e));
  }

  get recents(): SwitcherEntry[] {
    return this.entries.filter(e => !e.favourite && this.matchesQuery(e));
  }

  get hasResults(): boolean {
    return this.favourites.length > 0 || this.recents.length > 0;
  }

  toggleOpen(): void {
    this.open = !this.open;
    if (this.open) this.query = '';
  }

  close(): void {
    this.open = false;
  }

  onSelect(entry: SwitcherEntry): void {
    this.close();
    this.select.emit(entry);
  }

  onToggleFavourite(entry: SwitcherEntry, event: MouseEvent): void {
    event.stopPropagation();
    this.toggleFavourite.emit(entry);
  }

  iconFor(entry: SwitcherEntry): string {
    return entry.kind === 'default' ? 'LayoutDashboard' : 'Sparkles';
  }

  trackByKey(_: number, entry: SwitcherEntry): string {
    return entry.key;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
