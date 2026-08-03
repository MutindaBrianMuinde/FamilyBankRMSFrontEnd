import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class AuditService {
  private url = environment.apiUrl + '/api/v1/audit';

  constructor(private _http: HttpClient) {}

  getAllByDate(
    date: string,
    page: number,
    size: number,
    sortBy: string,
    direction: string,
  ): Observable<any> {
    return this._http.get(`${this.url}/get-by-date`, {
      params: { date, page, size, sortBy, direction },
    });
  }

  getByRange(
    from: string,
    to: string,
    page: number,
    size: number,
    sortBy: string,
    direction: string,
  ): Observable<any> {
    return this._http.get(`${this.url}/get-by-range`, {
      params: { from, to, page, size, sortBy, direction },
    });
  }

  getByFilters(filters: {
    from?: string;
    to?: string;
    category?: string;
    severity?: string;
    status?: string;
    actor?: string;
    resource?: string;
    page: number;
    size: number;
    sortBy: string;
    direction: string;
  }): Observable<any> {
    return this._http.get(`${this.url}/filter`, { params: filters as any });
  }
}
