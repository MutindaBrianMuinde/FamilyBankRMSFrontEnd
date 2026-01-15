import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

// Add these enums at the top of recon.service.ts
export enum OperationType {
  AMOUNT_DIFF = "AMOUNT_DIFF",
  DATE_COMPARISON = "DATE_COMPARISON",
  NUMERIC_COMPARISON = "NUMERIC_COMPARISON",
  REGEX_PATTERN_MATCH = "REGEX_PATTERN_MATCH",
  TEXT_CONTAINS = "TEXT_CONTAINS",
  TEXT_EQUALS = "TEXT_EQUALS",
  TEXT_NOT_EQUALS = "TEXT_NOT_EQUALS",
  TEXT_PREFIX = "TEXT_PREFIX",
  TEXT_SUFFIX = "TEXT_SUFFIX",
}

export enum ConditionCategory {
  DESTINATION = "DESTINATION",
  DESTINATION_VS_DESTINATION = "DESTINATION_VS_DESTINATION",
  SOURCE = "SOURCE",
  SOURCE_VS_DESTINATION = "SOURCE_VS_DESTINATION",
  SOURCE_VS_SOURCE = "SOURCE_VS_SOURCE",
}

// Update the Condition interface
export interface Condition {
  id?: number;
  sequenceOrder: number;
  operationType: OperationType;  // Changed from string
  conditionCategory: ConditionCategory;  // Changed from string
  fieldA: string;
  operator: string;
  fieldB: string;
  literalValue: string;
}

// Keep the rest of StatusCondition interface as is
export interface StatusCondition {
  id?: number;
  statusName: string;
  reason: string;
  priority: number;
  isCarriedForward: boolean;
  hasManualMatching: boolean;
  conditions: Condition[];
  moduleTypeId: number;
}
export interface ModuleType {
  id: number;
  name: string;
  moduleName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReconService {
  private srclocation_url = `${environment.apiUrl}/api/v1/source-locations`;
  private reconStatusurl = `${environment.apiUrl}/api/v1/recon-status-config`;
  private moduleTypeUrl = `${environment.apiUrl}/api/v1/module-type`;

  constructor(private http: HttpClient) {}

  // Status Conditions CRUD
  // getAllStatusConditions(page: number = 0, size: number = 1000): Observable<StatusCondition[]> {
  //   let params = new HttpParams()
  //     .set('page', page.toString())
  //     .set('size', size.toString());

  //   return this.http.get<any>(`${this.reconStatusurl}/all`, { params }).pipe(
  //     map(res => {
  //       const data = res.result?.data || res.entity?.data || res.data || [];
  //       return Array.isArray(data) ? data : [];
  //     })
  //   );
  // }


    getAllStatusConditions(page: number = 0, size: number = 10): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());

    return this.http.get(`${this.reconStatusurl}/all`, { params }).pipe(
      map((response: any) => {
        // Extract data from the response structure
        if (response && response.entity) {
          return {
            ...response.entity,
            data: response.entity.data || []
          };
        }
        return response;
      })
    );
  }

  getById(id: number): Observable<StatusCondition> {
    return this.searchStatusCondition(id);
  }

  searchStatusCondition(id: number): Observable<StatusCondition> {
    const params = new HttpParams()
      .set('page', '0')
      .set('size', '10')
      .set('searchValue', id.toString());

    return this.http.get<any>(`${this.reconStatusurl}/search`, { params }).pipe(
      map((response: any) => {
        if (response && response.entity && response.entity.data && response.entity.data.length > 0) {
          return response.entity.data[0];
        }
        if (response && response.result && response.result.data && response.result.data.length > 0) {
          return response.result.data[0];
        }
        return null;
      })
    );
  }

  createStatusCondition(data: StatusCondition): Observable<StatusCondition> {
    console.log('Service - Creating status condition:', JSON.stringify(data, null, 2));
    
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    return this.http.post<StatusCondition>(this.reconStatusurl, data, { headers }).pipe(
      catchError(error => {
        console.error('Error creating status condition:', error);
        console.error('Error details:', error.error);
        throw error;
      })
    );
  }

  updateStatusCondition(id: number, data: StatusCondition): Observable<StatusCondition> {
    console.log('Service - Updating status condition ID:', id);
    console.log('Service - Data:', JSON.stringify(data, null, 2));
    
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    const updateData = { ...data, id: id };
    
    return this.http.put<StatusCondition>(`${this.reconStatusurl}/update`, updateData, { headers }).pipe(
      catchError(error => {
        console.error('Error updating status condition:', error);
        console.error('Error details:', error.error);
        throw error;
      })
    );
  }

  delete(id: number): Observable<void> {
    return this.softDeleteStatusCondition(id);
  }

  softDeleteStatusCondition(id: number): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    return this.http.put(`${this.reconStatusurl}/soft-delete`, { id: id }, { headers }).pipe(
      map((response: any) => {
        if (response && response.entity) {
          return response.entity;
        }
        return response;
      })
    );
  }

  restoreStatusCondition(id: number): Observable<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    return this.http.put(`${this.reconStatusurl}/restore`, { id: id }, { headers });
  }

  permanentDeleteStatusCondition(id: number): Observable<any> {
    const params = new HttpParams().set('id', id.toString());
    
    return this.http.delete(`${this.reconStatusurl}/permanent-delete`, { params }).pipe(
      map((response: any) => {
        if (response && response.entity) {
          return response.entity;
        }
        return response;
      })
    );
  }

  searchStatusConditions(page: number = 0, size: number = 10, searchValue: string = ''): Observable<any> {
    let params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString());
    
    if (searchValue && searchValue.trim() !== '') {
      params = params.set('searchValue', searchValue.trim());
    }
    
    return this.http.get(`${this.reconStatusurl}/search`, { params }).pipe(
      map((response: any) => {
        if (response && response.entity) {
          return response.entity;
        }
        return response;
      })
    );
  }

  getStatusConditionsByModuleType(moduleTypeId: number, page: number = 0, size: number = 10): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', moduleTypeId.toString());
    
    return this.http.get(`${this.reconStatusurl}/fetch-by-module-type`, { params });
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

  // Subsidiaries/Source Locations - Keeping existing methods for backward compatibility
  getAllSubsidiaries(page: number, size: number, sortBy: string, direction: string): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(`${this.srclocation_url}/getAll`, { params });
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.srclocation_url}/access-rights`;
    return this.http.get<any>(fetchAllAccessRightsUrl);
  }

  createSubsidiary(subsidiaryData: any): Observable<any> {
    const createSubsidiaryUrl = `${this.srclocation_url}/create`;
    return this.http.post<any>(createSubsidiaryUrl, subsidiaryData);
  }

  deleteSub(anyId: number): Observable<any> {
    const deactivateSubsidiaryUrl = `${this.srclocation_url}/deactivate-any`;
    return this.http.put<any>(deactivateSubsidiaryUrl, { id: anyId });
  }

  updateSubsidiary(id: number, payload: any): Observable<any> {
    const updateUrl = `${this.srclocation_url}/update-any`;
    return this.http.put<any>(updateUrl, payload);
  }
}