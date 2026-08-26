import { HttpClient, HttpHeaders } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable, of, throwError } from "rxjs";
import { catchError, map } from "rxjs/operators";
import { environment } from "src/environments/environment";
import { HttpParams } from "@angular/common/http";



export interface GlSearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface SourceLocationSearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface SubsidiarySearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface FileConfigSearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}



export interface ModuleTypeSearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface CurrencySearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface Columns {
  columnKey: string;
  displayName: string;
}


interface ApiResponse {
  result?: {
    data?: any[];
  };
  data?: any[];
}

export interface ModuleType {
  id: number;
  name: string;
  reconType?: string;
}
@Injectable({
  providedIn: "root",
})
export class ConfigshandlerService {
  subsidiary_url = environment.apiUrl + "/api/v1/subsidiary-config";
  currency_url = environment.apiUrl + "/api/v1/currencies";
  moduleType_url = environment.apiUrl + "/api/v1/module-type";
  glmaintenance_url = environment.apiUrl + "/api/v1/gl-maintenance";
  exception_url = environment.apiUrl + "/api/v1/recon";
  filesconfigs_url = environment.apiUrl + "/api/v1/file-configs";
  filescheduler_url = environment.apiUrl + "/api/v1/scheduler-configs";
  srclocation_url = environment.apiUrl + "/api/v1/source-locations";
  engine_url = environment.apiUrl + "/api/v1/recon/";
  settlement_gl_config_url = environment.apiUrl + "/api/v1/settlement-gl-config";
  module_export_url = environment.apiUrl + "/api/v1/module-export";

  constructor(private http: HttpClient) { }

  getAllSubsidiaries(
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

    return this.http.get<any>(`${this.subsidiary_url}/getAll`, { params });
  }

