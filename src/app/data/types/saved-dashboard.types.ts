/**
 * Saved Dashboard Types
 *
 * Represents a user-saved AI-generated dashboard (persisted on the backend
 * per user) and the in-memory session state used to manage open tabs on
 * the landing dashboard during a browser session.
 */

import { DashboardSpec, ResolvedBindings } from './dashboard-spec.types';

// ── Persisted ─────────────────────────────────────────────────────────────────

/**
 * A dashboard saved by a user. Returned from GET /api/v1/ai/dashboards.
 * The spec field contains the full DashboardSpec — data is never stored here,
 * only the tool references and mapping paths.
 */
export interface SavedDashboard {
  id: string;
  userId: string;
  name: string;
  description?: string;
  spec: DashboardSpec;
  createdAt: string;
  updatedAt: string;
  lastRunAt?: string;
  /** Whether the user has pinned this dashboard as a favourite. */
  favourite?: boolean;
}

export interface SaveDashboardRequest {
  name: string;
  description?: string;
  spec: DashboardSpec;
}

export interface UpdateDashboardRequest {
  name?: string;
  description?: string;
}

export interface SavedDashboardListResponse {
  dashboards: SavedDashboard[];
  totalCount: number;
}

// ── Session (in-memory, never persisted) ─────────────────────────────────────

/**
 * One open tab on the landing dashboard. Created when the user confirms a
 * VISUALIZE response from the chat widget, or navigates from the manage page.
 * Cleared when the user logs out.
 */
export interface OpenDashboardTab {
  /** Temporary UUID for unsaved tabs; the backend savedId once saved. */
  id: string;
  /** Display label shown in the tab strip. */
  label: string;
  spec: DashboardSpec;
  /** Set after the user saves the dashboard — links tab to the backend record. */
  savedId?: string;
  /** True once the user has saved this tab to the backend. */
  isSaved: boolean;
  /**
   * Cached resolved data from the last tool execution. Re-executed when stale
   * (future phase — for now always re-fetches on tab activate).
   */
  resolvedData?: ResolvedBindings;
  /** ISO timestamp of last data resolution — used for stale detection later. */
  resolvedAt?: string;
}
