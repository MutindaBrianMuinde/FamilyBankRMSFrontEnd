import { Injectable } from '@angular/core';
import { BehaviorSubject, map } from 'rxjs';

export type SidebarMode = 'expanded' | 'icon' | 'hidden';

/** Pixel widths for each mode */
const WIDTHS: Record<SidebarMode, string> = {
  expanded: '16rem',   // w-64  (256px)
  icon: '4rem',    // w-16  (64px)
  hidden: '0px',
};

const STORAGE_KEY = 'sidebar_mode';

@Injectable({ providedIn: 'root' })
export class SidebarStateService {
  private modeSubject = new BehaviorSubject<SidebarMode>(this.loadMode());

  /** Observable of the full mode string */
  readonly mode$ = this.modeSubject.asObservable();

  /** Observable of the CSS left-offset string consumed by header + pages */
  readonly sidebarWidth$ = this.mode$.pipe(map(m => WIDTHS[m]));

  get mode(): SidebarMode { return this.modeSubject.value; }

  /** True when sidebar is completely off-screen (hidden) */
  get isCollapsed(): boolean { return this.modeSubject.value === 'hidden'; }

  /** Backwards-compat observable — true when hidden */
  readonly isCollapsed$ = this.mode$.pipe(map(m => m === 'hidden'));

  setMode(mode: SidebarMode): void {
    this.modeSubject.next(mode);
    localStorage.setItem(STORAGE_KEY, mode);
  }

  setCollapsed(hidden: boolean): void {
    this.setMode(hidden ? 'hidden' : 'expanded');
  }

  /**
   * Desktop: cycles  expanded → icon → expanded
   * Mobile:  toggles expanded ↔ hidden (no icon-only strip on small screens)
   */
  toggle(isMobile = false): void {
    const current = this.mode;
    if (isMobile) {
      this.setMode(current === 'hidden' ? 'expanded' : 'hidden');
      return;
    }
    // Desktop cycle: expanded → icon → expanded
    this.setMode(current === 'expanded' ? 'icon' : 'expanded');
  }

  private loadMode(): SidebarMode {
    const saved = localStorage.getItem(STORAGE_KEY) as SidebarMode | null;
    if (saved && saved in WIDTHS) return saved;
    // Default: expanded on desktop, hidden on mobile
    return window.innerWidth >= 1024 ? 'expanded' : 'hidden';
  }
}