  getanyDetails(anyId: string): Observable<any> {
    const getanyDetailsUrl = `${this.subsidiary_url}${anyId}`;
    return this.http.get<any>(getanyDetailsUrl).pipe(
      catchError((error) => {
        console.error("Error fetching any details", error);
        return of(null); // or handle error accordingly
      }),
    );
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.subsidiary_url}/access-rights`;

    return this.http.get<any>(fetchAllAccessRightsUrl);
  }

  createSubsidiary(subsidiaryData: any): Observable<{ message: string }> {
    const createSubsidiaryUrl = `${this.subsidiary_url}/create`;
    return this.http.post<{ message: string }>(createSubsidiaryUrl, subsidiaryData);
  }

  searchAllSubsidiaries(params: {
    page: number;
    size: number;
    sortBy?: string;
    direction?: string;
    searchValue?: string;
  }): Observable<SubsidiarySearchResult> {
    console.log('API Request: GET', `${this.subsidiary_url}/search`, 'with params:', params);
    return this.http.get<any>(`${this.subsidiary_url}/search`, { params }).pipe(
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

  deleteSub(id: number): Observable<any> {
    const url = `${this.subsidiary_url}/soft-delete/${id}`;
    return this.http.delete<any>(url);
  }

  getAllinactiveanys(anyId): Observable<any> {
    const getAllinactiveanysUrl = `${this.subsidiary_url}inactive-anys`;

    return this.http.put<any>(getAllinactiveanysUrl, {});
  }

  updateSubsidiary(id: number, payload: any): Observable<any> {
    const url = `${this.subsidiary_url}/update/${id}`;
    return this.http.put<any>(url, payload);
  }

  getSubsidiaryById(id: number): Observable<any> {
    const url = `${this.subsidiary_url}/${id}`;
    return this.http.get<any>(url);
  }

  /********************************************=========CONFIGURE CURRENCY SERVICE =============********************* */
  createCurrency(currencyData: {
    currencyName: string;
    status: boolean;
  }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.currency_url}`, currencyData);
  }



  deleteCurrency(id: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(
      `${this.currency_url}/${id}`,
      // { params: { id: id.toString() } }
    );
  }

  getCurrencyById(id: number | string): Observable<{ message: string }> {
    return this.http.get<{ message: string }>(
      `${this.currency_url}/${id}`,
      // { params: { id: id.toString() } }
    );
  }

  getAllCurrencies(
    page: number,
    size: number,
    sortBy: string,
    sortDir: string,
  ) {
    // const params = { page: page.toString(), size: size.toString(), sort: `${sortBy},${sortDir}` };
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      sortDir: sortDir,
    };
    return this.http.get<any>(`${this.currency_url}`, { params });
  }


  updateCurrency(
    id: number,
    currencyData: { currencyName: string; status: boolean },
  ): Observable<any> {
    return this.http.put<any>(`${this.currency_url}/${id}`, currencyData);
  }

  searchAllCurrencies(params: {
    page: number;
    size: number;
    sortBy?: string;
    direction?: string;
    searchValue?: string;
  }): Observable<CurrencySearchResult> {
    return this.http.get<any>(`${this.currency_url}/search`, { params }).pipe(
      map(response => ({
        data: response.result?.data || response.result?.content || response.data || [],
        currentPage: response.result?.currentPage ?? 0,
        totalItems: response.result?.totalItems ?? 0,
        totalPages: response.result?.totalPages ?? 0,
        message: response.message || '',
      })),
      catchError(error => {
        console.error('Error in searchAllCurrencies:', error);
        return throwError(() => error);
      })
    );
  }

  /********************************************=========CONFIGURE MODULE TYPES SERVICE =============********************* */

  createModule(moduleData: {
    moduleName: string;
    status: boolean;
  }): Observable<any> {
    return this.http.post<any>(`${this.moduleType_url}/create`, moduleData);
  }
  createRates(rateTypeData: {
    moduleName: string;
    status: boolean;
  }): Observable<any> {
    return this.http.post<any>(`${this.moduleType_url}/create`, rateTypeData);
  }
  // getAllModuleTypes(
  //   page: number = 0,
  //   size: number = 1000,
  //   sortBy: string = 'id',
  //   direction: string = 'desc'
  // ): Observable<ModuleType[]> {
  //   const params = new HttpParams()
  //     .set('page', page.toString())
  //     .set('size', size.toString())
  //     .set('sortBy', sortBy)
  //     .set('direction', direction);

  //   return this.http.get<ApiResponse>(`${this.moduleType_url}/getAll`, { params }).pipe(
  //     map(response => {
  //       if (!response) return [];

  //       const data = response.result?.data || response.data || response || [];


  //       if (!Array.isArray(data)) {
  //         console.warn('Data is not an array');
  //         return [];
  //       }

  //       return data.map((item, index) => ({
  //         ...item,
  //         index: index + 1
  //       }));
  //     }),
  //     catchError(error => {
  //       console.error('Error fetching module types:', error);
  //       return of([]);
  //     })
  //   );
  // }

  getTableModuleTypes(
  page: number = 0,
  size: number = 10,       
  sortBy: string = 'id',
  direction: string = 'desc'
): Observable<any> {      
  const params = new HttpParams()
    .set('page', page.toString())
    .set('size', size.toString())
    .set('sortBy', sortBy)
    .set('direction', direction);

  return this.http.get<ApiResponse>(`${this.moduleType_url}/getAll`, { params }).pipe(
    catchError(error => {
      console.error('Error fetching module types:', error);
      return of(null);
    })
  );
}

  getAllModuleTypes(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'asc',
    policyIds: number[] = []
  ): Observable<any[]> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    // Append each policyId as a repeated param so the backend's List<Long> policyIds binds correctly
    policyIds.forEach(id => {
      params = params.append('policyIds', id.toString());
    });

    return this.http.get<ApiResponse>(`${this.moduleType_url}/getAll`, { params }).pipe(
      map(response => {
        if (!response) return [];

        const data = (response as any).result?.data || (response as any).data || response || [];

        if (!Array.isArray(data)) {
          console.warn('Data is not an array');
          return [];
        }

        return data.map((item: any, index: number) => ({
          ...item,
          index: index + 1
        }));
      }),
      catchError(error => {
        console.error('Error fetching module types:', error);
        return of([]);
      })
    );
  }

  searchAllModuleTypes(params: {
    page: number;
    size: number;
    sortBy?: string;
    direction?: string;
    searchValue?: string;
    keyword?: string;
  }): Observable<ModuleTypeSearchResult> {
    const searchParams = { ...params };
    // Support both param names if only one is provided
    if (searchParams.searchValue && !searchParams.keyword) {
      searchParams.keyword = searchParams.searchValue;
    } else if (searchParams.keyword && !searchParams.searchValue) {
      searchParams.searchValue = searchParams.keyword;
    }

    return this.http.get<any>(`${this.moduleType_url}/search`, { params: searchParams }).pipe(
      map(response => {
        const rawData = response.result?.data || response.result?.content || response.data || [];
        return {
          data: Array.isArray(rawData) ? rawData : [],
          currentPage: response.result?.currentPage ?? 0,
          totalItems: response.result?.totalItems ?? 0,
          totalPages: response.result?.totalPages ?? 0,
          message: response.message || '',
        };
      }),
      catchError(error => {
        console.error('Error in searchAllModuleTypes:', error);
        return throwError(() => error);
      })
    );
  }

  updateModuleType(id: number, data: any): Observable<any> {
    return this.http.put(`${this.moduleType_url}/update/${id}`, data);
  }


  deleteModuleType(id: number): Observable<any> {
    return this.http.put(`${this.moduleType_url}/soft-delete/${id}`, {});
  }

  getModuleTypeById(id: number): Observable<any> {
    return this.http.get(`${this.moduleType_url}/${id}`);
  }

  exportModuleType(id: number): Observable<any> {
    return this.http.get(`${this.module_export_url}/${id}`);
  }

  importModuleType(payload: any): Observable<any> {
    return this.http.post(`${this.module_export_url}/import`, payload);
  }

  exportGlConfiguration(id: number): Observable<any> {
    return this.http.get(`${this.module_export_url}/gl/${id}`);
  }

  importGlConfiguration(moduleTypeId: number, payload: any): Observable<any> {
    return this.http.post(`${this.module_export_url}/gl/import`, payload, {
      params: new HttpParams().set('moduleTypeId', moduleTypeId.toString())
    });
  }

  hardDeleteModuleType(id: number): Observable<any> {
    return this.http.delete(`${this.module_export_url}/${id}/hard-delete`);
  }

  getSessionsPergl(glMaintenanceId: number): Observable<any> {
    return this.http.get(`${this.moduleType_url}/getSessionsPerglId/${glMaintenanceId}`);
  }

  /********************************************=========CONFIGURE GL MAINTENANCE SERVICE =============********************* */

  downloadGLAccountTemplate(): Observable<Blob> {
    // Replace with your actual endpoint URL
    const url = `${this.glmaintenance_url}/download-template`;

    return this.http.get(url, {
      responseType: "blob",
      headers: new HttpHeaders({
        Accept:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    });
  }

    downloadExceptionsTemplate(): Observable<Blob> {
    // Replace with your actual endpoint URL
    const url = `${this.exception_url}/onboarding-template`;

    return this.http.get(url, {
      responseType: "blob",
      headers: new HttpHeaders({
        Accept:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    });
  }

  /**
   * Upload GL Accounts in bulk via Excel file
   * @param formData - FormData containing the Excel file
   */
  uploadGLAccountsBulk(formData: FormData): Observable<any> {
    return this.http.post(`${this.glmaintenance_url}/bulk-import`, formData, {
      headers: new HttpHeaders({
        // Don't set Content-Type - browser will set it automatically with boundary
      }),
    });
  }

  /**
   * Create a new GL Account
   */
  createGLAccount(data: any): Observable<any> {
    return this.http.post(`${this.glmaintenance_url}`, data);
  }

  /**
   * Get all GL Accounts////TO-DO I CAN"T SEE PARAMS
   */
  getAllGLAccounts(): Observable<any> {
    return this.http.get(`${this.glmaintenance_url}`);
  }

  /**
   * Get GL Account by ID
   */
  getGLAccountById(id: number): Observable<any> {
    return this.http.get(`${this.glmaintenance_url}/${id}`);
  }

  /**
   * Update GL Account
   */
  updateGLAccount(id: number, data: any): Observable<any> {
    return this.http.put(`${this.glmaintenance_url}/${id}`, data);
  }

  /**
   * Delete GL Account
   */
  deleteGLAccount(id: number): Observable<any> {
    return this.http.delete(`${this.glmaintenance_url}/${id}`);
  }
  /**
   * Get GL Accounts filtered by approval status (used for tabs: APPROVED, PENDING, REJECTED)
   */
  getGLAccountsByApprovalStatus(
    approvalStatus: "APPROVED" | "PENDING" | "REJECTED",
    page: number = 0,
    size: number = 10,
    sortBy: string = "id",
    direction: string = "desc",
  ): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };

    return this.http.get<any>(
      `${this.glmaintenance_url}/approval-status/${approvalStatus}`,
      { params },
    );
  }

  /**
   * Approve a pending GL account (changes status to active & approvalStatus to APPROVED)
   */
  approveGLAccount(id: number): Observable<any> {
    return this.http.post<any>(`${this.glmaintenance_url}/approve/${id}`, {});
  }

  /**
   * Reject a pending GL account (sets approvalStatus to REJECTED with reason)
   */
  rejectGLAccount(id: number, reason: string): Observable<any> {
    const params = new HttpParams().set("reason", reason);
    return this.http.post<any>(
      `${this.glmaintenance_url}/reject/${id}`,
      {},
      { params },
    );
  }


  
  searchAllGlmaintenance(params: {
    page: number;
    size: number;
    sortBy?: string;
    direction?: string;
    searchValue?: string;
  }): Observable<GlSearchResult> {
    return this.http.get<any>(`${this.glmaintenance_url}/search`, { params }).pipe(
      map(response => ({
        data: response.result?.data || [],
        currentPage: response.result?.currentPage ?? 0,
        totalItems: response.result?.totalItems ?? 0,
        totalPages: response.result?.totalPages ?? 0,
        message: response.message || '',
      }))
    );
  }

  searchGLsByModuleType(moduleTypeId: number): Observable<any> {
    return this.http.get(`${this.glmaintenance_url}/module-type/${moduleTypeId}`);
  }

  /**
 * Get GL Accounts by Module Type
 * @param moduleTypeId Module Type ID
 */
getGLAccountsByModuleType(moduleTypeId: number): Observable<any> {
  return this.http.get<any>(
    `${this.glmaintenance_url}/module-type/${moduleTypeId}`
  );
}

/**
 * Whether the given module type has an active GL flagged to have its
 * variance treated as a charge.
 * @param moduleTypeId Module Type ID
 */
hasVarianceChargeFlag(moduleTypeId: number): Observable<boolean> {
  return this.http.get<boolean>(
    `${this.glmaintenance_url}/module-type/${moduleTypeId}/has-variance-charge-flag`
  );
}
  // /********************************************=========END OF GL MAINTENANCE SERVICE =============********************* */

  /*******************************************============FILE CONFIGURATIONS SERVICE=======================**************************** */
  // File Configuration Methods
  getAllFileConfigurations(page = 0, size = 10, sortBy = 'id', direction = 'desc'): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
    return this.http.get<any>(this.filesconfigs_url, { params });
  }

  getAllFileConfigurationsForDropdown(): Observable<any> {
  const params = new HttpParams()
    .set('page', '0')
    .set('size', '10000')
    .set('sortBy', 'id')
    .set('direction', 'desc');

  return this.http.get<any>(this.filesconfigs_url, { params });
}

  searchFileConfigurations(params: {
    searchValue: string;
    page?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): Observable<FileConfigSearchResult> {
    return this.http.get<any>(`${this.filesconfigs_url}/search`, { params }).pipe(
      map(response => ({
        data: response.result?.data || response.result?.content || [],
        currentPage: response.result?.currentPage ?? 0,
        totalItems: response.result?.totalItems ?? 0,
        totalPages: response.result?.totalPages ?? 0,
        message: response.message || '',
      }))
    );
  }

  getFileConfigurationById(id: number): Observable<any> {
    return this.http.get(`${this.filesconfigs_url}/${id}`);
  }

  getFileConfigurationByGlId(glMaintenanceId: number): Observable<any> {
    return this.http.get(`${this.filesconfigs_url}/gl-maintenance/${glMaintenanceId}`);
  }

  createFileConfiguration(data: any): Observable<any> {
    return this.http.post(`${this.filesconfigs_url}`, data);
  }

  updateFileConfiguration(id: number, data: any): Observable<any> {
    return this.http.put(`${this.filesconfigs_url}/${id}`, data);
  }

  deleteFileConfiguration(id: number): Observable<any> {
    return this.http.delete(`${this.filesconfigs_url}/${id}`);
  }

  // File Configuration Bulk Upload Methods
  downloadFileConfigurationTemplate(): Observable<any> {
    return this.http.get(`${this.filesconfigs_url}/template`, {
      responseType: "blob",
    });
  }

  uploadFileConfigurationsBulk(formData: FormData): Observable<any> {
    return this.http.post(`${this.filesconfigs_url}/bulk-upload`, formData);
  }

  /*******************************************============FILE SCHEDULER SERVICE=======================**************************** */
  
  getSchedulerConfigById(id: number): Observable<any> {
    return this.http.get(`${this.filescheduler_url}/${id}`);
  }

  getAllSchedulerConfigs(page = 0, size = 10, sortBy = 'id', direction = 'desc'): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
    return this.http.get(`${this.filescheduler_url}`, { params });
  }

  searchAllSchedulerConfigs(params: {
    search: string;
    page?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): Observable<any> {
    return this.http.get<any>(`${this.filescheduler_url}/search`, { params }).pipe(
      map(response => ({
        data: response.result?.data || response.result?.content || [],
        currentPage: response.result?.currentPage ?? 0,
        totalItems: response.result?.totalItems ?? 0,
        totalPages: response.result?.totalPages ?? 0,
        message: response.message || '',
      }))
    );
  }

  createSchedulerConfig(payload: any): Observable<any> {
    return this.http.post(`${this.filescheduler_url}`, payload);
  }

  updateSchedulerConfig(id: number, payload: any): Observable<any> {
    return this.http.put(`${this.filescheduler_url}/${id}`, payload);
  }

  deleteSchedulerConfig(id: number): Observable<any> {
    return this.http.delete(`${this.filescheduler_url}/${id}`);
  }

  getSchedulerConfigBySourceId(sourceId: number): Observable<any> {
    return this.http.get(`${this.filescheduler_url}/source/${sourceId}`);
  }

  /*******************************************============END FILE SCHEDULER SERVICE=======================**************************** */

  /*******************************************============END OF FILE CONFIGURATIONS SERVICE=======================**************************** */

  getAllFileSources(page = 0, size = 10, sortBy = 'id', direction = 'desc'): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get(`${this.srclocation_url}`, { params });
  }

  getAllFileSourcesForDropdown(): Observable<any> {
  const params = new HttpParams()
    .set('page', '0')
    .set('size', '1000')
    .set('sortBy', 'id')
    .set('direction', 'desc');

  return this.http.get(`${this.srclocation_url}`, { params });
}

  searchAllFileSources(params: {
    searchValue: string;
    page?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): Observable<SourceLocationSearchResult> {
    return this.http.get<any>(`${this.srclocation_url}/search`, { params }).pipe(
      map(response => ({
        data: response.result?.data || response.result?.content || [],
        currentPage: response.result?.currentPage ?? 0,
        totalItems: response.result?.totalItems ?? 0,
        totalPages: response.result?.totalPages ?? 0,
        message: response.message || '',
      }))
    );
  }

  createFileSource(data: any): Observable<any> {
    return this.http.post(`${this.srclocation_url}`, data);
  }

  updateFileSource(id: number, data: any): Observable<any> {
    return this.http.put(`${this.srclocation_url}/${id}`, data);
  }

  deleteFileSource(id: number): Observable<any> {
    return this.http.delete(`${this.srclocation_url}/${id}`);
  }
  getFileSourceById(id: number): Observable<any> {
    return this.http.get(`${this.srclocation_url}/${id}`);
  }

  activateFileSource(id: number): Observable<any> {
    return this.http.patch(
      `${this.srclocation_url}/file-sources/${id}/activate`,
      {},
    );
  }



  /*******************************************============END OF FILE SOURCES SERVICE=======================**************************** */

  /******************************************=============ENGINE CONTEXT SERVICE=========================*************************************/

  createEngineContext(payload: {
    columnName: string;
    active: boolean;
  }): Observable<any> {
    return this.http.post<any>(`${this.engine_url}create-pre-engine-configs`, payload);
  }



  getAllEngineContexts(
    page: number,
    size: number,
    sortBy: string,
    direction: string,
  ): Observable<any[]> { // Specify the return type as an array of any
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction,
    };

    return this.http.get<ApiResponse>(`${this.engine_url}getAllPreengineConfigs`, { params })
      .pipe(
        map(response => {
          // Check if response is valid and has data
          const data = response.result?.data || response.data || [];
          if (!Array.isArray(data)) {
            console.warn('Data is not an array');
            return [];
          }
          return data; // Return the actual data array
        }),
        catchError(error => {
          console.error('Error fetching engine contexts:', error);
          return of([]); // Return an empty array on error
        })
      );
  }


  updateEngineContext(id: number, data: any): Observable<any> {
    return this.http.put(`${this.engine_url}updatepreengineconfigs/${id}`, data);
  }



  getEngineContextById(id: number): Observable<any> {
    return this.http.get(`${this.engine_url}getpreengineconfigs/${id}`);
  }



  getAmountColumns(): Observable<Columns[]> {
    return this.http.get<Columns[]>(`${this.engine_url}amount-columns`).pipe(map(columns => columns))
  }



  //settelement gl configs

  createSettlementGlConfig(data:any){
  return this.http.post(`${this.settlement_gl_config_url}`,data)
  }

  updateSettlementGlConfig(id:number,data:any){
  return this.http.put(`${this.settlement_gl_config_url}/${id}`,data)
  }

  getSettlementGlConfigById(id:number){
  return this.http.get(`${this.settlement_gl_config_url}/${id}`)
  }
  // settlement gl configs

  getSettlementGlConfigs(
    page:number=0,
    size:number=10,
    sortBy:string="id",
    direction:string="desc",
    keyword?:string
  ){
    let params:any={
      page,
      size,
      sortBy,
      direction
    }

    if(keyword){
      params.keyword=keyword
    }

    return this.http.get<any>(`${this.settlement_gl_config_url}`,{params})
  }

  getSettlementGlConfigsByApprovalStatus(
    status:"APPROVED"|"PENDING"|"REJECTED",
    page:number=0,
    size:number=10,
    sortBy:string="id",
    direction:string="desc"
  ){
    const params={
      status,
      page,
      size,
      sortBy,
      direction
    }

    return this.http.get<any>(
      `${this.settlement_gl_config_url}/by-approval-status`,
      {params}
    )
  }

  approveSettlementGlConfig(id:number){
    return this.http.post(`${this.settlement_gl_config_url}/approve/${id}`,{})
  }

  rejectSettlementGlConfig(id:number,reason:string){
    const params=new HttpParams().set("reason",reason)
    return this.http.post(`${this.settlement_gl_config_url}/reject/${id}`,{}, {params})
  }

}
