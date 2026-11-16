import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import {
  SavedDashboard,
  SaveDashboardRequest,
  UpdateDashboardRequest,
  SavedDashboardListResponse,
} from 'src/app/data/types/saved-dashboard.types';

/**
 * AiDashboardService
 *
 * HTTP client for the saved AI dashboards API.
 * Endpoints: /api/v1/ai/dashboards
 *
 * All responses follow the standard app ApiResponse envelope
 * { message, result, statusCode } — unwrapped via the private helper.
 */
@Injectable({ providedIn: 'root' })
export class AiDashboardService {

  private readonly base = `${environment.apiUrl}/api/v1/ai/dashboards`;

  constructor(private http: HttpClient) {}

  private unwrap<T>(obs: Observable<any>): Observable<T> {
    return obs.pipe(map(res => (res && 'result' in res ? res.result : res) as T));
  }

  /**
   * List all AI dashboards saved by the current user.
   * Returns paginated results (page is 0-based).
   */
  listDashboards(page = 0, size = 20): Observable<SavedDashboardListResponse> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.unwrap<SavedDashboardListResponse>(
      this.http.get(this.base, { params })
    );
  }

  /** Get a single saved dashboard by its backend id. */
  getDashboard(id: string): Observable<SavedDashboard> {
    return this.unwrap<SavedDashboard>(
      this.http.get(`${this.base}/${id}`)
    );
  }

  /** Save a new AI-generated dashboard for the current user. */
  saveDashboard(request: SaveDashboardRequest): Observable<SavedDashboard> {
    return this.unwrap<SavedDashboard>(
      this.http.post(this.base, request)
    );
  }

  /** Update the name and/or description of an existing saved dashboard. */
  updateDashboard(id: string, request: UpdateDashboardRequest): Observable<SavedDashboard> {
    return this.unwrap<SavedDashboard>(
      this.http.put(`${this.base}/${id}`, request)
    );
  }

  /** Delete a saved dashboard. */
  deleteDashboard(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  /** Pin or unpin a saved dashboard as a favourite. */
  setFavourite(id: string, favourite: boolean): Observable<SavedDashboard> {
    return this.unwrap<SavedDashboard>(
      this.http.put(`${this.base}/${id}/favourite`, { favourite })
    );
  }
}
