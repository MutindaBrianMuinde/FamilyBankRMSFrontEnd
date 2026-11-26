import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';
import { truncate } from 'fs/promises';





interface ApiResponse {
  result?: {
    data?: any[];
  };
  data?: any[];
}

export type ConflictPolicy = 'SKIP' | 'REPLACE' | 'MERGE' | 'BACKUP_REPLACE';

export interface SftpDownloadResult {
  jobId?: string;
  taskId?: string;
  status?: string;
  outcome?: string;
  allowedActions?: string[];
  [key: string]: unknown;
}

export interface SftpDownloadResponse {
  success?: boolean;
  code?: number | string;
  status?: string;
  outcome?: string;
  jobId?: string;
  taskId?: string;
  message?: string;
  result?: SftpDownloadResult;
}

export interface ReconSearchResult {
  data: StatusCondition[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface ReconMgtSearchResult {
  data: any[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface ModuleType {
  id: number;
  name: string;
  processType?: string;
  glNumberMatchWithStatementAccount?: boolean;
}

export enum OperationType {
  AMOUNT_DIFF = 'AMOUNT_DIFF',
  DATE_COMPARISON = 'DATE_COMPARISON',
  NUMERIC_COMPARISON = 'NUMERIC_COMPARISON',
  REGEX_PATTERN_MATCH = 'REGEX_PATTERN_MATCH',
  TEXT_CONTAINS = 'TEXT_CONTAINS',
  TEXT_EQUALS = 'TEXT_EQUALS',
  TEXT_NOT_EQUALS = 'TEXT_NOT_EQUALS',
  TEXT_PREFIX = 'TEXT_PREFIX',
  TEXT_SUFFIX = 'TEXT_SUFFIX'
}

export enum ConditionCategory {
  DESTINATION = 'DESTINATION',
  DESTINATION_VS_DESTINATION = 'DESTINATION_VS_DESTINATION',
  SOURCE = 'SOURCE',
  SOURCE_VS_DESTINATION = 'SOURCE_VS_DESTINATION',
  SOURCE_VS_SOURCE = 'SOURCE_VS_SOURCE'
}

export interface Condition {
  id?: number;
  sequenceOrder: number;
  operationType: OperationType;
  conditionCategory: ConditionCategory;
  fieldA: string;
  operator: string;
  fieldB: string;
  literalValue: string;
}

export interface StatusCondition {
  id?: number;
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
  hasManualMatching?: boolean;
  isUsedToProcessOtherStatuses?: boolean;
  moduleTypeId: number;
  moduleTypeName?: string;
  conditions: Condition[];
  conditionsCount?: number;
  isActive?: boolean;
  status: string; 
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  updatedBy?: string;
}


export interface SftpTestConnectionRequest {
  hostname: string;
  port: number;
  username: string;
  password: string;
  remotePath: string;
  localPath: string;
}
export interface EmailTestConnectionRequest {
  hostname: string;
  port: number;
  username: string;
  password: string;
  emailProvider?: string;
}


export interface FileDownloadProgress {
  status: string;
  progress: number;
  totalFiles?: number;
  processedFiles?: number;
  message?: string;
  completedAt?: string;
}


export interface DatabaseTestConnectionRequest {
  hostname: string;
  port: number;
  username: string;
  password: string;
  databaseType: string;
  databaseName: string;
  authDatabase?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReconService {
  private reconStatusUrl = `${environment.apiUrl}/api/v1/recon-status-config`;
  private moduleTypeUrl = `${environment.apiUrl}/api/v1/module-type`;
  private sftpUrl = `${environment.apiUrl}/api/v1/sftp-files`;
  private emailUrl = `${environment.apiUrl}/api/v1/mail`;
  private databaseUrl = `${environment.apiUrl}/api/v1/database-files`;
  private reconMgtUrl = `${environment.apiUrl}/api/v1/recon-management`;

  constructor(private http: HttpClient) { }

  getAllStatusConditions(page: number = 0, size: number = 10, sortBy: string = 'id', direction: string = 'desc'): Observable<StatusCondition[]> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(`${this.reconStatusUrl}/all`, { params }).pipe(
      map(res => {
        console.log('Get all status conditions response:', res);
        const data = res.entity?.data || res.data || res.result?.data || [];
        return Array.isArray(data) ? data : [];
      })
    );
  }

  search(params: {
    searchValue: string;
    page?: number;
    size?: number;
  }): Observable<ReconSearchResult> {
    return this.http.get<any>(`${this.reconStatusUrl}/search`, { params }).pipe(
      map(res => ({
        data: (res.entity?.data || res.data || res.result?.data || []) as StatusCondition[],
        currentPage: res.entity?.currentPage ?? res.result?.currentPage ?? 0,
        totalItems: res.entity?.totalItems ?? res.result?.totalItems ?? 0,
        totalPages: res.entity?.totalPages ?? res.result?.totalPages ?? 0,
        message: res.message || '',
      }))
    );
  }

  getStatusConditionById(id: number): Observable<StatusCondition> {
    console.log('Fetching status condition by ID:', id);
    return this.http.get<StatusCondition>(`${this.reconStatusUrl}/id/${id}`).pipe(
      map(res => {
        console.log('Get by ID response:', res);
        return res['entity'] || res;
      })
    );
  }

  createStatusCondition(data: StatusCondition): Observable<StatusCondition> {
    console.log('Creating status condition:', data);
    return this.http.post<StatusCondition>(this.reconStatusUrl, data);
  }

  updateStatusCondition(id: number, data: StatusCondition): Observable<StatusCondition> {
    console.log('Updating status condition ID:', id, 'with data:', data);
    const payload = { ...data, id: id };
    return this.http.put<StatusCondition>(`${this.reconStatusUrl}/update`, payload);
  }
  
getReconStatusByModuleType(
  page = 0,
  size = 1000,
  moduleTypeId: number,
  status?: string  // optional — omitted means fetch all regardless of status
): Observable<any> {
  let params = new HttpParams()
    .set('page', page)
    .set('size', size)
    .set('moduleTypeId', moduleTypeId);

  // Only append status if explicitly provided
  if (status) {
    params = params.set('status', status);
  }

  return this.http.get<any>(`${this.reconStatusUrl}/fetch-by-module-type`, { params }).pipe(
    map(response => response?.result?.data || response?.entity?.data || [])
  );
}
  //soft delete
  // deleteStatusCondition(id: number): Observable<void> {
  //   console.log('Deleting status condition ID:', id);

  //   return this.http.put<void>(
  //     `${this.reconStatusUrl}/soft-delete`,
  //     null,
  //     { params: { id: id.toString() } }
  //   );
  // }

  deleteStatusCondition(id: number, moduleTypeId: number): Observable<void> {
    console.log('Deleting status condition ID:', id);

    return this.http.delete<void>(
      `${this.reconStatusUrl}/permanent-delete`,
      { params: { id: id.toString(), moduleTypeId: moduleTypeId.toString() } }
    );
  }

  deleteStatus(id: number, moduleTypeId: number): Observable<void> {
    console.log('Soft deleting status condition ID:', id);

    return this.http.put<void>(
      `${this.reconStatusUrl}/soft-delete`,
      null,
      { params: { id: id.toString(), moduleTypeId: moduleTypeId.toString() } }
    );
  }

  restoreStatus(id: number, moduleTypeId: number): Observable<void> {
    console.log('Restoring status condition ID:', id);

    return this.http.put<void>(
      `${this.reconStatusUrl}/restore`, null,
      { params: { id: id.toString(), moduleTypeId: moduleTypeId.toString() } }
    );
  }


  getReconsByModuleType(page: number, size: number, moduleTypeId: number): Observable<any[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', moduleTypeId.toString());

    return this.http.get<any>(`${this.reconMgtUrl}/recon-mgt-records`, { params }).pipe(
    
    );
  }

  getAllRecons(page: number, size: number): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    return this.http.get<any>(
      `${this.reconMgtUrl}/recon-mgt-records`, { params }
    );
  }

  getLatestSuccessfulReconDateForInitiation(moduleTypeId: number, sessionId?: number): Observable<any> {
    let params = new HttpParams().set('moduleTypeId', moduleTypeId.toString());
    if (sessionId != null) {
      params = params.set('sessionId', sessionId.toString());
    }

    return this.http.get<any>(`${this.reconMgtUrl}/latest-successful-recon-date/initiation`, { params });
  }

  searchAllReconMgt(params: {
    page: number;
    size: number;
    reconDate?: string;
    sessionId?: string;
    moduleTypeId?: string;
    query?: string;
  }): Observable<ReconMgtSearchResult> {
    console.log('API Request: GET', `${this.reconMgtUrl}/recon-mgt-records/search`, 'with params:', params);
    return this.http.get<any>(`${this.reconMgtUrl}/recon-mgt-records/search`, { params }).pipe(
      map(response => {
        console.log('API Response:', response);
        return {
          data: response?.payload || response.result?.content || response.data || [],
          currentPage: response?.currentPage ?? 0,
          totalItems: response?.totalItems ?? 0,
          totalPages: response?.totalPages ?? 0,
          message: response?.message || '',
        };
      }),
      catchError(error => {
        console.error('Error in searchAllReconMgt:', error);
        return throwError(() => error);
      })
    );
  }

  getAllModuleTypes(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'desc'
  ): Observable<ModuleType[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<ApiResponse>(`${this.moduleTypeUrl}/getAll`, { params }).pipe(
      map(response => {
        const data = response.result?.data || response.data || [];
        return Array.isArray(data)
          ? data.filter(item => item.status === true)
            .map(item => ({
              id: item.id,
              name: item.moduleName || item.name,
              processType: item.processType,
              glNumberMatchWithStatementAccount: item.glNumberMatchWithStatementAccount
            }))
          : [];
      }),
      catchError(error => {
        console.error('Error fetching module types:', error);
        return throwError(() => error);
      })
    );
  }

  //Test SFTP Connection
  testSftpConnection(request: SftpTestConnectionRequest): Observable<any> {
    console.log('Testing SFTP connection:', request);
    return this.http.post<any>(`${this.sftpUrl}/test-connection`, request);
  }


  downloadSftpFolder(sourceLocationId: number, dateStr: string, jobId: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr)
      .set('jobId', jobId);
    console.log('Downloading SFTP folder with params:', { sourceLocationId, dateStr });
    return this.http.post<any>(`${this.sftpUrl}/download-folder`, null, { params });
  }



  downloadSftpFile(sourceLocationId: number, dateStr: string, jobId?: string, onConflict?: ConflictPolicy): Observable<SftpDownloadResponse> {
    let params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr);
    if (jobId) params = params.set('jobId', jobId);
    if (onConflict) params = params.set('onConflict', onConflict);
    console.log('Downloading SFTP file with params:', { sourceLocationId, dateStr });
    return this.http.get<SftpDownloadResponse>(`${this.sftpUrl}/download-file`, { params });
  }

  getSftpDownloadProgress(taskId: string): Observable<FileDownloadProgress> {
    return this.http.get<FileDownloadProgress>(`${this.sftpUrl}/progress/${taskId}`);
  }

  // Get file list from SFTP before downloading 

  getSftpFileList(sourceLocationId: number, dateStr: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr);

    return this.http.get<any>(`${this.sftpUrl}/list-files`, { params }).pipe(
      map(res => {
        const data = res.entity?.data || res.data || res.result || res;
        return data;
      })
    );
  }





