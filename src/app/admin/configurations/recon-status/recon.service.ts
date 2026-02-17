import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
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

export interface ModuleType {
  id: number;
  name: string;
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
  status?: boolean;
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

  constructor(private http: HttpClient) { }

  getAllStatusConditions(page: number = 0, size: number = 10, sortBy: string = 'id', direction: string = 'asc'): Observable<StatusCondition[]> {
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

  search(searchValue: string, page: number = 0, size: number = 10): Observable<StatusCondition[]> {
    let params = new HttpParams()
      .set('searchValue', searchValue)
      .set('page', page.toString())
      .set('size', size.toString());

    return this.http.get<any>(`${this.reconStatusUrl}/search`, { params }).pipe(
      map(res => {
        console.log('Search status conditions response:', res);
        const data = res.entity?.data || res.data || res.result?.data || [];
        return Array.isArray(data) ? data : [];
      })
    );
  }

  getStatusConditionById(id: number): Observable<StatusCondition> {
    console.log('Fetching status condition by ID:', id);
    return this.http.get<StatusCondition>(`${this.reconStatusUrl}/${id}`).pipe(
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
  getReconStatusByModuleType(page: number, size: number, moduleTypeId: number): Observable<StatusCondition[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', moduleTypeId.toString());

    return this.http.get<any>(`${this.reconStatusUrl}/fetch-by-module-type`, { params }).pipe(
      map(res => {
        console.log('Get by module type response:', res);
        // Match the structure from your actual API response
        const data = res.entity?.data || res.data || res.result?.data || [];
        return Array.isArray(data) ? data : [];
      })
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


  deleteStatusCondition(id: number): Observable<void> {
    console.log('Deleting status condition ID:', id);

    return this.http.delete<void>(
      `${this.reconStatusUrl}/permanent-delete`,
      { params: { id: id.toString() } }
    );
  }


  getReconsByModuleType(page: number, size: number, moduleTypeId: number): Observable<any[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', moduleTypeId.toString());

    return this.http.get<any>(`${environment.apiUrl}/api/v1/recon-management/recon-mgt-records`, { params }).pipe(
      map(res => {
        console.log('Get recons response:', res);
        const data = res.payload || res.entity?.data || res.data || [];
        return Array.isArray(data) ? data : [];
      })
    );
  }



   getAllModuleTypes(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'asc'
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
          ? data.map(item => ({
              id: item.id,
              name: item.moduleName || item.name
            }))
          : [];
      }),
      catchError(error => {
        console.error('Error fetching module types:', error);
        return throwError(() => error);
      })
    );
  }

  // getAllModuleTypes(page: number = 0, size: number = 1000, sortBy: string = 'id', direction: string = 'asc'): Observable<any[]> {
  //   const params = new HttpParams()
  //     .set('page', page.toString())
  //     .set('size', size.toString())
  //     .set('sortBy', sortBy)
  //     .set('direction', direction);

  //   return this.http.get<any>(`${this.moduleTypeUrl}/getAll`, { params }).pipe(
  //     map(response => {
  //       console.log('Module types response:', response);
  //       const data = response.result?.data || response.data || [];
  //       return Array.isArray(data)
  //         ? data.map((item: any) => ({
  //           id: item.id,
  //           name: item.moduleName || item.name
  //         }))
  //         : [];
  //     })
  //   );
  // }



  //Test SFTP Connection
  testSftpConnection(request: SftpTestConnectionRequest): Observable<any> {
    console.log('Testing SFTP connection:', request);
    return this.http.post<any>(`${this.sftpUrl}/test-connection`, request);
  }


  downloadSftpFolder(sourceLocationId: number, dateStr: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr)

    console.log('Downloading SFTP folder with params:', { sourceLocationId, dateStr });
    return this.http.post<any>(`${this.sftpUrl}/download-folder`, null, { params });
  }



  downloadSftpFile(sourceLocationId: number, dateStr: string): Observable<any> {
    const params = new HttpParams()
      .set('sourceLocationId', sourceLocationId.toString())
      .set('dateStr', dateStr);

    console.log('Downloading SFTP file with params:', { sourceLocationId, dateStr });
    return this.http.get<any>(`${this.sftpUrl}/download-file`, { params });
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

    console.log('Downloading database data with params:', { sourceLocationId, dateStr});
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

  getStatusColumnPreference(data: any): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/api/v1/recon/get-preference-table-by-module-type-and-status`, { params: data });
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
  // Example method to get all file configurations
  getAllFileConfigurations(): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/file-configs`);
  }

  //Compute Variance
  public computeVariance(params: {moduleTypeId: any, date: any}): Observable<any>{
    const url = `${environment.baseUrl}/api/v1/variance-calculation`
    return this.http.post<any>(url, params)
  }

  //Get Variance computed on specific Dates
  public getVariancebyDate(params: {moduleTypeId: any, date: any, page: number, size: number }): Observable<any>{
    const url = `${environment.baseUrl}/api/v1/variance-calculation/fetch-by-date`
    return this.http.get<any>(url, {params})
  }

  //Get Variance History
  public fetchVarianceHistory(params: {moduleTypeId: any, page: number, size: number }): Observable<any>{
    const url = `${environment.baseUrl}/api/v1/variance-calculation/all`
    return this.http.get<any>(url, {params})
  }

}





