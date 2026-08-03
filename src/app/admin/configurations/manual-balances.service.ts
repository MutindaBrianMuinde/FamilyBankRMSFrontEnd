import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

interface ApiResponse {
  success?: boolean;
  message?: string;
  result?: {
    data?: any[];
    currentPage?: number;
    totalItems?: number;
    totalPages?: number;
  };
  data?: any[];
}

export enum BalanceSourceType {
  SOURCE = 'SOURCE',
  DESTINATION = 'DESTINATION',
  OTHER = 'OTHER',
}

export interface ManualBalancePayload {
  glMaintenanceId: number;
  reconDate: string;
  sourceType: BalanceSourceType;
  openingBalance?: number | null;
  closingBalance?: number | null;
  sessionId?: number | null;
  branchId?: number | null;
  currencyId?: number | null;
  customSource?: string | null;
  fileTag?: string | null;
}

export interface ModuleTypeLookup {
  id: number;
  name: string;
}

export interface GlLookup {
  id: number;
  glName: string;
  glNumber: string;
  moduleTypeId?: number;
}

export interface SessionLookup {
  id: number;
  sessionName?: string;
  name?: string;
}

export interface ManualBalanceRecord {
  id: number;
  glAccount: string;
  glMaintenanceId: number;
  glName: string;
  moduleTypeId: number;
  moduleName: string;
  openingBalance?: number | null;
  closingBalance?: number | null;
  sourceType: string;
  reconDate: string;
  sessionId?: number | null;
  sessionName?: string | null;
  branchId?: number | null;
  branchName?: string | null;
  currencyId?: number | null;
  currencyName?: string | null;
  customSource?: string | null;
  fileTag?: string | null;
  status: boolean;
  approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED';
  createdBy?: string | null;
  verifiedBy?: string | null;
  reason?: string | null;
}

export interface ManualBalancePagedResult {
  data: ManualBalanceRecord[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface ManualBalanceSkippedRow {
  rowNumber: number;
  glNumber: string | null;
  reconDate: string | null;
  reason: string;
}

export interface ManualBalanceUploadSummary {
  totalRows: number;
  totalProcessed: number;
  totalSkipped: number;
  totalOpeningBalance: number | null;
  totalClosingBalance: number | null;
  message: string;
  skippedRows: ManualBalanceSkippedRow[];
}

@Injectable({
  providedIn: 'root'
})
export class ManualBalancesService {
  private baseUrl = `${environment.apiUrl}/api/v1`;

  constructor(private http: HttpClient) {}

  createManualBalance(payload: ManualBalancePayload): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/gl-balances/manual`, payload);
  }

  updateManualBalance(id: number, payload: ManualBalancePayload): Observable<any> {
    return this.http.put<any>(`${this.baseUrl}/gl-balances/${id}`, payload);
  }

  deleteManualBalance(id: number): Observable<any> {
    return this.http.delete<any>(`${this.baseUrl}/gl-balances/${id}`);
  }

  getManualBalancesByApprovalStatus(
    approvalStatus: 'APPROVED' | 'PENDING' | 'REJECTED',
    page: number = 0,
    size: number = 10,
    sortBy: string = 'id',
    direction: string = 'desc',
    moduleTypeId?: number | null,
    search?: string | null,
  ): Observable<ManualBalancePagedResult> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    if (moduleTypeId != null) {
      params = params.set('moduleTypeId', moduleTypeId.toString());
    }
    if (search && search.trim()) {
      params = params.set('search', search.trim());
    }

    return this.http.get<any>(`${this.baseUrl}/gl-balances/approval-status/${approvalStatus}`, { params }).pipe(
      map((response) => {
        const result = response?.result || {};
        return {
          data: Array.isArray(result.data) ? result.data : [],
          currentPage: result.currentPage ?? 0,
          totalItems: result.totalItems ?? 0,
          totalPages: result.totalPages ?? 0,
          message: response?.message || 'Records fetched successfully',
        };
      }),
      catchError(() =>
        of({
          data: [],
          currentPage: 0,
          totalItems: 0,
          totalPages: 0,
          message: 'No records found',
        }),
      ),
    );
  }

  approveManualBalance(id: number): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/gl-balances/approve/${id}`, {});
  }

