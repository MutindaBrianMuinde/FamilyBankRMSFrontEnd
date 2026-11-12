import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import {
  DashboardSpec,
  DataBinding,
  BindingResult,
  ResolvedBindings,
  WidgetSpec,
} from 'src/app/data/types/dashboard-spec.types';

/**
 * DashboardRuntimeService
 *
 * Responsible for executing DataBindings and mapping resolved data to widgets.
 * Acts as the data layer for the DashboardRendererComponent.
 *
 * Key design decisions:
 * - All bindings in a spec are executed in parallel (forkJoin) for performance.
 * - Per-binding errors are caught and surfaced as BindingResult.success=false,
 *   so a single failing tool doesn't prevent the rest of the dashboard from rendering.
 * - Data mapping uses dot-notation path resolution — the same path format the
 *   Brain LLM writes into DashboardSpec.widgets[n].dataMapping.
 * - This service does not hold state — it is stateless and reusable per call.
 */
@Injectable({ providedIn: 'root' })
export class DashboardRuntimeService {

  private readonly baseUrl = `${environment.apiUrl}/api/v1/ai/dashboard`;

  constructor(private http: HttpClient) {}

  /**
   * Execute all DataBindings in a DashboardSpec in parallel.
   * Returns a map of bindingId → BindingResult.
   * Never throws — per-binding errors are captured in the result.
   */
  resolveBindings(spec: DashboardSpec, conversationId: string): Observable<ResolvedBindings> {
    if (!spec.dataBindings?.length) {
      return of({});
    }

    const requests$: Observable<ResolvedBindings>[] = spec.dataBindings.map(binding =>
      this.executeBinding(binding, conversationId).pipe(
        map(data => ({
          [binding.id]: { bindingId: binding.id, success: true, data } as BindingResult,
        })),
        catchError(err => of({
          [binding.id]: {
            bindingId: binding.id,
            success: false,
            data: null,
            error: err?.error?.message ?? err?.message ?? 'Tool execution failed',
          } as BindingResult,
        }))
      )
    );

    return forkJoin(requests$).pipe(
      map(results => Object.assign({}, ...results))
    );
  }

  /**
   * Map resolved binding data to a specific widget using its dataMapping config.
   * Returns null if the binding failed or data is unavailable.
   *
   * dataMapping values can be:
   *   - A dot-notation string path: "result.summary.matched.count"
   *   - An array of paths (each resolved individually): ["result.summary.matched.count", ...]
   *   - An object (resolved recursively)
   *   - A literal non-string value (returned as-is)
   */
  mapWidgetData(widget: WidgetSpec, resolved: ResolvedBindings): any {
    const result = resolved[widget.dataSource];
    if (!result?.success || result.data == null) return null;
    return this.resolveMapping(widget.dataMapping, result.data);
  }

  // ── Private helpers ───────────────────────────────────────────────────────

  private executeBinding(binding: DataBinding, conversationId: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/execute-bindings`, {
      conversationId,
      bindings: [{
        bindingId: binding.id,
        toolId: binding.toolId,
        params: binding.params ?? {},
      }],
    }).pipe(
      map((res: any) => {
        const result = res?.results?.[0];
        if (!result?.success) {
          throw new Error(result?.error ?? 'Binding execution failed');
        }
        return result.data;
      })
    );
  }

  /**
   * Recursively resolve a dataMapping value against a data object.
   *
   * Rules:
   *   string  → resolve as dot-notation path against data
   *   string[] → resolve each element as a path, return resolved array
   *   object  → resolve each value recursively, return resolved object
   *   other   → return as-is (literal number, boolean, null, etc.)
   */
  private resolveMapping(mapping: any, data: any): any {
    if (mapping === null || mapping === undefined) {
      return mapping;
    }
    if (typeof mapping === 'string') {
      return this.resolvePath(data, mapping);
    }
    if (Array.isArray(mapping)) {
      return mapping.map(item => this.resolveMapping(item, data));
    }
    if (typeof mapping === 'object') {
      const resolved: Record<string, any> = {};
      for (const [key, value] of Object.entries(mapping)) {
        resolved[key] = this.resolveMapping(value, data);
      }
      return resolved;
    }
    // Literal value (number, boolean) — return as-is
    return mapping;
  }

  /**
   * Resolve a dot-notation path against an object.
   * e.g. resolvePath({ result: { summary: { matched: { count: 42 } } } }, "result.summary.matched.count")
   * → 42
   * Returns undefined if any segment is missing.
   */
  private resolvePath(obj: any, path: string): any {
    if (!path || obj == null) return undefined;
    return path.split('.').reduce((acc, key) => {
      if (acc == null) return undefined;
      return acc[key];
    }, obj);
  }
}
