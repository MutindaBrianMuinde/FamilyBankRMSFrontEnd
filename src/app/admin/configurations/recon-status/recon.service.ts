import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ReconService {

  srclocation_url = environment.apiUrl + "/api/v1/source-locations";
  reconStatusurl = environment.apiUrl + "/api/v1/recon-status-config";

  constructor(private http: HttpClient) { }

  getAllSubsidiaries(page: number, size: number, sortBy: string, direction: string): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('sortBy', sortBy)
      .set('direction', direction);

    return this.http.get<any>(`${this.srclocation_url}/getAll`, { params });
  }

  getanyDetails(anyId: string): Observable<any> {
    const getanyDetailsUrl = `${this.srclocation_url}/${anyId}`;
    return this.http.get<any>(getanyDetailsUrl).pipe(
      catchError(error => {
        console.error('Error fetching any details', error);
        return of(null);
      })
    );
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.srclocation_url}/access-rights`;
    return this.http.get<any>(fetchAllAccessRightsUrl);
  }

  activateany(anyId): Observable<any> {
    const activateSubsidiaryUrl = `${this.srclocation_url}/activate-any/${anyId}`;
    return this.http.put<any>(activateSubsidiaryUrl, {});
  }

  getAllActiveanys(): Observable<any> {
    const getAllActiveanysUrl = `${this.srclocation_url}/active-anys`;
    return this.http.get<any>(getAllActiveanysUrl, {});
  }

  getAllanys(): Observable<any> {
    const getAllanysUrl = `${this.srclocation_url}/all-anys`;
    return this.http.get<any>(getAllanysUrl);
  }

  createSubsidiary(subsidiaryData: any): Observable<any> {
    const createSubsidiaryUrl = `${this.srclocation_url}/create`;
    return this.http.post<any>(createSubsidiaryUrl, subsidiaryData);
  }

  deleteSub(anyId): Observable<any> {
    const deactivateSubsidiaryUrl = `${this.srclocation_url}/deactivate-any`;
    return this.http.put<any>(deactivateSubsidiaryUrl, { id: anyId });
  }

  getAllinactiveanys(anyId): Observable<any> {
    const getAllinactiveanysUrl = `${this.srclocation_url}/inactive-anys`;
    return this.http.put<any>(getAllinactiveanysUrl, {});
  }

  updateSubsidiary(id, payload): Observable<any> {
    const getAllinactiveanysUrl = `${this.srclocation_url}/update-any`;
    return this.http.put<any>(getAllinactiveanysUrl, id);
  }

  /********************************************=========CONFIGURE RECON SERVICE =============********************* */

  // // Status Conditions Methods

  // /**
  //  * Get all status conditions with pagination
  //  * @param page Page number (0-based)
  //  * @param size Page size
  //  */
  // getAllStatusConditions(page: number = 0, size: number = 10): Observable<any> {
  //   const params = new HttpParams()
  //     .set('page', page.toString())
  //     .set('size', size.toString());

  //   return this.http.get(`${this.reconStatusurl}/all`, { params });
  // }


  
 // Status Conditions Methods

  /**
   * Get all status conditions with pagination
   * @param page Page number (0-based)
   * @param size Page size
   */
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



  searchStatusCondition(id: number): Observable<any> {
    const params = new HttpParams()
      .set('page', '0')
      .set('size', '10')
      .set('searchValue', id.toString());

    return this.http.get(`${this.reconStatusurl}/search`, { params }).pipe(
      map((response: any) => {
        // Extract data from the response structure
        if (response && response.entity && response.entity.data && response.entity.data.length > 0) {
          return response.entity.data[0];
        }
        return null;
      })
    );
  }




  createStatusCondition(data: any): Observable<any> {
    console.log('Service - Creating status condition:', JSON.stringify(data, null, 2));
    console.log('Service - URL:', this.reconStatusurl);
    
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    return this.http.post(this.reconStatusurl, data, { headers }).pipe(
      catchError(error => {
        console.error('Error creating status condition:', error);
        console.error('Error details:', error.error);
        throw error;
      })
    );
  }

  updateStatusCondition(id: number, data: any): Observable<any> {
    console.log('Service - Updating status condition ID:', id);
    console.log('Service - Data:', JSON.stringify(data, null, 2));
    
    const headers = new HttpHeaders({
      'Content-Type': 'application/json'
    });
    
    // Include id in the data payload if not already present
    const updateData = { ...data, id: id };
    
    return this.http.put(`${this.reconStatusurl}/update`, updateData, { headers }).pipe(
      catchError(error => {
        console.error('Error updating status condition:', error);
        console.error('Error details:', error.error);
        throw error;
      })
    );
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
    const params = new HttpParams()
      .set('id', id.toString());
    
    return this.http.delete(`${this.reconStatusurl}/permanent-delete`, { params });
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

  /**
   * Get status conditions by module type with pagination
   * @param moduleTypeId Module type ID
   * @param page Page number (0-based)
   * @param size Page size
   */
  getStatusConditionsByModuleType(moduleTypeId: number, page: number = 0, size: number = 10): Observable<any> {
    const params = new HttpParams()
      .set('page', page.toString())
      .set('size', size.toString())
      .set('moduleTypeId', moduleTypeId.toString());
    
    return this.http.get(`${this.reconStatusurl}/fetch-by-module-type`, { params });
  }

  // Module Types Methods - These should be in a separate service but keeping here for compatibility
  getAllModuleTypes(): Observable<any> {
    // Assuming module types have their own endpoint
    // If not, you might need to adjust this
    return this.http.get(`${environment.apiUrl}/api/v1/module-types/all`);
  }

  getModuleTypeById(id: number): Observable<any> {
    return this.http.get(`${environment.apiUrl}/api/v1/module-types/${id}`);
  }

  /*******************************************============END OF RECON CONFIGURATIONS SERVICE=======================**************************** */
}