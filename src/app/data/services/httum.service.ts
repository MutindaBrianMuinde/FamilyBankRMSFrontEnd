import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class HttumService {

  constructor(private http: HttpClient) { }

  processBulkAiritmeHTTUMRecords(config){
    const processBulkAiritmeHTTUMRecordsUrl = `${environment.baseUrl}/equitel-airtime-httum/post`;

    return this.http.post<any>(processBulkAiritmeHTTUMRecordsUrl, config);
  }

  processBulkATMHTTUMRecords(config){
    const processBulkATMHTTUMRecordsUrl = `${environment.baseUrl}/atm-httum/post`;

    return this.http.post<any>(processBulkATMHTTUMRecordsUrl, config);
  }
}
