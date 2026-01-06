import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface MatchingRuleConfig {
  id?: number;
  matchingRuleName: string;
  matchingConfigId: number;
  matchingConfigName?: string;
  sourceColumns: string[];
  destinationColumns: string[];
  sourceColumnsTranType: string;
  destinationColumnsTranType: string;
  tolerance: number;
  priority: number;
  status: boolean;
  createdBy?: string;
  createdAt?: string;
  updatedBy?: string;
  updatedAt?: string;
}

export interface MatchingConfig {
  id: number;
  matchingConfigName: string;
}

export interface ColumnResponse {  // New: Interface for columns (from your DTO)
  id: number;
  columnName: string;
  // Add other fields if needed
}

export interface ApiResponse<T> {
  result?: {
    data: T[];
    totalElements: number;
    totalPages: number;
    currentPage: number;
  };
  data?: {
    content: T[];
    totalElements: number;
    totalPages: number;
    number: number;
  };
  content?: T[];
  totalElements?: number;
  totalPages?: number;
  number?: number;
}

@Injectable({
  providedIn: 'root'
})
export class MatchingRuleConfigsService {
  private apiUrl = `${environment.apiUrl}/api/v1/matching-rule-configs`;
  private matchingConfigUrl = `${environment.apiUrl}/api/v1/matching-configs`;
  private columnsUrl = `${environment.apiUrl}/api/v1/columns`;  // New: Columns endpoint

  constructor(private http: HttpClient) {}

  // Matching Config Methods (for dropdown/mapping)
  getAllMatchingConfigs(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'asc'
  ): Observable<ApiResponse<MatchingConfig>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
    return this.http.get<ApiResponse<MatchingConfig>>(this.matchingConfigUrl, { params });
  }

  // New: Columns Methods (for source/destination dropdowns)
  getAllColumns(
    page: number = 0,
    size: number = 1000,
    sortBy: string = 'id',
    direction: string = 'asc'
  ): Observable<ApiResponse<ColumnResponse>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
    return this.http.get<ApiResponse<ColumnResponse>>(this.columnsUrl, { params });
  }

  // Matching Rule Config Methods
  createMatchingRuleConfig(data: MatchingRuleConfig): Observable<MatchingRuleConfig> {
    return this.http.post<MatchingRuleConfig>(this.apiUrl, data);
  }

  getAllMatchingRuleConfigs(
    page: number = 0,
    size: number = 10,
    sortBy: string = 'id',
    direction: string = 'asc'
  ): Observable<ApiResponse<MatchingRuleConfig>> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
    return this.http.get<ApiResponse<MatchingRuleConfig>>(this.apiUrl, { params });
  }

  getMatchingRuleConfigById(id: number): Observable<MatchingRuleConfig> {
    return this.http.get<MatchingRuleConfig>(`${this.apiUrl}/${id}`);
  }

  updateMatchingRuleConfig(id: number, data: MatchingRuleConfig): Observable<MatchingRuleConfig> {
    return this.http.put<MatchingRuleConfig>(`${this.apiUrl}/${id}`, data);
  }

  deleteMatchingRuleConfig(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  searchMatchingRuleConfigs(
    searchValue: string,
    page: number = 0,
    size: number = 10,
    sortBy: string = 'id',
    direction: string = 'asc'
  ): Observable<ApiResponse<MatchingRuleConfig>> {
    let params = new HttpParams()
      .set('searchValue', searchValue)
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);
    return this.http.get<ApiResponse<MatchingRuleConfig>>(`${this.apiUrl}/search`, { params });
  }

  getMatchingRuleConfigsByStatus(status: boolean): Observable<MatchingRuleConfig[]> {
    return this.http.get<MatchingRuleConfig[]>(`${this.apiUrl}/status/${status}`);
  }

  getMatchingRuleConfigsByMatchingConfig(matchingConfigId: number): Observable<MatchingRuleConfig[]> {
    return this.http.get<MatchingRuleConfig[]>(`${this.apiUrl}/matching-config/${matchingConfigId}`);
  }

  getMatchingRuleConfigsByMatchingConfigOrdered(matchingConfigId: number): Observable<MatchingRuleConfig[]> {
    return this.http.get<MatchingRuleConfig[]>(`${this.apiUrl}/matching-config/${matchingConfigId}/ordered`);
  }
}