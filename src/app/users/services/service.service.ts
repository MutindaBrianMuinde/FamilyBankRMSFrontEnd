import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, catchError, map, tap, throwError } from 'rxjs';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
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

export enum SourceCategory {
  SOURCE = 'SOURCE',
  BRIDGE = 'BRIDGE',
  DESTINATION = 'DESTINATION',
  OTHER = 'OTHER',
  SETTLEMENT = 'SETTLEMENT',
  COMMISSION = 'COMMISSION',
  SUMMARY = 'SUMMARY',
  SWEEPING_SUMMARY = 'SWEEPING SUMMARY',
  REVENUE_COLLECTION = 'REVENUE COLLECTION',
  TAX_CODES = 'TAX CODES',
  PRN_BREAKDOWN = 'PRN BREAKDOWN'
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
  instrumentNo: string;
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
  sourceCode: string;
  uploadStat: string;
  ccyCd: string;
  txnCode: string;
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
    private _http: HttpClient,
    private snackbar: NotificationToastService,
    private tokenStorageService: TokenStorageService,
  ) { }

  handleResponse({ showSuccess = true }: { showSuccess?: boolean; } = {}) {
    return (source$: Observable<any>) =>
      source$.pipe(
        tap((response: any) => {
          if (showSuccess && response) {
            const successMsg = response.message ?? response?.result?.message ?? 'Success';
            this.snackbar.alertSuccess(successMsg);
          }
        }),
        catchError((error) => {
          const errorMsg = error?.error?.message ?? error?.message ?? 'Something went wrong';
          this.snackbar.alertError(errorMsg);
          return throwError(() => error);
        })
      );
  }

  private draftKey = 'initiateReconDraft';

  // Reconciliation Services
  public initReconDate(body: { moduleTypeId: number;reconDate?: string;
  startDate?: string;
  endDate?: string;
  sessionId?: number;
  proceedOnFileMiss?: boolean; }): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/init`;
    return this._http.post<any>(allUrl, body);
  }

  public dateDecison(body: { moduleTypeId: any; proceed: boolean }): Observable<any> {
    const url = `${environment.baseUrl}/api/v1/recon/date-decision`;

    return this._http.post<any>(url, body);
  }

  public checkExists(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/check-exists`;
    return this._http.get<any>(allUrl, { params });
  }

  public getReconProgress(moduleTypeId: number): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/init/progress`;
    return this._http.get<any>(allUrl, { params: { moduleTypeId } });
  }

  public getReconMgtStatus(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/recon/status`;
    return this._http.get<any>(allUrl, { params });
  }

  //Variance Services
  //Compute Variance 
  public computeVariance(params: { moduleTypeId: any; date: any }, showSuccess: boolean = true): Observable<any> {
    const url = `${environment.baseUrl}/api/v1/variance-calculation`;

    const httpParams = new HttpParams()
      .set('moduleTypeId', params.moduleTypeId)
      .set('date', params.date);

    return this._http.post<any>(url, null, { params: httpParams }).pipe(this.handleResponse({ showSuccess }));
  }
  //Get Variance computed on specific Dates
  public getVariancebyDate(params: { moduleTypeId: any, date: any, page: number, size: number }, showSuccess: boolean = true): Observable<any> {
    const url = `${environment.baseUrl}/api/v1/variance-calculation/fetch-by-date`
    return this._http.get<any>(url, { params }).pipe(this.handleResponse({ showSuccess }));
  }

  //Get Variance History
  public fetchVarianceHistory(params: { moduleTypeId: any, page: number, size: number }): Observable<any> {
    const url = `${environment.baseUrl}/api/v1/variance-calculation/all`
    return this._http.get<any>(url, { params })
  }

  public getTransactionAnalytics(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/analytics/summary`;
    return this._http.get<any>(allUrl, { params });
  }

  public getBranchTransactionAnalytics(params: any): Observable<any> {
    const allUrl = `${environment.baseUrl}/api/v1/analytics/branch/summary`;
    return this._http.get<any>(allUrl, { params });
  }

  public getByStatus(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/transactions`;
    return this._http.get<any>(API_URL, { params });
  }

  public getBranchTransactionsByStatus(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/branch/transactions`;
    return this._http.get<any>(API_URL, { params });
  }

  public fetchStatus(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/recon-status-config/fetch-by-module-type`;
    return this._http.get<any>(API_URL, { params });
  }

  public fetchModules(params: HttpParams, returnAccessibleModulesOnly?: boolean): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/module-type/getAll`;
   
    //In Bank User Pages, only granted modules should be returned
    //append the policyIds in the GET Request
    if (returnAccessibleModulesOnly) {
      const policyIds = this.tokenStorageService
        .getPolicies()
        .map(policy => policy?.policyDetails?.id)
        .filter(id => !!id);

      policyIds.forEach(id => {
        params = params.append('policyIds', id);
      });
    }
    console.log("Final httpParams", params);

    return this._http.get<any>(API_URL, { params: params });
  }

  public getBySource(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/transactions/by-source`;
    return this._http.get<any>(API_URL, { params });
  }

  public getBranchTransactionsBySource(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/branch/transactions/by-source`;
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

  public generateSummaryExcelReport(params: any): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };

    let API_URL = `${environment.baseUrl}/api/v1/summary/get-summary-file`;
    return this._http.get(API_URL, requestOptions).pipe(
      map((response) => {
        return {
          data: new Blob([response], { type: "octet/stream" }),
        };
      })
    );
  }

  public getSummaryPreviewValues(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/summary/preview-values`;
    return this._http.get<any>(API_URL, { params });
  }

  public globalSearch(params): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/transactions/search`;
    return this._http.get<any[]>(API_URL, { params });
  }

  public branchGlobalSearch(params): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/analytics/branch/transactions/search`;
    return this._http.get<any[]>(API_URL, { params });
  }

  public getBranchesByModuleType(moduleTypeId: number): Observable<any[]> {
    const API_URL = `${environment.baseUrl}/api/v1/recon-branches/module-type/${moduleTypeId}`;
    return this._http.get<any>(API_URL).pipe(
      map((response) => response?.data || response?.content || response || []),
      map((rows: any[]) => Array.isArray(rows) ? rows : [])
    );
  }

  getAllFileSources(page = 0, size = 1000, sortBy = 'id', direction = 'desc'): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
  
    return this._http.get(`${environment.baseUrl}/api/v1/source-locations`, { params });
  }



  // Rollback Services
  createReconRollback(body: { moduleTypeId: number[]; reconDate: string; reason: string }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/request`, body);
  }

  createSettlementRollback(body: { moduleTypeId: number[]; reconDate: string; reason: string }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/request-settlement-rollback`, body);
  }

  updateRollback(id: number, body: { moduleTypeId: number[]; reconDate: string; reason: string }) {
    return this._http.put<any>(`${environment.baseUrl}/api/v1/rollbacks/update-rollback?id=${id}`, body);
  }

  verifyReconRollback(body: { entityId: number; action: 'APPROVE' | 'REJECT'; remarks: string, moduleTypeId: number }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/verify-rollbacks`, body);
  }

  verifySettlementRollback(body: { entityId: number; action: 'APPROVE' | 'REJECT'; remarks: string, moduleTypeId: number }) {
    return this._http.post<any>(`${environment.baseUrl}/api/v1/rollbacks/verify-rollbacks-settlement`, body);
  }

  fetchRollbackById(id: number): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/rollbacks/get-roll-backs-by-id`;
    const params = {
      id
    };
    return this._http.get<any>(API_URL, { params });
  }

  fetchRollback(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/rollbacks/get-all-roolbacks`;
    return this._http.get<any>(API_URL, { params });
  }



  //Upload File Services
  postHttum(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/httum/post`;
    return this._http.post<any>(API_URL, {}, { params });
  }
  updateHTTUM(particularId: number, postDetails: any) {
    const API_URL = `${environment.baseUrl}/api/v1/httum/update/${particularId}`;
    const headers = new HttpHeaders().set('Accept', 'application/json');

    return this._http.put(API_URL, postDetails, { headers }).pipe(
      map(response => ({
        data: response
      }))
    );
  }
  verifyHTTUM(exceptionsRrn: any) {
    const API_URL = `${environment.baseUrl}/api/v1/httum/verify`;

    const headers = new HttpHeaders().set("Accept", "application/json");
    const requestBody = exceptionsRrn;
    return this._http.put(API_URL, requestBody, {}).pipe(
      map((response) => {
        return {
          data: response,
        };
      }),
    );
  }
  verifyHTTUMExceptions(exceptionsRrn: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/httum/verify/exceptions`;

    const headers = new HttpHeaders().set("Accept", "application/json");
    const requestBody = exceptionsRrn;
    return this._http.put(API_URL, requestBody, {}).pipe(
      map((response) => {
        return {
          data: response,
        };
      }),
    );
  }
  markHTTUMExceptions(exceptionsRrn: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/httum/mark/exceptions`;

    const headers = new HttpHeaders().set("Accept", "application/json");
    const requestBody = exceptionsRrn;
    return this._http.put(API_URL, requestBody, {}).pipe(
      map((response) => {
        return {
          data: response,
        };
      }),
    );
  }
  fetchHTTUMTransactions(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/httum/transactions`;
    return this._http.get<any>(API_URL, { params });
  }
  fetchAllHTTUM(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/httum/all/paginated`;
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

    let API_URL = `${environment.baseUrl}/api/v1/httum/download`;
    return this._http.get(API_URL, requestOptions).pipe(
      map((response) => {
        return {
          data: new Blob([response], { type: "octet/stream" }),
        };
      })
    );
  }
  public globalHTTUMSearch(params): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/httum/search`;
    return this._http.get<any[]>(API_URL, { params });
  }





  //Upload File Config Services
  createHTTUMConfig(postDetails: any) {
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

  updateHTTUMConfig(httumConfigId: Number, postDetails: any) {
    const API_URL = `${environment.baseUrl}/api/httum-config/update/${httumConfigId}`;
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

  verifyHTTUMConfig(id: number) {
    let API_URL = `${environment.baseUrl}/api/httum-config/${id}/approve`
    const params = {
      id
    };
    return this._http.post<any>(API_URL, { params });
  }

  deleteHTTUMConfig(id: number) {
    return this._http.delete<any>(`${environment.baseUrl}/api/httum-config/delete/${id}`);
  }

  fetchHTTUMConfig(params: any): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config`;
    return this._http.get<any>(API_URL, { params });
  }

  fetchHTTUMConfigById(id: number): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config/${id}`;
    return this._http.get<any>(API_URL, {});
  }

  fetchColumnsConfig(): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config/available-columns`;
    return this._http.get<any>(API_URL, {});
  }

  public globalHTTUMConfigSearch(params): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/httum-config/search/config`;
    return this._http.get<any[]>(API_URL, { params });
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

  getTransactionPairs(page: number = 0, size: number = 20, date?: string | null, moduleTypeId?: number | null): Observable<any> {
    const params: any = {
      page: page.toString(),
      size: size.toString()
    };

    if (date) {
      params.date = date;
    }

    if (moduleTypeId != null) {
      params.moduleTypeId = moduleTypeId.toString();
    }

    return this._http.get(`${environment.baseUrl}/api/v1/manual-execution/transactions/pairs`, {
      params
    });
  }

  getTransactionsForManualMatching(
    reconDate: string,
    moduleId: number,
    page?: number,
    size?: number,
    glMaintenanceId?: number,
    sessionId?: number,
    sortFields?: string[],
    sortDirection?: 'asc' | 'desc',
    searchTerm?: string
  ): Observable<any> {
    const params: any = {
      reconDate,
      moduleId: moduleId.toString()
    };

    if (page != null) {
      params.page = page.toString();
    }

    if (size != null) {
      params.size = size.toString();
    }

    if (glMaintenanceId != null) {
      params.glMaintenanceId = glMaintenanceId.toString();
    }

    if (sessionId != null) {
      params.sessionId = sessionId.toString();
    }

    if (Array.isArray(sortFields) && sortFields.length > 0) {
      params.sortFields = sortFields.join(',');
    }

    if (sortDirection) {
      params.sortDirection = sortDirection;
    }

    if (searchTerm) {
      params.searchTerm = searchTerm;
    }

    return this._http.get(`${environment.baseUrl}/api/v1/manual-execution/transactions/`, {
      params
    });
  }

  getActiveGlMaintenanceByModuleType(moduleTypeId: number): Observable<any> {
    return this._http.get(`${environment.baseUrl}/api/v1/gl-maintenance/module-type/${moduleTypeId}`);
  }

  getLatestSuccessfulReconDate(moduleTypeId: number, sessionId?: number): Observable<any> {
    const params: any = {
      moduleTypeId: moduleTypeId.toString()
    };

    if (sessionId != null) {
      params.sessionId = sessionId.toString();
    }

    return this._http.get(`${environment.baseUrl}/api/v1/recon-management/latest-successful-recon-date`, {
      params
    });
  }

  manualMatch(body: {
    moduleTypeId: number;
    transactionPairs?: { leftTransactionId: number; rightTransactionId: number }[];
    transactionIds?: number[];
    reason: string;
    manualMatchAction: 'MATCH' | 'UNMATCH';
    manualMatchReconDate?: string;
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


  fetchPendingManualExecutions(page = 0, size = 200, moduleTypeId?: number | null): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/by-status`;

    let params = new HttpParams()
      .set('manualMatchStatus', 'PENDING')
      .set('page', page.toString())
      .set('size', size.toString());

    if (moduleTypeId != null) {
      params = params.set('moduleTypeId', moduleTypeId.toString());
    }

    return this._http.get<any>(API_URL, { params });
  }

  fetchManualMatchBatchTransactions(batchId: string): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/manual-match/batch/${batchId}`;
    return this._http.get<any>(API_URL);
  }

  fetchActiveManualRequests(page = 0, size = 200, moduleTypeId?: number | null): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/by-status`;

    let params = new HttpParams()
      .set('manualMatchStatus', 'APPROVED')
      .set('page', page.toString())
      .set('size', size.toString());

    if (moduleTypeId != null) {
      params = params.set('moduleTypeId', moduleTypeId.toString());
    }

    return this._http.get<any>(API_URL, { params });
  }

  fetchRejectedManualRequests(page = 0, size = 200, moduleTypeId?: number | null): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/by-status`;

    let params = new HttpParams()
      .set('manualMatchStatus', 'REJECTED')
      .set('page', page.toString())
      .set('size', size.toString());

    if (moduleTypeId != null) {
      params = params.set('moduleTypeId', moduleTypeId.toString());
    }

    return this._http.get<any>(API_URL, { params });
  }

  approveManualRequest(requestId: number, moduleTypeId: number): Observable<any> {
    return this.approveManualRequests([requestId], moduleTypeId);
  }

  approveManualRequests(transactionIds: number[], moduleTypeId: number): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/manual-match/review`;

    const payload = {
      moduleTypeId,
      transactionIds,
      decision: 'APPROVED',
      comments: ''
    };

    return this._http.post<any>(API_URL, payload);
  }

  rejectManualRequest(requestId: number, reason: string, moduleTypeId: number): Observable<any> {
    return this.rejectManualRequests([requestId], reason, moduleTypeId);
  }

  rejectManualRequests(transactionIds: number[], reason: string, moduleTypeId: number): Observable<any> {
    const API_URL = `${environment.baseUrl}/api/v1/manual-execution/manual-match/review`;

    const payload = {
      moduleTypeId,
      transactionIds,
      decision: 'REJECTED',
      comments: reason
    };

    return this._http.post<any>(API_URL, payload);
  }
}
