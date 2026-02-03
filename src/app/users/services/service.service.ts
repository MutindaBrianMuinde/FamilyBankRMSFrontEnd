import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';

export enum AccountType {
  CORE = 'CORE',
  CUSTOMER = 'CUSTOMER'
}

export enum SourceType {
  CORE = 'CORE',
  DESTINATION = 'DESTINATION'
}

export enum EntryType {
  DEBIT = 'DEBIT',
  CREDIT = 'CREDIT'
}

export enum AmountSource {
  MAIN_AMOUNT = 'MAIN_AMOUNT',
  PERCENTAGE = 'PERCENTAGE',
  FIXED = 'FIXED',
  COLUMN = 'COLUMN'
}

export enum TextPosition {
  BEGINNING = 'BEGINNING',
  END = 'END'
}

export enum TransactionCategory {
  MAIN = 'MAIN',
  CHARGE = 'CHARGE'
}

export interface NarrationConfig {
  customText: string;
  columnName: string;
  textPosition: TextPosition;
  separator: string;
  useColumn: boolean;
  useCustomText: boolean;
}

export interface GlEntryConfig {
  entryType: EntryType;
  accountType: AccountType;
  entryOrder: number;
  amountSource: AmountSource;
  percentageValue?: number;
  fixedAmount?: number;
  amountColumn?: string;
  narrationConfig: NarrationConfig;
}

export interface HttumConfig {
  id?: number;
  transactionCategory: string;
  moduleTypeId: number;
  sourceType: string;
  customerAccountColumn: string;
  glEntryConfigs: GlEntryConfig[];
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  moduleTypeName?: string;
  glEntriesCount?: number;
}

export interface ModuleType {
  id: number;
  name: string;
}

export interface Column {
  id: number;
  columnName: string;
  headerName: string;
  dataType: string;
  status: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class ServiceService {

  constructor(
    private _http: HttpClient
  ) { }

  // Reconciliation Services
  public initReconDate(body: { moduleTypeId: number; reconDate: string }): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/init`;
    return this._http.post<any>(allUrl, body);
  }

  public checkExists(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/check-exists`;
    return this._http.get<any>(allUrl, { params });
  }

  //Variance Services
  //Compute Variance 
  public computeVariance(params: {moduleTypeId: any, date: any}): Observable<any>{
    const url = `${environment.baseUrl}/api/v1/variance-calculation`
    return this._http.post<any>(url, params)
  }

  //Get Variance computed on specific Dates
  public getVariancebyDate(params: {moduleTypeId: any, date: any, page: number, size: number }): Observable<any>{
    const url = `${environment.baseUrl}/api/v1/variance-calculation/fetch-by-date`
    return this._http.get<any>(url, {params})
  }

  //Get Variance History
  public fetchVarianceHistory(params: {moduleTypeId: any, page: number, size: number }): Observable<any>{
    const url = `${environment.baseUrl}/api/v1/variance-calculation/all`
    return this._http.get<any>(url, {params})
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
  createHTTUM(postDetails: any) {
    const API_URL = `${environment.baseUrl}/api/httum-config`;
    const headers = new HttpHeaders().set("Accept", "application/json");
    const requestBody = postDetails;
    return this._http.post(API_URL, requestBody, { headers }).pipe(
    map((response) => {
      return {
        data: response,
      };
    }),
    );
  }

  updateHTTUM(httumConfigId: Number, postDetails: any) {
    const API_URL = `${environment.baseUrl}/api/httum-config/${httumConfigId}`;
    const headers = new HttpHeaders().set("Accept", "application/json");
    const requestBody = postDetails;
    return this._http.put(API_URL, requestBody, { headers }).pipe(
    map((response) => {
      return {
        data: response,
      };
    }),
    );
  }

  verifyHTTUM(Id: number) {
    let API_URL = `${environment.baseUrl}/api/httum-config/${Id}/approve`
    const params = {
      Id
    };
    return this._http.put<any>(API_URL, { params });
  }

  deleteHTTUM(id: number) {
    return this._http.delete<any>(`${environment.baseUrl}/api/httum-config/delete/${id}`);
  }

  fetchHTTUM(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config`;
    return this._http.get<any>(API_URL, { params });
  }

  fetchModules(): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config/module-types`;
    return this._http.get<any>(API_URL, { });
  }

  fetchColumns(): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config/available-columns`;
    return this._http.get<any>(API_URL, { });
  }

  //Transactions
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
  


}