import { Injectable } from '@angular/core';
import {HttpClient} from "@angular/common/http";
import {Observable} from "rxjs";
import {environment} from "../../../environments/environment";

@Injectable({
  providedIn: 'root'
})
export class KenyaAirtimeHttumService {

  constructor(private http: HttpClient) { }

  postToFinacle(transactions): Observable<any>{
    const postToFInacleUrl = `${environment.baseUrl}/api/v1/kenya-airtime-httum/post`;

    return this.http.post<any>(postToFInacleUrl, transactions);
  }


  getHTTUMRecordsPerStatus(params): Observable<any>{
    const getHTTUMRecordsPerStatusUrl = `${environment.baseUrl}/api/v1/airtime-recon/httum/all/paginated`;

    return this.http.get<any>(getHTTUMRecordsPerStatusUrl, { params });
  }
}
