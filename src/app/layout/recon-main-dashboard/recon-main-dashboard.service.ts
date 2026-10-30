import { Injectable } from "@angular/core";
import { HttpClient, HttpHeaders, HttpParams } from "@angular/common/http";
import { catchError, map, Observable, throwError } from "rxjs";
import { environment } from "src/environments/environment";

interface ReconciliationOverviewResponse {
  kpis: {
    totalTransactions: number;
    matched: number;
    exceptions: number;
    reversals: number;
  };
  trends: {
    labels: string[];
    counts: number[];
  };
}

export interface DashboardAnalyticsParams {
  subsidiaryId?: number;
  moduleId?: number;
  glAccountId?: number;
  startDate?: string;
  endDate?: string;
}

export interface AnalyticsSummaryParams {
  date: string;
  endDate?: string;
  moduleId: number;
  glMaintenanceId?: number;
  sessionId?: number;
}

export interface DashboardAnalyticsResponse {
  message: string;
  entity: {
    userEmail: string;
    reconDate: string;
    startDate: string | null;
    endDate: string | null;
    summary: {
      matched: { count: number; amount: number; percentage: string };
      exception: { count: number; amount: number; percentage: string };
      autoReversal: { count: number; amount: number; percentage: string };
      totalCount: number;
      totalAmount: number;
    };
    availableSubsidiaries: { id: number; name: string; code: string; parentId: number | null }[];
    availableModules: { id: number; name: string; code: string; parentId: number | null }[];
    availableGlAccounts: { id: number; name: string; code: string; parentId: number | null }[];
    availableReconDates: string[];
    subsidiaryId: number | null;
    moduleId: number | null;
    glAccountId: number | null;
  };
  statusCode: number;
  reconStatus: string | null;
  reconDate: string | null;
}

@Injectable({
  providedIn: "root",
})
export class ReconMainDashboardService {
  constructor(private http: HttpClient) { }

  // Kept for backward compatibility — no longer called from the dashboard component.
  getReconciliationOverview(period: string = 'month'): Observable<ReconciliationOverviewResponse> {
    const params = new HttpParams().set('period', period);

    return this.http
      .get<any>(`${environment.apiUrl}/api/v1/dashboard/reconciliation/overview`, { params })
      .pipe(
        map(response => response.result || response),
        catchError(error => {
          console.error('Error fetching reconciliation overview:', error);
          return throwError(() => error);
        })
      );
  }

  getModulesWithPermission(permission: string): Observable<any> {
    const params = new HttpParams().set('permission', permission);

    return this.http
      .get<any>(`${environment.apiUrl}/api/v1/module-type/with-permission`, { params })
      .pipe(
        catchError(error => {
          console.error('Error fetching modules with permission:', error);
          return throwError(() => error);
        })
      );
  }

  getDashboardAnalytics(params: DashboardAnalyticsParams = {}): Observable<DashboardAnalyticsResponse> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        httpParams = httpParams.set(key, String(value));
      }
    });

    return this.http
      .get<DashboardAnalyticsResponse>(`${environment.apiUrl}/api/v1/dashboard/analytics`, { params: httpParams })
      .pipe(
        catchError(error => {
          console.error('Error fetching dashboard analytics:', error);
          return throwError(() => error);
        })
      );
  }

  getAnalyticsSummary(params: AnalyticsSummaryParams): Observable<any> {
    let httpParams = new HttpParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        httpParams = httpParams.set(key, String(value));
      }
    });

    return this.http
      .get<any>(`${environment.apiUrl}/api/v1/analytics/summary`, { params: httpParams })
      .pipe(
        catchError(error => {
          console.error('Error fetching analytics summary:', error);
          return throwError(() => error);
        })
      );
  }

  getModuleAnalyticsTrend(moduleId: number, days: number, date?: string): Observable<any> {
    let params = new HttpParams().set('moduleId', String(moduleId)).set('days', String(days));
    if (date) {
      params = params.set('date', date);
    }

    return this.http
      .get<any>(`${environment.apiUrl}/api/v1/analytics/module-trend`, { params })
      .pipe(
        catchError(error => {
          console.error('Error fetching module analytics trend:', error);
          return throwError(() => error);
        })
      );
  }

  exportModuleAnalyticsTrend(moduleId: number, days: number, date: string, format: 'pdf' | 'excel'): Observable<any> {
    const params = new HttpParams()
      .set('moduleId', String(moduleId))
      .set('days', String(days))
      .set('date', date)
      .set('format', format);
    const headers = new HttpHeaders().append('Accept', 'application/octet-stream');

    return this.http
      .get(`${environment.apiUrl}/api/v1/analytics/module-trend/export`, {
        params,
        headers,
        responseType: 'blob',
      })
      .pipe(
        map((response) => ({
          data: new Blob([response], { type: format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
        })),
        catchError(error => {
          console.error('Error exporting module analytics trend:', error);
          return throwError(() => error);
        })
      );
  }

  getLatestSuccessfulRecons(moduleId: number, limit: number = 5): Observable<any> {
    const params = new HttpParams().set('moduleTypeId', String(moduleId)).set('limit', String(limit));

    return this.http
      .get<any>(`${environment.apiUrl}/api/v1/recon-management/latest-successful-recons`, { params })
      .pipe(
        catchError(error => {
          console.error('Error fetching latest successful recons:', error);
          return throwError(() => error);
        })
      );
  }
}