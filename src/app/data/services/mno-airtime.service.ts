import {HttpClient, HttpHeaders} from '@angular/common/http';
import { Injectable } from '@angular/core';
import {map, Observable} from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class MnoAirtimeService {

  constructor(private http: HttpClient) { }

  uploadAirtimeReconFiles(files): Observable<any>{
    const uploadAirtimeReconFilesUrl = `${environment.baseUrl}/api/v1/airtime-recon/upload-files`;

    return this.http.post<any>(uploadAirtimeReconFilesUrl, files);
  }

  initiateAirtimeReconciliation(date: string): Observable<any> {
    const formDataUrl = `${environment.baseUrl}/api/v1/airtime-recon/init?date=${date}`;

    return this.http.post<any>(formDataUrl, {});
  }

  getAllProcessedAirtimerPerTelco(params): Observable<any>{
    const getAllProcessedAirtimerPerTelcoUrl = `${environment.baseUrl}/api/v1/airtime-recon/find/telco/all`;

    return this.http.get<any>(getAllProcessedAirtimerPerTelcoUrl, { params });
  }

  getAllAirtimeRecon(params): Observable<any>{
    const getAllAirtimeReconUrl = `${environment.baseUrl}/api/v1/airtime-recon/all`;

    return this.http.get<any>(getAllAirtimeReconUrl, { params });
  }

  getAirtimeReconAnalytics(): Observable<any>{
    const getAllAirtimeReconUrl = `${environment.baseUrl}/api/v1/airtime-recon/all/analytics`;

    return this.http.get<any>(getAllAirtimeReconUrl);
  }

  loadAutoRevsPerDate(params): Observable<any>{
    const loadAutoRevsPerDateUrl = `${environment.baseUrl}/api/v1/airtime-recon/all/Pending`;

    return this.http.get<any>(loadAutoRevsPerDateUrl, { params });
  }

  getAllRecordsPerTelcoPerStatus(params): Observable<any>{
    const getAllRecordsPerTelcoPerStatusUrl = `${environment.baseUrl}/api/v1/airtime-recon/all/per/telco/status`;

    return this.http.get<any>(getAllRecordsPerTelcoPerStatusUrl, { params });
  }

  getAllRecordsPerStatus(params): Observable<any>{
    const getAllRecordsPerTelcoPerStatusUrl = `${environment.baseUrl}/api/v1/airtime-recon/all/per/status`;

    return this.http.get<any>(getAllRecordsPerTelcoPerStatusUrl, { params });
  }

  search(
    page: number,
    limit: number,
    status: string,
    value: string,
    source: string,
    date: string,
    telco: string
  ) {
    const searchUrl = `${environment.baseUrl}/api/v1/airtime-recon/all/per/status`;

    return this.http.get<any>(searchUrl, {
      params: {
        page: page,
        size: limit,
        status: status,
        search: value,
        source: source,
        date: date,
        telco: telco
      },
    });
  }

  generateAirtimeRecordsExcelPerStatus(params): Observable<any>{
    const generateAirtimeRecordsExcelPerStatusUrl = `${environment.baseUrl}/api/v1/airtime-recon/excel/status/telco`;

    return this.http.get<any>(generateAirtimeRecordsExcelPerStatusUrl, { params });
  }

  generateAirtimeRecordsExcelPerTelco(params): Observable<any>{
    const generateAirtimeRecordsExcelPerStatusUrl = `${environment.baseUrl}/api/v1/airtime-recon/excel/telco`;

    return this.http.get<any>(generateAirtimeRecordsExcelPerStatusUrl, { params });
  }

  VerifyExceptions(exceptions): Observable<any>{
    const VerifyExceptionsUrl = `${environment.baseUrl}/api/v1/airtime-recon/verify-exception-records`;

    return this.http.post<any>(VerifyExceptionsUrl, exceptions);
  }

  generateExcelReportsPerStatus(params): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };
    let API_URL = `${environment.baseUrl}/api/v1/airtime-recon/excel/status`;
    return this.http.get(API_URL, requestOptions).pipe(
        map((response) => {
          return {
            data: new Blob([response], {type: "octet/stream"}),
          };
        })
    );
  }

  getGlBalances(params): Observable<any>{
    const getGlBalancesUrl = `${environment.baseUrl}/api/v1/airtime-recon/recon-balances`;

    return this.http.get<any>(getGlBalancesUrl, { params });
  }

  generateExcelReport(params): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };
    let API_URL = `${environment.baseUrl}/api/v1/airtime-recon/excel/all`;
    return this.http.get(API_URL, requestOptions).pipe(
        map((response) => {
          return {
            data: new Blob([response], {type: "octet/stream"}),
          };
        })
    );
  }
}