  // ==================== EMAIL File Operations ====================

  // Test EMAIL Connection

  testEmailConnection(request: EmailTestConnectionRequest): Observable<any> {
    console.log('Testing EMAIL connection:', request);
    return this.http.post<any>(`${this.emailUrl}/test-connection`, request);
  }


  // Download emails within date range


  downloadEmailFolder(email: string, dateFrom: string, dateTo: string): Observable<any> {
    const body = {
      email: email.toString(),
      dateFrom: dateFrom,
      dateTo: dateTo
    };

    console.log('Downloading emails with body:', body);
    return this.http.post<any>(`${this.emailUrl}/download`, body);
  }

  //get email download progress
  getEmailDownloadProgress(taskId: string): Observable<FileDownloadProgress> {
    return this.http.get<FileDownloadProgress>(`${this.emailUrl}/progress/${taskId}`);
  }




  // ==================== DATABASE File Operations ====================
  // Test DATABASE Connection


  testDatabaseConnection(request: DatabaseTestConnectionRequest): Observable<any> {
    console.log('Testing DATABASE connection:', request);
    return this.http.post<any>(`${this.databaseUrl}/test-connection`, request);
  }


  //Download data from database
  downloadDatabaseFolder(sourceLocationId: number, dateStr: string, async: boolean = false): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr)
      .set('async', async.toString());

    console.log('Downloading database data with params:', { sourceLocationId, dateStr });
    return this.http.post<any>(`${this.databaseUrl}/download-folder`, null, { params });
  }


  //Get record count before downloading
  getDatabaseRecordCount(sourceLocationId: number, dateStr: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr);

    return this.http.get<any>(`${this.databaseUrl}/count`, { params }).pipe(
      map(res => {
        const data = res.entity || res.data || res.result || res;
        return data;
      })
    );
  }


  // Get database download progress for async operations
  getDatabaseDownloadProgress(taskId: string): Observable<FileDownloadProgress> {
    return this.http.get<FileDownloadProgress>(`${this.databaseUrl}/progress/${taskId}`);
  }



  downloadEmailFile(sourceLocationId: number, dateStr: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr);

    console.log('Downloading email file with params:', { sourceLocationId, dateStr });
    return this.http.post<any>(`${this.emailUrl}/download-file`, null, { params });
  }

  //download A SINGLE RECORD FROM DB





  //maker-checker

