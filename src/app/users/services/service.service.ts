import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';
@Injectable({
  providedIn: 'root'
})
export class ServiceService {

  constructor(
    private _http: HttpClient
  ) { }

  // Reconciliation Services
  // public initReconDate(body: { processingDate: string; moduleTypeId: number }): Observable<any> {
  //   const allUrl = `${environment.baseUrl}/api/v1/recon/init`;
  //   return this._http.post<any>(allUrl, body);
  // }

  public initReconDate(body: { reconDate: string; moduleTypeId: number }): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/init`;
    return this._http.post<any>(allUrl, body);
  }

  public getTransactionAnalytics(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/analytics/summary`;
    return this._http.get<any>(allUrl, { params });
  }

  public getByStatus(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/transactions`;
    return this._http.get<any>(API_URL, { params });
  }

  public fetchStatus(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/recon-status-config/fetch-by-module-type`;
    return this._http.get<any>(API_URL, { params });
  }

  public generateExcelReport(params: any): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };

    let API_URL = `${environment.baseUrl}/api/v1/analytics/download/excel`;
    return this._http.get(API_URL, requestOptions).pipe(
      map((response) => {
        return {
          data: new Blob([response], { type: "octet/stream" }),
        };
      })
    );
  }



  // Rollback Services
  createRollback(body: { glMaintenanceId: number[]; reconDate: string; reason: string }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/request`, body);
  }

  updateRollback(id: number, body: { reason: string }) {
    return this._http.put<any>(`${environment.baseUrl}/api/v1/rollbacks/update-rollback?id=${id}`, body);
  }

  verifyRollback(body: { entityId: number; action: 'APPROVE' | 'REJECT'; remarks: string }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/verify-rollbacks`, body);
  }

  fetchRollback(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/rollbacks/get-all-roolbacks`;
    return this._http.get<any>(API_URL, { params });
  }

  //manual matching
  public fetchExceptionTransactions(params: {
    date: string;
    moduleId: number;
    status: string;
    page: number;
    size: number;
  }): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/transactions`;

    const httpParams = new HttpParams()
      .set('date', params.date)
      .set('moduleId', params.moduleId)
      .set('status', params.status)
      .set('page', params.page)
      .set('size', params.size);

    return this._http.get<any>(API_URL, { params: httpParams });
  }
}