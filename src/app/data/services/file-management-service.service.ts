import { Injectable } from '@angular/core';
import {environment} from "../../../environments/environment";
import { HttpClient } from "@angular/common/http";
import {Observable} from "rxjs";

@Injectable({
  providedIn: 'root'
})
export class FileManagementServiceService {

  constructor(private http: HttpClient) { }

  downloadReconFile(fileDetails){
    const downloadReconFileUrls = `${environment.baseUrl}/api/v1/file-management/download-file`;

    return this.http.post<any>(downloadReconFileUrls, fileDetails);
  }

  batchFileDownload(fileDetails){
    const downloadReconFileUrls = `${environment.baseUrl}/api/v1/file-management/batch-file-download`;

    return this.http.post<any>(downloadReconFileUrls, fileDetails);
  }

  findAllByFileDate(params): Observable<any>{
    const findAllByFileDateUrl = `${environment.baseUrl}/api/v1/file-management/all-by-date`;

    return this.http.get<any>(findAllByFileDateUrl, { params });
  }

  findAllByFileDateAndReconType(params): Observable<any>{
    const findAllByFileDateAndReconTypeUrl = `${environment.baseUrl}/api/v1/file-management/all-by-date-and-recon-type`;

    return this.http.get<any>(findAllByFileDateAndReconTypeUrl, { params });
  }

}
