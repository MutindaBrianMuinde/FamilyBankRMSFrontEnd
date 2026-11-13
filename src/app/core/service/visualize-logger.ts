/**
 * VizLog — lightweight, namespaced console logging for the VISUALIZE dashboard flow.
 *
 * Traces a request end-to-end so the whole pipeline is visible in the browser console:
 *   chat submit → VISUALIZE frame → DashboardSpec → navigate → execute-bindings
 *   → per-binding response → per-widget data mapping → render state.
 *
 * It is deliberately self-contained (no Angular DI) so it can be called from components,
 * services and widgets alike. Flip {@link VizLog.enabled} to false to silence it in one place.
 */
const STYLE_HEADER = 'color:#fff;background:#7c3aed;border-radius:3px;padding:1px 6px;font-weight:600';
const STYLE_STEP = 'color:#7c3aed;font-weight:600';
const STYLE_OK = 'color:#059669;font-weight:600';
const STYLE_ERR = 'color:#dc2626;font-weight:600';
const STYLE_DIM = 'color:#6b7280';

export const VizLog = {
  /** Master switch — set to false to mute all VISUALIZE console output. */
  enabled: true,

  /** Internal timer store keyed by an arbitrary label. */
  _timers: new Map<string, number>(),

  /** Open a collapsible group for a stage of the flow. Always pair with {@link groupEnd}. */
  group(stage: string, summary?: string): void {
    if (!this.enabled) return;
    console.group(`%cVISUALIZE%c ${stage}${summary ? ' — ' + summary : ''}`, STYLE_HEADER, STYLE_STEP);
  },

  groupEnd(): void {
    if (this.enabled) console.groupEnd();
  },

  /** A step within the current stage. Pass any payload to inspect it. */
  step(label: string, data?: unknown): void {
    if (!this.enabled) return;
    if (data !== undefined) console.log(`%c▸ ${label}`, STYLE_STEP, data);
    else console.log(`%c▸ ${label}`, STYLE_STEP);
  },

  /** A successful outcome. */
  ok(label: string, data?: unknown): void {
    if (!this.enabled) return;
    if (data !== undefined) console.log(`%c✓ ${label}`, STYLE_OK, data);
    else console.log(`%c✓ ${label}`, STYLE_OK);
  },

  /** A non-fatal problem worth surfacing (e.g. a path that didn't resolve). */
  warn(label: string, data?: unknown): void {
    if (!this.enabled) return;
    console.warn(`%c⚠ ${label}`, STYLE_ERR, data ?? '');
  },

  /** A failure. */
  error(label: string, data?: unknown): void {
    if (!this.enabled) return;
    console.error(`%c✗ ${label}`, STYLE_ERR, data ?? '');
  },

  /** Start a timer under {@code key}. */
  time(key: string): void {
    if (this.enabled) this._timers.set(key, performance.now());
  },

  /** Stop the timer started with {@link time} and log the elapsed milliseconds. */
  timeEnd(key: string, label?: string): void {
    if (!this.enabled) return;
    const started = this._timers.get(key);
    if (started == null) return;
    const ms = Math.round(performance.now() - started);
    this._timers.delete(key);
    console.log(`%c⏱ ${label ?? key}: ${ms}ms`, STYLE_DIM);
  },
};
