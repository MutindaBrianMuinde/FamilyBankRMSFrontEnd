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

  private draftKey = 'initiateReconDraft';

  // Reconciliation Services
  public initReconDate(body: { moduleTypeId: number; reconDate: string }): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/init`;
    return this._http.post<any>(allUrl, body);
  }

  public checkExists(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/check-exists`;
    return this._http.get<any>(allUrl, { params });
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



  //HTTUM Services
  createHTTUM(body: { glMaintenanceId: number[]; reconDate: string; reason: string }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/request`, body);
  }

  updateHTTUM(id: number, body: { reason: string }) {
    return this._http.put<any>(`${environment.baseUrl}/api/v1/rollbacks/update-rollback?id=${id}`, body);
  }

  verifyHTTUM(body: { entityId: number; action: 'APPROVE' | 'REJECT'; remarks: string }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/verify-rollbacks`, body);
  }

  fetchHTTUM(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/rollbacks/get-all-roolbacks`;
    return this._http.get<any>(API_URL, { params });
  }

  generateHTTUMExcelReport(params: any): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };

    let API_URL = `${environment.baseUrl}/api/v1/mpesa/httm/download`;
    return this._http.get(API_URL, requestOptions).pipe(
      map((response) => {
        return {
          data: new Blob([response], { type: "octet/stream" }),
        };
      })
    );
  }

  generateAutoPostingHTTUMExcelReport(params: any): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };

    let API_URL = `${environment.baseUrl}/api/v1/mpesa/httm/autoposting/download`;
    return this._http.get(API_URL, requestOptions).pipe(
      map((response) => {
        return {
          data: new Blob([response], { type: "octet/stream" }),
        };
      })
    );
  }

  //Manual matching services
  getTransactions(date: string, moduleId: number, status: string, sourceType: 'SOURCE' | 'DESTINATION'): Observable<any> {
    return this._http.get(`${environment.baseUrl}/api/v1/analytics/transactions/by-source`, {
      params: {
        date,
        moduleId: moduleId.toString(),
        status,
        sourceType,
        page: '0',
        size: '200'
      }
    });
  }

  manualMatch(body: {
    transactionPairs: { leftTransactionId: number; rightTransactionId: number }[];
    reason: string;
    manualMatchAction: 'MATCH' | 'UNMATCH';
  }) {
    return this._http.post<any>(
      `${environment.baseUrl}/api/v1/manual-execution/manual-match`,
      body
    );
  }

  saveDraft(moduleType: { id: number; name: string }) {
    sessionStorage.setItem(this.draftKey, JSON.stringify(moduleType));
  }

  getDraft(): any | null {
    const json = sessionStorage.getItem(this.draftKey);
    return json ? JSON.parse(json) : null;
  }

  clearDraft() {
    sessionStorage.removeItem(this.draftKey);
  }

  fetchPendingManualExecutions(page = 0, size = 200): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/by-status`;

    const params = new HttpParams()
      .set('manualMatchStatus', 'PENDING')
      .set('page', page.toString())
      .set('size', size.toString());

    return this._http.get<any>(API_URL, { params });
  }

  fetchActiveManualRequests(page = 0, size = 200): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/by-status`;

    const params = new HttpParams()
      .set('manualMatchStatus', 'APPROVED')
      .set('page', page.toString())
      .set('size', size.toString());

    return this._http.get<any>(API_URL, { params });
  }

  fetchRejectedManualRequests(page = 0, size = 200): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/by-status`;

    const params = new HttpParams()
      .set('manualMatchStatus', 'REJECTED')
      .set('page', page.toString())
      .set('size', size.toString());

    return this._http.get<any>(API_URL, { params });
  }

  approveManualRequest(requestId: number): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/manual-match/review`;

    const payload = {
      transactionIds: [requestId],
      decision: 'APPROVED',
      comments: '' // optional for approval
    };

    return this._http.post<any>(API_URL, payload);
  }

  rejectManualRequest(requestId: number, reason: string): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/manual-match/review`;

    const payload = {
      transactionIds: [requestId],
      decision: 'REJECTED',
      comments: reason // mandatory for rejection
    };

    return this._http.post<any>(API_URL, payload);
  }
}