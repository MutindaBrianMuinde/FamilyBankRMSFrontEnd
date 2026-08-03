import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';
import { Observable } from 'rxjs';
import { AuditCategory, AuditSeverity, AuditStatus } from '../data/audit-data';

export interface AuditFilterParams {
  from?:      string;         // ISO-8601 instant
  to?:        string;         // ISO-8601 instant
  category?:  AuditCategory;
  severity?:  AuditSeverity;
  status?:    AuditStatus;
  actor?:     string;
  resource?:  string;
  page:       number;
  size:       number;
  sortBy:     string;
  direction:  string;
}

@Injectable({ providedIn: 'root' })
export class AuditService {
  /** v2 endpoint — fully featured filter API. */
  private readonly base = `${environment.apiUrl}/api/v2/audit`;

  /** Legacy v1 — kept so un-migrated components (e.g. account-details) still compile. */
  private readonly legacyBase = `${environment.apiUrl}/api/v1/audit`;

  constructor(private http: HttpClient) {}

  /**
   * Primary query method used by the Audit Trail page.
   * Sends all active filter state in a single GET call.
   * Undefined/null params are omitted so the backend treats them as "no filter".
   */
  filter(params: AuditFilterParams): Observable<any> {
    let p = new HttpParams()
      .set('page',      String(params.page))
      .set('size',      String(params.size))
      .set('sortBy',    params.sortBy)
      .set('direction', params.direction);

    if (params.from)             p = p.set('from',     params.from);
    if (params.to)               p = p.set('to',       params.to);
    if (params.category)         p = p.set('category', params.category);
    if (params.severity)         p = p.set('severity', params.severity);
    if (params.status)           p = p.set('status',   params.status);
    if (params.actor?.trim())    p = p.set('actor',    params.actor.trim());
    if (params.resource?.trim()) p = p.set('resource', params.resource.trim());

    return this.http.get(`${this.base}/filter`, { params: p });
  }

  /**
   * @deprecated  Legacy method — kept for account-details and other components
   *              not yet migrated to the v2 filter endpoint.
   */
  getAllByDate(
    date: string,
    page: number,
    size: number,
    sortBy: string,
    direction: string,
  ): Observable<any> {
    return this.http.get(`${this.legacyBase}/get-by-date`, {
      params: { date, page, size, sortBy, direction },
    });
  }
}
