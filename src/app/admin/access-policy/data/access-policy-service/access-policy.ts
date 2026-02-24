import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
@Injectable({
  providedIn: 'root',
})
export class AccessPolicy {
    api_url = environment.apiUrl;
  constructor(private http: HttpClient) { }

  //Access Policy APIs

  searchAccessPolicies(params: any) {
    return this.http.get<any>(`${this.api_url}/api/v1/policies/search-policies`, { params });
  }

  getAccessPolicy(params: any) {
    return this.http.get<any>(`${this.api_url}get`, { params });
  }

  createAccessPolicy(data: any) {
    return this.http.post<any>(`${this.api_url}/api/v1/policies/create-policy`, data);
  }

  updateAccessPolicy(id: number, data: any) {

  }

  deleteAccessPolicy(params: any) {
    return this.http.delete<any>(`${this.api_url}delete/`, {params});
  }

  //Permisision APIs
  searchPermissions(params: any) {
    return this.http.get<any>(`${this.api_url}/api/v1/policies/search-permissions`, { params });
  }

  
}
