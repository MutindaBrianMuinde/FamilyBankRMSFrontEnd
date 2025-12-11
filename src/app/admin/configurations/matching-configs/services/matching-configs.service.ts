// matching-configs.service.ts
import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

export interface MatchingConfig {
  id?: number;
  matchingConfigName: string;
  moduleTypeId: number;
  moduleName?: string;
  status?: boolean;
  createdBy?: string;
  createdAt?: Date;
  updatedBy?: string;
  updatedAt?: Date;
  deletedBy?: string | null;
}

export interface ModuleType {
  id: number;
  moduleName: string;
  deletedBy?: string | null;
}

@Injectable({
  providedIn: 'root'
})
export class MatchingConfigsService {
  private apiUrl = `${environment.apiUrl}/api/v1/matching-configs`;
  private moduleTypeUrl = `${environment.apiUrl}/api/v1/module-type`;

  constructor(private http: HttpClient) {}

  // Module Type Methods - FIXED VERSION
  getAllModuleTypes(
    page: number = 0, 
    size: number = 1000, 
    sortBy: string = 'id', 
    direction: string = 'asc'
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(`${this.moduleTypeUrl}/getAll`, { params });
  }

  // Alternative: Get all module types without pagination
  getAllModuleTypesSimple(): Observable<any> {
    return this.http.get<any>(`${this.moduleTypeUrl}/getAllSimple`);
  }

  getModuleTypeById(id: number): Observable<any> {
    return this.http.get(`${this.moduleTypeUrl}/${id}`);
  }

  searchModuleTypes(keyword: string): Observable<any> {
    return this.http.get(`${this.moduleTypeUrl}/search`, { 
      params: { keyword } 
    });
  }

  // Matching Config Methods
  createMatchingConfig(data: MatchingConfig): Observable<any> {
    return this.http.post(this.apiUrl, data);
  }

  // Get all matching configs with pagination
  getAllMatchingConfigs(
    page: number = 0, 
    size: number = 10, 
    sortBy: string = 'id', 
    direction: string = 'asc'
  ): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get(this.apiUrl, { params });
  }

  // Get matching config by ID
  getMatchingConfigById(id: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/${id}`);
  }

  // Update matching config
  updateMatchingConfig(id: number, data: MatchingConfig): Observable<any> {
    return this.http.put(`${this.apiUrl}/${id}`, data);
  }

  // Soft delete matching config
  deleteMatchingConfig(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`);
  }

  // Search matching configs
  searchMatchingConfigs(
    searchValue: string, 
    page: number = 0, 
    size: number = 10, 
    sortBy: string = 'id', 
    direction: string = 'asc'
  ): Observable<any> {
    let params = new HttpParams()
      .set('searchValue', searchValue)
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get(`${this.apiUrl}/search`, { params });
  }

  // Get matching configs by status
  getMatchingConfigsByStatus(status: boolean): Observable<any> {
    return this.http.get(`${this.apiUrl}/status/${status}`);
  }

  // Get matching configs by module type
  getMatchingConfigsByModuleType(moduleTypeId: number): Observable<any> {
    return this.http.get(`${this.apiUrl}/module-type/${moduleTypeId}`);
  }
}