reviewReconStatus(id: number, action: 'Approve' | 'Reject', moduleTypeId: number, reason?: string): Observable<any> {
  const body = {
    id,
    moduleTypeId,
    action,
    reason: reason || ''
  };

  return this.http.put<any>(`${this.reconStatusUrl}/review`, body);
}

getReconStatusByApprovalStatus(
  status: string,
  page = 0,
  size = 1000
): Observable<any> {
  const params = new HttpParams()
    .set('page', page)
    .set('size', size)
    .set('status', status);

  return this.http.get<any>(`${this.reconStatusUrl}/all`, { params }).pipe(
    map(response => response?.result?.data ||response?.entity?.data || [])
  );
}

  downloadDatabaseFile(sourceLocationId: number, dateStr: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr);

    console.log('Downloading database file with params:', { sourceLocationId, dateStr });
    return this.http.post<any>(`${this.databaseUrl}/download-file`, null, { params });
  }
  //Save Users Table Preference on difference status classifications
  saveTablePreference(data: any): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/api/v1/recon/create-preference-table`, data);
  }

  //Search User's Table Preference via email, moduleId, statusClassificationName
  searchTablePreference(data: any): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/api/v1/recon/search-preference-table`, { params: data });
  }


  onboardExceptions(
    moduleTypeId: number,
    glMaintenanceId: number,
    saveToDb: boolean,
    formData: FormData
  ): Observable<any> {
    const params = new HttpParams()
      .set('moduleTypeId', moduleTypeId.toString())
      .set('glMaintenanceId', glMaintenanceId.toString())
      .set('saveToDb', saveToDb.toString());

    return this.http.post(
      `${environment.apiUrl}/api/v1/recon/onboard-exceptions`,
      formData,
      { params }
    );
  }

  public onboardedExceptionFileSearch(params): Observable<any> {
    return this.http.get<any[]>(`${environment.baseUrl}/api/v1/recon/search-onboarded`, { params });
  }

  public fetchOnboardedExceptionFiles(params): Observable<any> {
    return this.http.get<any[]>(`${environment.baseUrl}/api/v1/recon/list-onboarded`, { params });
  }

  downloadOnboardedExceptionFiles(id: Number): Observable<Blob> {
    const url = `${environment.baseUrl}/api/v1/recon/download-onboarded/${id}`;
  
    return this.http.get(url, {
      responseType: "blob",
      headers: new HttpHeaders({
        Accept:
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    });
  }

  // Example method to get all file configurations
  getAllFileConfigurations(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/file-configs`);
  }
}
