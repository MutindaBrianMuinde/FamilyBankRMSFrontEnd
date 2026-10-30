import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ManagementReportsService {
  private managementReportsUrl = `${environment.apiUrl}/api/v1/management-reports`;

  constructor(private http: HttpClient) { }

  getModulesByInitiationStatus(reconDate: string, initiated: boolean): Observable<any> {
    const params = new HttpParams()
      .set('reconDate', reconDate)
      .set('initiated', initiated.toString());

    return this.http.get<any>(`${this.managementReportsUrl}/modules-by-initiation-status`, { params });
  }

  getInitiationTrend(reconDate: string): Observable<any> {
    const params = new HttpParams().set('reconDate', reconDate);

    return this.http.get<any>(`${this.managementReportsUrl}/initiation-trend`, { params });
  }

  exportReport(reconDate: string, format: 'pdf' | 'excel'): Observable<any> {
    const params = new HttpParams()
      .set('reconDate', reconDate)
      .set('format', format);
    const headers = new HttpHeaders().append('Accept', 'application/octet-stream');

    return this.http.get(`${this.managementReportsUrl}/export`, {
      params,
      headers,
      responseType: 'blob',
    }).pipe(
      map((response) => ({
        data: new Blob([response], { type: format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      }))
    );
  }
}
