import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';
@Injectable({
  providedIn: 'root'
})
export class B2cService {

  constructor(
    private _http: HttpClient
  ) { }
  
  initReconDate(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/init`;
    return this._http.post<any>(allUrl, {}, { params });
  }
  
  public getTransactionAnalytics(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/all/analytics`;
    return this._http.get<any>(allUrl, { params });
  }

  public getWebTransactionAnalytics(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/all/web-analytics`;
    return this._http.get<any>(allUrl, { params });
  }
  
  public getByStatus(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/fetch-by-status`;
    return this._http.get<any>(allUrl, { params });
  }

  public getSpillovers(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/fetch-spillovers`;
    return this._http.get<any>(allUrl, { params });
  }

  public getPaidIn(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/fetch-paidin`;
    return this._http.get<any>(allUrl, { params });
  }

  public getFinCharges(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/all/fetch-fin-charges`;
    return this._http.get<any>(allUrl, { params });
  }

  public getFinChargesCount(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/fin-charges-count`;
    return this._http.get<any>(allUrl, { params });
  }
  
  public verifyExceptions(params: any, exceptionsRrn: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/imt-b2c/update-exception`;
  
    const headers = new HttpHeaders().set("Accept", "application/json");
    const requestBody = exceptionsRrn;
    return this._http.put(API_URL, requestBody, { params }).pipe(
      map((response) => {
        return {
          data: response,
        };
      }),
    );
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
  
    let API_URL = `${environment.baseUrl}/api/v1/imt-b2c/download/excel`;
    return this._http.get(API_URL, requestOptions).pipe(
      map((response) => {
        return {
          data: new Blob([response], { type: "octet/stream" }),
        };
      })
    );
  }
  

  findTipsReconRecords(params) {
    const allUrl = `${environment.baseUrl}/api/v1/recon-management/allRecordsByType`;
    return this._http.get<any>(allUrl, {params});
  }
  
  public globalSearch(params): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/search-by-any-field`;
    return this._http.get<any[]>(allUrl, { params });
  }

  public getSummary(params): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/get-summary`;
    return this._http.get<any[]>(allUrl, { params });
  }

  public initRollback(params: { reconDate: string; reason: string }): Observable<any>{
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/initiate-rollback`;
    return this._http.post<any>(allUrl, params);
  }

  public getRollbacks(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/imt-b2c/all-rollbacks`;
    return this._http.get<any[]>(allUrl, { params });
  }


  public cancelrollBackRecords(requestId: { id: number }): Observable<any> {
    const params = new HttpParams()
      .set('id', requestId.id.toString())
      .set('action', 'Cancel');
    const headers = new HttpHeaders().set('Accept', 'application/json');
    return this._http.put(`${environment.baseUrl}/api/v1/imt-b2c/review-and-execute-rollback`, null, { headers, params }).pipe(
      map((response) => {
        return {
          data: response,
        };
      })
    );
  }

  public approverollBackRecords(requestId: { id: number }): Observable<any> {
    const params = new HttpParams()
      .set('id', requestId.id.toString())
      .set('action', 'Approve');
    const headers = new HttpHeaders().set('Accept', 'application/json');
    return this._http.put(`${environment.baseUrl}/api/v1/imt-b2c/review-and-execute-rollback`, null, { headers, params }).pipe(
      map((response) => {
        return {
          data: response,
        };
      })
    );
  }

}