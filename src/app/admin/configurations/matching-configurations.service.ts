import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

interface ApiResponse {
  result?: {
    data?: any[];
  };
  data?: any[];
}

export interface MatchingConfigSearchResult {
  data: MatchingConfig[];
  currentPage: number;
  totalItems: number;
  totalPages: number;
  message: string;
}

export interface MatchingConfig {
  id?: number;
  matchingConfigName: string;
  moduleTypeId: number;
  moduleTypeName?: string;
  rules: Rule[];
  pairIdentifiers: PairIdentifier[];
  duplicateKeys?: { sourceColumns: string[], destinationColumns: string[] };
  chargeIdentifiers?: ChargeIdentifier[];
  status: boolean;
}

export interface ChargeIdentifier {
  id?: number;
  glMaintenanceId: number;
  sourceType: 'SOURCE' | 'DESTINATION';
  identificationType: 'COLUMN_MATCH' | 'GROUP_AMOUNT';
  conditions?: { [key: string]: any };
}

export interface Rule {
  matchingRuleName: string;
  sourceColumn: string;
  destinationColumn: string;
  operator: string;
  value: string;
  group: number;
  tolerance: number;
  priority: number;
  matchConditions?: MatchCondition[];
}

export interface MatchCondition {
  id?: number;
  appliedTo: string;
  applyToSpecificColumn: boolean;
  columnName?: string;
  operator: string;
  conditionValue?: string;
  logicalOperator: string;
  sequenceOrder: number;
  status?: boolean;
}

export interface PairIdentifier {
  sourceColumn: string;
  destinationColumn: string;
  operator: string;
  value: string;
  group: number;
}
export interface DuplicateKey {
  id?: number;
  sourceColumns: string[];
  destinationColumns: string[];
  sourceColumnsDisplay?: string;
  destinationColumnsDisplay?: string;
}

export interface ModuleType {
  id: number;
  name: string;
  moduleName?: string;
  reconType?: string;
}

export interface Column {
  id: number;
  columnName: string;
  headerName: string;
  dataType: string;
  status: boolean;
}

export interface GlMaintenance {
  id: number;
  glName: string;
  glNumber: string;
  status: boolean;
  approvalStatus: string;
}

@Injectable({
  providedIn: 'root'
})
export class MatchingConfigurationsService {
  private matchingApiUrl = `${environment.apiUrl}/api/v1/matching-configs`;
  private moduleTypeUrl = `${environment.apiUrl}/api/v1/module-type`;
  private columnsUrl = `${environment.apiUrl}/api/v1/columns`;
  private glMaintenanceUrl = `${environment.apiUrl}/api/v1/gl-maintenance`;
  constructor(private http: HttpClient) { }

  getAll(): Observable<MatchingConfig[]> {
    let params = new HttpParams()
      .set('page', '0')
      .set('size', '1000')
      .set('sortBy', 'id')
      .set('direction', 'desc');

    return this.http.get<any>(this.matchingApiUrl, { params }).pipe(
      map(res => {
        const rawData = res.result?.data || res.result?.content || [];
        return rawData.map((item: any) => ({
          ...item,
          duplicateKeys: item.duplicateKeyResponseDTO || undefined
        }));
      })
    );
  }

  search(params: {
    searchValue: string;
    page?: number;
    size?: number;
    sortBy?: string;
    direction?: string;
  }): Observable<MatchingConfigSearchResult> {
    return this.http.get<any>(`${this.matchingApiUrl}/search`, { params }).pipe(
      map(res => ({
        data: (res.result?.data || res.result?.content || []).map((item: any) => ({
          ...item,
          duplicateKeys: item.duplicateKeyResponseDTO || undefined
        })),
        currentPage: res.result?.currentPage ?? 0,
        totalItems: res.result?.totalItems ?? 0,
        totalPages: res.result?.totalPages ?? 0,
        message: res.message || '',
      }))
    );
  }

  getById(id: number): Observable<MatchingConfig> {
    return this.http.get<any>(`${this.matchingApiUrl}/${id}`).pipe(
      map(res => {
        const config = res;
        return {
          ...config,
          duplicateKeys: config.duplicateKeyResponseDTO || undefined
        } as MatchingConfig;
      })
    );
  }

  create(data: MatchingConfig): Observable<MatchingConfig> {
    return this.http.post<MatchingConfig>(this.matchingApiUrl, data);
  }

  update(id: number, data: MatchingConfig): Observable<MatchingConfig> {
    return this.http.put<MatchingConfig>(`${this.matchingApiUrl}/${id}`, data);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.matchingApiUrl}/${id}`);
  }

  // Module Types
  getAllModuleTypes(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'moduleName',
    direction: string = 'asc'
  ): Observable<ModuleType[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<ApiResponse>(`${this.moduleTypeUrl}/getAll`, { params }).pipe(
      map(response => {
        const data = response?.result?.data ?? response?.data ?? [];

        if (!Array.isArray(data)) {
          console.warn('Expected array but received:', data);
          return [];
        }

        return data.filter(item => item.status === true).map((item, index) => ({
          ...item,
          id: item.id,
          name: item.name || item.moduleName,
          index: index + 1
        })) as ModuleType[];
      }),
      catchError(error => {
        console.error('Failed to fetch module types:', error);
        return of([]);
      })
    );
  }

  // Columns
  getAllColumns(page: number = 0, size: number = 1000, sortBy: string = 'id', direction: string = 'asc'): Observable<Column[]> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(this.columnsUrl, { params }).pipe(
      map(response => {
        const data = response.result?.data || response.content || response;
        return Array.isArray(data)
          ? data.map((item: any) => ({
            id: item.id,
            columnName: item.columnName,
            headerName: item.headerName,
            dataType: item.dataType,
            status: item.status
          }))
          : [];
      })
    );
  }
  // GL Maintenances
  getAllGlMaintenances(page: number = 0, size: number = 1000, sortBy: string = 'id', direction: string = 'desc')
    : Observable<GlMaintenance[]> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())

      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(`${this.glMaintenanceUrl}/paginated`, { params }).pipe(
      map((res) => {
        const data = res?.success ? res?.result?.data : res?.result?.content ?? [];
        return Array.isArray(data)
          ? data.map((item: any) => ({
            id: item.id ?? 0,
            glName: item.glName || '',
            glNumber: item.glNumber || '',
            currencyId: item.currencyId ?? null,
            approvalStatus: item.approvalStatus || '',
            status: !!item.status
          }))
          : [];
      }),
      catchError(() => of([]))
    );
  }
}
