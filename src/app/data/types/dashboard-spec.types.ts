/**
 * Dashboard Spec Types
 *
 * These interfaces define the DashboardSpec format produced by the Brain LLM
 * during VISUALIZE intent processing. The spec is declarative — it stores
 * tool references and data mapping paths, never actual data. Live data is
 * fetched at render time by the DashboardRuntimeService.
 */

// ── Layout ────────────────────────────────────────────────────────────────────

export interface DashboardLayout {
  type: 'grid';
  columns: 1 | 2 | 3 | 4;
}

// ── Data Bindings ─────────────────────────────────────────────────────────────

/**
 * A single data-fetching unit. One DataBinding → one tool execution →
 * data shared by one or more widgets via dataSource reference.
 * The LLM amalgamates intents sharing the same tool + params into one binding.
 */
export interface DataBinding {
  /** Unique id within this spec. Widgets reference this via dataSource. */
  id: string;
  /** compositeToolId of the tool in the tool registry. */
  toolId: string;
  /** LLM-inferred or user-provided parameters for the tool call. */
  params?: Record<string, any>;
}

// ── Widget Types ──────────────────────────────────────────────────────────────

export type WidgetComponentType =
  | 'kpi-card-row'
  | 'bar-chart'
  | 'donut-chart'
  | 'line-chart'
  | 'data-table'
  | 'breakdown-card-list'
  | 'stat-summary-card'
  | 'recon-status-band';

/**
 * A single widget in the dashboard grid.
 * dataMapping paths use dot-notation against the tool's response body
 * e.g. "result.summary.matched.count"
 */
export interface WidgetSpec {
  id: string;
  componentType: WidgetComponentType;
  title: string;
  subtitle?: string;
  /** Number of grid columns this widget spans (default: 1). */
  colspan?: 1 | 2 | 3 | 4;
  /** Row height multiplier (default: 1). */
  rowspan?: 1 | 2;
  /** id of a DataBinding in this spec's dataBindings array. */
  dataSource: string;
  /**
   * Maps widget-specific field names → dot-notation paths into the binding's
   * response body. String values are resolved as paths; arrays of strings are
   * resolved element-wise; objects are resolved recursively.
   *
   * Example for donut-chart:
   * {
   *   "series": ["result.summary.matched.count", "result.summary.exception.count"],
   *   "labels": ["Matched", "Exceptions"]
   * }
   */
  dataMapping: Record<string, any>;
  /** Visual/behavioural configuration: colors, icons, column defs, etc. */
  props: Record<string, any>;
}

// ── The Spec ──────────────────────────────────────────────────────────────────

export interface DashboardSpec {
  specVersion: '1.0';
  title: string;
  description?: string;
  layout: DashboardLayout;
  dataBindings: DataBinding[];
  widgets: WidgetSpec[];
}

// ── Binding Resolution (runtime, not persisted) ───────────────────────────────

export interface BindingResult {
  bindingId: string;
  success: boolean;
  data: any;
  error?: string;
}

/** Map of bindingId → result, populated by DashboardRuntimeService. */
export type ResolvedBindings = Record<string, BindingResult>;

export type WidgetLoadState = 'loading' | 'ready' | 'error';
