import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { DashboardSpec } from 'src/app/data/types/dashboard-spec.types';
import { OpenDashboardTab, SavedDashboard } from 'src/app/data/types/saved-dashboard.types';

/**
 * AiDashboardSessionService
 *
 * Manages in-memory session state for AI-generated dashboards. Nothing here
 * is persisted — the service is cleared on logout. It acts as the bridge
 * between three entry points:
 *   1. Chat widget  → user confirms VISUALIZE frame → queues spec here
 *   2. Manage page  → user clicks Open on a saved dashboard → queues here
 *   3. New canvas   → user submits a prompt → queues intent here
 *
 * The LandingComponent consumes the queued spec on ngOnInit and renders the
 * appropriate tab.
 */
@Injectable({ providedIn: 'root' })
export class AiDashboardSessionService {

  // ── Queued spec (consumed once by LandingComponent on navigation) ─────────

  private _pendingSpec: { spec: DashboardSpec; savedId?: string } | null = null;

  /**
   * Queue a DashboardSpec to be picked up by LandingComponent after navigation.
   * Call this before Router.navigate(['/recon-dashboard/home']).
   */
  queueSpec(spec: DashboardSpec, savedId?: string): void {
    this._pendingSpec = { spec, savedId };
  }

  /**
   * Consume the queued spec. Called once by LandingComponent on init.
   * Returns null if nothing was queued.
   */
  consumeQueuedSpec(): { spec: DashboardSpec; savedId?: string } | null {
    const pending = this._pendingSpec;
    this._pendingSpec = null;
    return pending;
  }

  // ── Open tabs (the tab strip on the landing dashboard) ───────────────────

  private readonly _tabs$ = new BehaviorSubject<OpenDashboardTab[]>([]);
  private readonly _activeTabIndex$ = new BehaviorSubject<number>(0);

  get tabs$(): Observable<OpenDashboardTab[]> {
    return this._tabs$.asObservable();
  }

  get tabs(): OpenDashboardTab[] {
    return this._tabs$.getValue();
  }

  get activeTabIndex$(): Observable<number> {
    return this._activeTabIndex$.asObservable();
  }

  get activeTabIndex(): number {
    return this._activeTabIndex$.getValue();
  }

  /**
   * Add a new unsaved AI dashboard tab (from chat VISUALIZE confirmation or new canvas).
   * Automatically activates the new tab.
   * Tab index 0 is always the default system dashboard; AI tabs start at index 1.
   */
  addTab(spec: DashboardSpec, savedId?: string): OpenDashboardTab {
    const tab: OpenDashboardTab = {
      id: savedId ?? crypto.randomUUID(),
      label: spec.title,
      spec,
      savedId,
      isSaved: !!savedId,
    };
    const current = this._tabs$.getValue();
    this._tabs$.next([...current, tab]);
    // Activate the new tab: AI tabs are offset by 1 (index 0 = default dashboard)
    this._activeTabIndex$.next(current.length + 1);
    return tab;
  }

  /** Open a saved dashboard from the manage page. Reuses the tab if already open. */
  openSavedDashboard(saved: SavedDashboard): void {
    const existing = this._tabs$.getValue().findIndex(t => t.savedId === saved.id);
    if (existing !== -1) {
      // Already open — just activate it
      this._activeTabIndex$.next(existing + 1);
      return;
    }
    this.addTab(saved.spec, saved.id);
  }

  /** Activate a tab by its index (0 = default dashboard, 1+ = AI tabs). */
  setActiveTabIndex(index: number): void {
    this._activeTabIndex$.next(index);
  }

  /** Close an AI tab by its index in the AI tabs array (0-based within AI tabs). */
  closeTab(aiTabIndex: number): void {
    const current = [...this._tabs$.getValue()];
    if (aiTabIndex < 0 || aiTabIndex >= current.length) return;
    current.splice(aiTabIndex, 1);
    this._tabs$.next(current);
    // If the closed tab was active, fall back to the default dashboard
    const activeAiIndex = this._activeTabIndex$.getValue() - 1;
    if (activeAiIndex >= aiTabIndex) {
      this._activeTabIndex$.next(Math.max(0, this._activeTabIndex$.getValue() - 1));
    }
  }

  /**
   * Update a tab after the user saves it — links the in-memory tab to the
   * backend record and marks it as saved.
   */
  markTabSaved(tabId: string, savedId: string, name: string): void {
    const current = this._tabs$.getValue().map(t =>
      t.id === tabId ? { ...t, savedId, isSaved: true, label: name, id: savedId } : t
    );
    this._tabs$.next(current);
  }

  /** Update the tab label (e.g. after rename on the manage page). */
  updateTabLabel(savedId: string, name: string): void {
    const current = this._tabs$.getValue().map(t =>
      t.savedId === savedId ? { ...t, label: name } : t
    );
    this._tabs$.next(current);
  }

  /** Clear all tabs and reset to default dashboard. Called on logout. */
  reset(): void {
    this._tabs$.next([]);
    this._activeTabIndex$.next(0);
    this._pendingSpec = null;
  }
}
