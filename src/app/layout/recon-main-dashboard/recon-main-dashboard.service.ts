import { Injectable } from "@angular/core";
import { HttpClient, HttpParams } from "@angular/common/http";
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

@Injectable({
  providedIn: "root",
})
export class ReconMainDashboardService {
  constructor(private http: HttpClient) { }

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
}
