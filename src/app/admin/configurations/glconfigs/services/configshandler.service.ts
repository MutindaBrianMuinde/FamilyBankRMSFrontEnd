import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError  } from 'rxjs/operators';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ConfigshandlerService { 
  
  subsidiary_url = environment.apiUrl + "/api/v1/subsidiary-config/";

  constructor(private http: HttpClient) { }


  // getanyDetails(anyId: string): Observable<any>{
  //   const getanyDetailsUrl = `${this.subsidiary_url}${anyId}`;

  //   return this.http.get<any>(getanyDetailsUrl)
  // }


  getanyDetails(anyId: string): Observable<any> {
  const getanyDetailsUrl = `${this.subsidiary_url}${anyId}`;
  return this.http.get<any>(getanyDetailsUrl).pipe(
    catchError(error => {
      console.error('Error fetching any details', error);
      return of(null); // or handle error accordingly
    })
  );
}

  fetchAllAccessRights(): Observable<any>{
    const fetchAllAccessRightsUrl = `${this.subsidiary_url}access-rights`;

    return this.http.get<any>(fetchAllAccessRightsUrl)
  }

  activateany(anyId): Observable<any>{
    const activateSubsidiaryUrl = `${this.subsidiary_url}activate-any/${anyId}`;

    return this.http.put<any>(activateSubsidiaryUrl, {})
  }

  getAllActiveanys(): Observable<any>{
    const getAllActiveanysUrl = `${this.subsidiary_url}active-anys`;

    return this.http.get<any>(getAllActiveanysUrl, {})
  }

  getAllanys(): Observable<any>{
    const getAllanysUrl = `${this.subsidiary_url}all-anys`;

    return this.http.get<any>(getAllanysUrl)
  }

  createSubsidiary(any : any): Observable<any>{
    const createSubsidiaryUrl = `${this.subsidiary_url}create-any`;

    return this.http.post<any>(createSubsidiaryUrl, any)
  }

  deleteSub(anyId): Observable<any>{
    const deactivateSubsidiaryUrl = `${this.subsidiary_url}deactivate-any`;

    return this.http.put<any>(deactivateSubsidiaryUrl, {id: anyId})
  }

  getAllinactiveanys(anyId): Observable<any>{
    const getAllinactiveanysUrl = `${this.subsidiary_url}inactive-anys`;

    return this.http.put<any>(getAllinactiveanysUrl, {})
  }

  updateSubsidiary(id, payload): Observable<any>{
    const getAllinactiveanysUrl = `${this.subsidiary_url}update-any`;

    return this.http.put<any>(getAllinactiveanysUrl, id)
  }

}
