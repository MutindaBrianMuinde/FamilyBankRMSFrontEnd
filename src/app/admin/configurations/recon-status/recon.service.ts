import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ReconService {

   srclocation_url = environment.apiUrl + "/api/v1/source-locations";
   reconStatusurl = environment.apiUrl + "/api/v1/source-locations";

  constructor(private http: HttpClient) { }

  getAllSubsidiaries(page: number, size: number, sortBy: string, direction: string): Observable<any> {
    const params = {
      page: page.toString(),
      size: size.toString(),
      sortBy: sortBy,
      direction: direction
    };

    return this.http.get<any>(`${this.srclocation_url}getAll`, { params });
  }

  getanyDetails(anyId: string): Observable<any> {
    const getanyDetailsUrl = `${this.srclocation_url}${anyId}`;
    return this.http.get<any>(getanyDetailsUrl).pipe(
      catchError(error => {
        console.error('Error fetching any details', error);
        return of(null); // or handle error accordingly
      })
    );
  }

  fetchAllAccessRights(): Observable<any> {
    const fetchAllAccessRightsUrl = `${this.srclocation_url}access-rights`;

    return this.http.get<any>(fetchAllAccessRightsUrl)
  }

  activateany(anyId): Observable<any> {
    const activateSubsidiaryUrl = `${this.srclocation_url}activate-any/${anyId}`;

    return this.http.put<any>(activateSubsidiaryUrl, {})
  }

  getAllActiveanys(): Observable<any> {
    const getAllActiveanysUrl = `${this.srclocation_url}active-anys`;

    return this.http.get<any>(getAllActiveanysUrl, {})
  }

  getAllanys(): Observable<any> {
    const getAllanysUrl = `${this.srclocation_url}all-anys`;

    return this.http.get<any>(getAllanysUrl)
  }

  createSubsidiary(subsidiaryData: any): Observable<any> {
    const createSubsidiaryUrl = `${this.srclocation_url}create`;
    return this.http.post<any>(createSubsidiaryUrl, subsidiaryData);
  }


  deleteSub(anyId): Observable<any> {
    const deactivateSubsidiaryUrl = `${this.srclocation_url}deactivate-any`;

    return this.http.put<any>(deactivateSubsidiaryUrl, { id: anyId })
  }

  getAllinactiveanys(anyId): Observable<any> {
    const getAllinactiveanysUrl = `${this.srclocation_url}inactive-anys`;

    return this.http.put<any>(getAllinactiveanysUrl, {})
  }

  updateSubsidiary(id, payload): Observable<any> {
    const getAllinactiveanysUrl = `${this.srclocation_url}update-any`;

    return this.http.put<any>(getAllinactiveanysUrl, id)
  }



  /********************************************=========CONFIGURE RECON SERVICE =============********************* */

// Status Conditions Methods
getAllStatusConditions(): Observable<any> {
  return this.http.get(`${this.reconStatusurl}/recon-status-config`);
}

getStatusConditionById(id: number): Observable<any> {
  return this.http.get(`${this.reconStatusurl}/recon-status-config/${id}`);
}

createStatusCondition(data: any): Observable<any> {
    console.log('Service - Sending data:', JSON.stringify(data));

  return this.http.post(`${this.reconStatusurl}/recon-status-config`, data);
}

updateStatusCondition(id: number, data: any): Observable<any> {
  return this.http.put(`${this.reconStatusurl}/recon-status-config/${id}`, data);
}

deleteStatusCondition(id: number): Observable<any> {
  return this.http.delete(`${this.reconStatusurl}/recon-status-config/${id}`);
}

// Module Types Methods
getAllModuleTypes(): Observable<any> {
  return this.http.get(`${this.reconStatusurl}/module-types`);
}

getModuleTypeById(id: number): Observable<any> {
  return this.http.get(`${this.reconStatusurl}/module-types/${id}`);
}
  /*******************************************============END OF RECON CONFIGURATIONS SERVICE=======================**************************** */

}