  rejectManualBalance(id: number, reason: string): Observable<any> {
    const params = new HttpParams().set('reason', reason);
    return this.http.post<any>(`${this.baseUrl}/gl-balances/reject/${id}`, {}, { params });
  }

  bulkApproveManualBalances(ids: number[]): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/gl-balances/manual/bulk-approve`, { ids });
  }

  bulkRejectManualBalances(ids: number[], reason: string): Observable<any> {
    return this.http.post<any>(`${this.baseUrl}/gl-balances/manual/bulk-reject`, { ids, reason });
  }

  getManualBalanceById(id: number): Observable<ManualBalanceRecord> {
    return this.http.get<any>(`${this.baseUrl}/gl-balances/${id}`).pipe(
      map((response) => response?.result || response),
    );
  }

  getManualBalances(
    page: number = 0,
    size: number = 10,
    sortBy: string = 'id',
    direction: string = 'desc'
  ): Observable<ManualBalancePagedResult> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(`${this.baseUrl}/gl-balances`, { params }).pipe(
      map((response) => {
        const result = response?.result || {};
        return {
          data: Array.isArray(result.data) ? result.data : [],
          currentPage: result.currentPage ?? 0,
          totalItems: result.totalItems ?? 0,
          totalPages: result.totalPages ?? 0,
          message: response?.message || 'Records fetched successfully',
        };
      }),
      catchError(() =>
        of({
          data: [],
          currentPage: 0,
          totalItems: 0,
          totalPages: 0,
          message: 'No records found',
        }),
      ),
    );
  }

  getAllModuleTypes(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'desc'
  ): Observable<ModuleTypeLookup[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<ApiResponse>(`${this.baseUrl}/module-type/getAll`, { params }).pipe(
      map((response) => {
        const data = response?.result?.data ?? response?.data ?? [];
        if (!Array.isArray(data)) {
          return [];
        }

        return data
          .filter((item: any) => item.status !== false)
          .map((item: any) => ({
            id: item.id,
            name: item.moduleName || item.name,
          }));
      }),
      catchError(() => of([])),
    );
  }

  getAllGlAccounts(): Observable<GlLookup[]> {
    return this.http.get<any>(`${this.baseUrl}/gl-maintenance`).pipe(
      map((response) => {
        const data = response?.result?.data || response || [];
        return Array.isArray(data) ? data : [];
      }),
      catchError(() => of([])),
    );
  }

  getSessionsPerGl(glMaintenanceId: number): Observable<SessionLookup[]> {
    return this.http.get<any>(`${this.baseUrl}/module-type/getSessionsPergl/${glMaintenanceId}`).pipe(
      map((response) => {
        const data = response?.result || response;
        return Array.isArray(data) ? data : [];
      }),
      catchError(() => of([])),
    );
  }

  bulkUploadManualBalances(
    moduleTypeId: number,
    glMaintenanceId: number,
    saveToDb: boolean,
    file: File,
  ): Observable<ManualBalanceUploadSummary> {
    const formData = new FormData();
    formData.append('file', file);

    const params = new HttpParams()
      .set('moduleTypeId', moduleTypeId.toString())
      .set('glMaintenanceId', glMaintenanceId.toString())
      .set('saveToDb', saveToDb.toString());

    return this.http
      .post<any>(`${this.baseUrl}/gl-balances/manual/bulk-upload`, formData, { params })
      .pipe(map((response) => response?.result || response));
  }

  downloadManualBalanceBulkUploadTemplate(): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/gl-balances/manual/bulk-upload/template`, {
      responseType: 'blob',
      headers: new HttpHeaders({
        Accept: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
    });
  }
}
