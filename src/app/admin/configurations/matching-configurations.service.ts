import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from 'src/environments/environment'; 

export interface MatchingConfig {
  id?: number;
  matchingConfigName: string;
  moduleTypeId: number;
  moduleTypeName?: string;
  rules: Rule[];
  pairIdentifiers: PairIdentifier[];
  duplicateKeys?: { sourceColumns: string[], destinationColumns: string[] };
  status: boolean;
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
}

export interface PairIdentifier {
  sourceColumn: string;
  destinationColumn: string;
  operator: string;
  value: string;
  group: number;
}

export interface ModuleType {
  id: number;
  name: string;
  moduleName?: string;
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
export class MatchingConfigurationsService {
  private matchingApiUrl = `${environment.apiUrl}/api/v1/matching-configs`;
  private moduleTypeUrl = `${environment.apiUrl}/api/v1/module-type`;
  private columnsUrl = `${environment.apiUrl}/api/v1/columns`;

  constructor(private http: HttpClient) {}

  // Matching Config CRUD
  getAll(): Observable<MatchingConfig[]> {
    let params = new HttpParams()
      .set('page', '0')
      .set('size', '1000')
      .set('sortBy', 'id')
      .set('direction', 'asc');

    return this.http.get<any>(this.matchingApiUrl, { params }).pipe(
      map(res => {
        const rawData = res.result?.data || res.result?.content || [];
        // Map each item to rename duplicateKeyResponseDTO to duplicateKeys
        return rawData.map((item: any) => ({
          ...item,
          duplicateKeys: item.duplicateKeyResponseDTO || undefined
        }));
      })
    );
  }

  getById(id: number): Observable<MatchingConfig> {
    return this.http.get<any>(`${this.matchingApiUrl}/${id}`).pipe(
      map(res => {
        const config = res; // Assuming direct object, adjust if wrapped (e.g., res.result)
        // Rename duplicateKeyResponseDTO to duplicateKeys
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
  getAllModuleTypes(page: number = 0, size: number = 1000, sortBy: string = 'id', direction: string = 'asc'): Observable<ModuleType[]> {
    const params = { page: page.toString(), size: size.toString(), sortBy, direction };
    return this.http.get<any>(`${this.moduleTypeUrl}/getAll`, { params }).pipe(
      map(response => {
        const data = response.result?.data || response;
        return Array.isArray(data)
          ? data.map((item: any) => ({
              id: item.id,
              name: item.name || item.moduleName
            }))
          : [];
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
}