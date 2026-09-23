import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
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
}
