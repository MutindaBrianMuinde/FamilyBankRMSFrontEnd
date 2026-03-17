import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root',
})
export class SettlementService {
  private ratesConfigUrl = `${environment.apiUrl}/api/v1/rates-config`;

  constructor(private http: HttpClient) {}

  createRateConfig(data: any): Observable<any> {
    return this.http.post(this.ratesConfigUrl, data);
  }

  updateRateConfig(id: number, data: any): Observable<any> {
    return this.http.put(`${this.ratesConfigUrl}/${id}`, data);
  }

  getRateConfigById(id: number): Observable<any> {
    return this.http.get(`${this.ratesConfigUrl}/${id}`);
  }

  deleteRateConfig(id: number): Observable<any> {
    return this.http.delete(`${this.ratesConfigUrl}/${id}`);
  }

getAllRateConfigs(
  page: number = 0,
  size: number = 10,
  sortBy: string = 'id',
  direction: string = 'asc'
): Observable<any> {
  return this.http.get<any>(
    `${this.ratesConfigUrl}?page=${page}&size=${size}&sortBy=${sortBy}&direction=${direction}`
  );
}
}