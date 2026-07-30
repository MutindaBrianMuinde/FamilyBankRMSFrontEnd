import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, forkJoin, map, Observable, throwError } from 'rxjs';
import { SubsidiarySearchResult } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SettlementService {

  ratesConfigUrl = `${environment.apiUrl}/api/v1/rates-config`;
  rateCodesUrl = `${environment.apiUrl}/api/v1/rate-codes`;
  branchesUrl = `${environment.apiUrl}/api/v1/branches`;
  tariff_url = environment.apiUrl + "/api/v1/tariff";
  rate_maintenance_url = environment.apiUrl + "/api/v1/settlements/rate-maintenance";
  settlement_url = environment.apiUrl + "/api/v1/settlements";
  kra_settlement=environment.apiUrl+"/api/v1/kra";

  constructor(private http: HttpClient) { }

  createRateConfig(data: any): Observable<any> {
    return this.http.post<any>(this.ratesConfigUrl, data).pipe(
      map(response => response.result || response)
    );
  }

  updateRateConfig(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.ratesConfigUrl}/${id}`, data).pipe(
      map(response => response.result || response)
    );
  }

  getRateConfigById(id: number): Observable<any> {
    return this.http.get<any>(`${this.ratesConfigUrl}/${id}`).pipe(
      map(response => response.result || response)
    );
  }

  deleteRateConfig(id: number): Observable<any> {
    return this.http.delete(`${this.ratesConfigUrl}/${id}`);
  }

  getAllRateConfigs(
    page: number = 0,
    size: number = 10,
    sortBy: string = 'id',
    direction: string = 'desc',
    keyword?: string
  ): Observable<any> {
    let params: any = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };

    if (keyword) {
      params.keyword = keyword;
    }

    return this.http.get<any>(this.ratesConfigUrl, { params }).pipe(
      map(response => {
        // Handle both direct paged response and ApiResponse<PagedResponse>
        const pagedData = response.result || response;
        return {
          data: pagedData.content || pagedData.data || [],
          currentPage: pagedData.number ?? pagedData.currentPage ?? 0,
          totalItems: pagedData.totalElements ?? pagedData.totalItems ?? 0,
          totalPages: pagedData.totalPages ?? 0,
          message: response.message || '',
        };
      })
    );
  }

  getAllRateCodes(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'desc'
  ): Observable<any> {
    return this.http.get<any>(
      `${this.rateCodesUrl}?page=${page}&size=${size}&sortBy=${sortBy}&direction=${direction}`
    );
  }

  getAllBranches(
    page = 0,
    size = 10,
    sortBy = 'id',
    direction = 'desc',
    filters: {
      searchValue?: string;
      status?: string;
      moduleTypeId?: number;
      subsidiaryId?: number;
      branchType?: string;
    } = {}
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page)
      .set('size', size)
      .set('sortBy', sortBy)
      .set('direction', direction);

    if (filters.searchValue) params = params.set('searchValue', filters.searchValue);
    if (filters.status) params = params.set('status', filters.status);
    if (filters.moduleTypeId != null) params = params.set('moduleTypeId', filters.moduleTypeId);
    if (filters.subsidiaryId != null) params = params.set('subsidiaryId', filters.subsidiaryId);
    if (filters.branchType) params = params.set('branchType', filters.branchType);

    return this.http.get<any>(this.branchesUrl, { params });
  }

  getBranchesByApprovalStatus(
    status: 'VERIFIED' | 'PENDING' | 'REJECTED',
    page = 0,
    size = 10,
    sortBy = 'id',
    direction = 'desc',
    branchType?: string
  ): Observable<any> {
    let params = new HttpParams()
      .set('status', status)
      .set('page', page)
      .set('size', size)
      .set('sortBy', sortBy)
      .set('direction', direction);

    if (branchType) {
      params = params.set('branchType', branchType);
    }

    return this.http.get<any>(this.branchesUrl, { params }).pipe(
    );
  }

  getBranchesByApprovalStatusCombined(
    status: 'VERIFIED' | 'PENDING' | 'REJECTED',
    page = 0,
    size = 10,
    sortBy = 'id',
    direction = 'desc'
  ): Observable<any> {
    return forkJoin({
      branches: this.getBranchesByApprovalStatus(status, page, size, sortBy, direction, 'Branch'),
      agents: this.getBranchesByApprovalStatus(status, page, size, sortBy, direction, 'Agent'),
    }).pipe(
      map(({ branches, agents }) => {
        const branchData = branches?.result?.data || [];
        const agentData = agents?.result?.data || [];
        const combined = [...branchData, ...agentData];

        return {
          result: {
            data: combined,
            totalItems: (branches?.result?.totalItems ?? 0) + (agents?.result?.totalItems ?? 0),
            totalElements: (branches?.result?.totalElements ?? 0) + (agents?.result?.totalElements ?? 0),
          }
        };
      })
    );
  }

  getBranchById(id: number) {
    return this.http.get(`${this.branchesUrl}/${id}`);
  }

  createBranch(data: any): Observable<any> {
    return this.http.post<any>(this.branchesUrl, data).pipe(
      map(response => response.result || response)
    );
  }

  updateBranch(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.branchesUrl}/${id}`, data).pipe(
      map(response => response.result || response)
    );
  }

  deleteBranch(id: number): Observable<any> {
    return this.http.delete(`${this.branchesUrl}/${id}`);
  }

  uploadBranchesBulk(formData: FormData): Observable<any> {
    return this.http.post(`${this.branchesUrl}/batch-upload`, formData);
  }

  downloadBranchTemplate(): Observable<Blob> {
    return this.http.get(`${this.branchesUrl}/template`, { responseType: 'blob' });
  }


  verifyBranch(id: number, action: 'VERIFIED' | 'REJECTED', reason?: string): Observable<any> {
    const params = new HttpParams().set('action', action);
    return this.http.put<any>(`${this.branchesUrl}/${id}/verify`, {}, { params }).pipe(
      map(response => response?.result || response)
    );
  }



  createTariff(payload: any): Observable<any> {
    return this.http.post<any>(`${this.tariff_url}/create`, payload);
  }

  updateTariff(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.tariff_url}/update/${id}`, payload);
  }

  getTariffById(id: number): Observable<any> {
    return this.http.get<any>(`${this.tariff_url}/getById/${id}`);
  }

  getAllRateMaintenances(
    page: number,
    size: number,
    sortBy: string,
    direction: string
  ): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy,
      direction,
    };
    return this.http.get<any>(`${this.rate_maintenance_url}/getAll`, { params });
  }

  getAllTariffs(
    page: number,
    size: number,
    sortBy: string,
    direction: string
  ): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };

    return this.http.get<any>(`${this.tariff_url}/getAll`, { params });
  }
  searchAllTariffs(params: {
    page: number;
    size: number;
    sortBy?: string;
    direction?: string;
    searchValue?: string;
  }): Observable<SubsidiarySearchResult> {
    console.log('API Request: GET', `${this.tariff_url}/search`, 'with params:', params);
    return this.http.get<any>(`${this.tariff_url}/search`, { params }).pipe(
      map(response => {
        console.log('API Response:', response);
        return {
          data: response.result?.data || response.result?.content || response.data || [],
          currentPage: response.result?.currentPage ?? 0,
          totalItems: response.result?.totalItems ?? 0,
          totalPages: response.result?.totalPages ?? 0,
          message: response.message || '',
        };
      }),
      catchError(error => {
        console.error('Error in searchAllSubsidiaries:', error);
        return throwError(() => error);
      })
    );
  }

  deleteTariff(id: number): Observable<any> {
    const url = `${this.tariff_url}/soft-delete/${id}`;
    return this.http.delete<any>(url);
  }

  processSettlement(payload: {
    moduleTypeId: number;
    settlementDate: string;
    sessionId?: number;
    startDate?: Date;
  }): Observable<any> {
    return this.http.post<any>(`${this.settlement_url}/process`, payload);
  }

  /** ==================== Rate Maintenance APIs ==================== **/
  getRateMaintenanceById(id: number): Observable<any> {
    return this.http.get<any>(`${this.rate_maintenance_url}/${id}`).pipe(
      map(response => response.result || response)
    );
  }

  updateRateMaintenance(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.rate_maintenance_url}/${id}`, payload).pipe(
      map(response => response.result || response)
    );
  }

  verifyRateMaintenance(id: number, action: 'VERIFIED' | 'REJECTED' = 'VERIFIED', reason?: string): Observable<any> {
    const params = new HttpParams().set('action', action);
    const body = reason ? { reason } : {};
    return this.http.put<any>(`${this.rate_maintenance_url}/${id}/verify`, body, { params }).pipe(
      map(response => response.result || response)
    );
  }

  getAllRateMaintenancesList(
    page: number = 0,
    size: number = 10,
    sortBy: string = 'id',
    direction: string = 'desc'
  ): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy,
      direction,
    };

    return this.http.get<any>(`${this.rate_maintenance_url}`, { params }).pipe(
      map(response => {
        const pagedData = response.result || response;
        return {
          data: pagedData.content || pagedData.data || [],
          currentPage: pagedData.number ?? pagedData.currentPage ?? 0,
          totalItems: pagedData.totalElements ?? pagedData.totalItems ?? 0,
          totalPages: pagedData.totalPages ?? 0,
          message: response.message || '',
        };
      })
    );
  }

  createRateMaintenance(payload: any): Observable<any> {
    return this.http.post<any>(`${this.rate_maintenance_url}`, payload).pipe(
      map(response => response.result || response)
    );
  }

  getSettlementTransactions(params: {
    moduleTypeId: number;
    settlementDate: string;
    page?: number;
    sessionId?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): Observable<any> {

    let httpParams = new HttpParams()
      .set('moduleTypeId', params.moduleTypeId.toString())
      .set('settlementDate', params.settlementDate)
      .set('page', (params.page ?? 0).toString())
      .set('size', (params.size ?? 10).toString())
      .set('sortBy', params.sortBy ?? 'settlementDate')
      .set('direction', params.direction ?? 'desc');

    if (params.sessionId) {
      httpParams = httpParams.set('sessionId', params.sessionId.toString());
    }

    return this.http.get<any>(`${this.settlement_url}/transactions`, {
      params: httpParams,
    });
  }
  

getKraSummary(params: {
  glMaintenanceId: number;
  settlementDate: string;
  pageSize: number;
  pageNumber: number;
  kraType: string;
  startDate?: string;
}): Observable<any> {

  let httpParams = new HttpParams()
    .set('glMaintenanceId', params.glMaintenanceId.toString())
    .set('settlementDate', params.settlementDate)
    .set('pageSize', (params.pageSize ?? 10).toString())
    .set('pageNumber', params.pageNumber ?? 0)
    .set('SortBy', 'kraType');

  if (params.startDate) {
    httpParams = httpParams.set('startDate', params.startDate);
  }

  return this.http.get<any>(
    `${this.kra_settlement}/get-kra-records`,
    { params: httpParams }
  ).pipe(
    map(response => response.result || response)
  );
}
  
  searchSettlements(params: {
    moduleTypeId?: number;
    search?: string;
    page?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): Observable<SubsidiarySearchResult> {

    let httpParams = new HttpParams()
      .set('page', (params.page ?? 0).toString())
      .set('size', (params.size ?? 10).toString())
      .set('sortBy', params.sortBy ?? 'id')
      .set('direction', params.direction ?? 'desc');

    if (params.search) {
      httpParams = httpParams.set('search', params.search);
    }

    if (params.moduleTypeId) {
      httpParams = httpParams.set('moduleTypeId', params.moduleTypeId.toString());
    }

    return this.http.get<any>(`${this.settlement_url}/search`, { params: httpParams }).pipe(
      map(response => {
        const result = response.result || response;

        return {
          data: result.data || result.content || [],
          currentPage: result.currentPage ?? result.number ?? 0,
          totalItems: result.totalItems ?? result.totalElements ?? 0,
          totalPages: result.totalPages ?? 0,
          message: response.message || '',
        };
      }),
      catchError(error => {
        console.error('Error in searchSettlements:', error);
        return throwError(() => error);
      })
    );
  }


  // settlement-service.ts
  previewSettlement(
    body: { moduleTypeId: number; settlementDate: string; sessionId?: number }
  ): Observable<any[]> {
    return this.http.post<any[]>(`${this.settlement_url}/preview`, body);
  }


  downloadTransactions(params: {
    moduleTypeId: number;
    settlementDate: string;
    sessionId?: number;
  }): Observable<Blob> {
    const body: any = {
      moduleTypeId: params.moduleTypeId,
      settlementDate: params.settlementDate,
    };

    if (params.sessionId !== undefined && params.sessionId !== null) {
      body.sessionId = params.sessionId;
    }

    return this.http.post(
      `${this.settlement_url}/posting-file`,
      body,
      { responseType: 'blob' as const }
    ).pipe(
      catchError((err): Observable<never> => {
        if (err.error instanceof Blob) {
          return new Observable<never>(observer => {
            const reader = new FileReader();
            reader.onload = () => {
              try {
                const parsed = JSON.parse(reader.result as string);
                observer.error({ ...err, error: parsed });
              } catch {
                observer.error(err);
              }
            };
            reader.onerror = () => observer.error(err);
            reader.readAsText(err.error);
          });
        }
        return throwError(() => err);
      })
    );
  }

  generateActivityReport(params: {
    moduleTypeId: number;
    settlementDate: string;
    sessionId?: number;
  }): Observable<Blob> {
    const body: any = {
      moduleTypeId: params.moduleTypeId,
      settlementDate: params.settlementDate,
    };

    if (params.sessionId !== undefined && params.sessionId !== null) {
      body.sessionId = params.sessionId;
    }

    return this.http.post(
      `${this.settlement_url}/activity-report`,
      body,
      { responseType: 'blob' as const }
    );
  }

  downloadParticipantFile(params: {
    moduleTypeId: number;
    settlementDate: string;
    sessionId?: number;
    picCode: number | string;
  }): Observable<Blob> {
    const body: any = {
      moduleTypeId: params.moduleTypeId,
      settlementDate: params.settlementDate,
    };

    if (params.sessionId !== undefined && params.sessionId !== null) {
      body.sessionId = params.sessionId;
    }

    return this.http.post(
      `${this.settlement_url}/participant-file?picCode=${params.picCode}`,
      body,
      { responseType: 'blob' as const }
    );
  }
}
