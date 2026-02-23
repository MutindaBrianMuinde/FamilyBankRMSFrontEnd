import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
@Injectable({
  providedIn: 'root',
})
export class AccessPolicy {
    api_url = environment.apiUrl + "/api/v1/source-locations";
  constructor(private http: HttpClient) { }

  //Access Policy APIs

  searchAccessPolicies(params: any) {
    return this.http.get<any>(`${this.api_url}getAll`, { params });
  }

  createAccessPolicy(data: any) {

  }

  updateAccessPolicy(id: number, data: any) {

  }

  deleteAccessPolicy(id: number) {
    
  }

  //Permisision APIs
  searchPermissions(params: any) {
    return this.http.get<any>(`${this.api_url}getAll`, { params });
  }

  
}
