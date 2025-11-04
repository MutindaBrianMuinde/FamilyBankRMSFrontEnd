import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class MpesaPayBillService {

  constructor(private http: HttpClient) { }

  uploadAirtimeReconFiles(files): Observable<any>{
    const uploadAirtimeReconFilesUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/upload-files`;

    return this.http.post<any>(uploadAirtimeReconFilesUrl, files);
  }

  initiateAirtimeReconciliation(date: string): Observable<any> {
    const formDataUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/init?date=${date}`;

    return this.http.post<any>(formDataUrl, {});
  }

  
  getAllAirtimeRecon(params): Observable<any>{
    const getAllAirtimeReconUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/all`;

    return this.http.get<any>(getAllAirtimeReconUrl, { params });
  }
 

  getAllRecordsPerStatus(params): Observable<any>{
    const getAllRecordsPerTelcoPerStatusUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/all/per/status`;

    return this.http.get<any>(getAllRecordsPerTelcoPerStatusUrl, { params });
  }

  getAllRecordsPerStatusAndSource(params): Observable<any>{
    const getAllRecordsPerTelcoPerStatusUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/all/per/status-and-source`;

    return this.http.get<any>(getAllRecordsPerTelcoPerStatusUrl, { params });
  }

    fetchFinExceptionsByDate(params): Observable<any>{
        const getAllRecordsPerTelcoPerStatusUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/fin-exceptions`;

        return this.http.get<any>(getAllRecordsPerTelcoPerStatusUrl, { params });
    }


  VerifyExceptions(exceptions): Observable<any>{
    const VerifyExceptionsUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/verify-exception-records`;

    return this.http.post<any>(VerifyExceptionsUrl, exceptions);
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
    let API_URL = `${environment.baseUrl}/api/v1/mpesa-pay-bill/excel/spillovers`;
    return this.http.get(API_URL, requestOptions).pipe(
        map((response) => {
          return {
            data: new Blob([response], {type: "octet/stream"}),
          };
        })
    );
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
    let API_URL = `${environment.baseUrl}/api/v1/mpesa-pay-bill/excel/pay-bill-records`;
    return this.http.get(API_URL, requestOptions).pipe(
        map((response) => {
          return {
            data: new Blob([response], {type: "octet/stream"}),
          };
        })
    );
  }

    public generateExcel(
        date: string,
        status: string,
        source: string
    ): Observable<string[]> {
        return this.http.get<string[]>(`${environment.baseUrl}/api/v1/mpesa-pay-bill/excel`, {
            params: { date, status, source },
        });
    }

    public generateFinExceptionsExcel(
      date: string
  ): Observable<string[]> {
      return this.http.get<string[]>(`${environment.baseUrl}/api/v1/mpesa-pay-bill/fin-exceptions-excel`, {
          params: { date },
      });
  }


  generateExcelReportsPerStatusAndDate(params): Observable<any> {
    let headers = new HttpHeaders();
    headers.append("Accept", "application/octet-stream");
    let requestOptions: any = {
      params: params,
      headers: headers,
      responseType: "blob",
      withCredentials: false,
    };
    let API_URL = `${environment.baseUrl}/api/v1/mpesa-pay-bill/excel/date-and-status`;
    return this.http.get(API_URL, requestOptions).pipe(
        map((response) => {
          return {
            data: new Blob([response], {type: "octet/stream"}),
          };
        })
    );
  }

  public downloadExcelByStatus(
    date: string,
    status: string,
  ): Observable<any[][]> {
    return this.http
      .get<any[]>(`${environment.baseUrl}/api/v1/mpesa-pay-bill/excel/status`, { params: { status, date } })
      .pipe(
        map((c2b) => {
          console.log("Records ",c2b)
         const final = [[
            "RECEIPT NUMBER",         
            "CREIT AMOUNT",
            "DEBIT AMOUNT",
            "FIN CREDIT",
            "FIN DEBIT",
            "TRAN DATE",
            "TRAN ID",
            "TRAN PARTICULAR",
            "VALUE DATE",
            "STATUS",
            "DESCRIPTION",
            "NARRATIVE"
          ]]
          c2b.forEach((cb) => final.push([
            cb.receiptNumber,
            cb.creditAmount,
            cb.debitAmount,
            cb.finCreditAmount,
            cb.finDebitAmount,
            cb.tranDate,
            cb.tranId,
            cb.tranParticular,
            cb.valueDate,
            cb.status,
            cb.description,
            cb.narrative,
          ]));
          console.log("done")
          return final;
        }),
      );
  }

  search(
    page: number,
    limit: number,
    status: string,
    value: string,
    date: string
  ) {
    const searchUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/all/per/status`;

    return this.http.get<any>(searchUrl, {
      params: {
        page: page,
        size: limit,
        status: status,
        search: value,
        date: date,
      },
    });
  }

    fetchReconManagement(params): Observable<any>{
        const getAllRecordsPerTelcoPerStatusUrl = `${environment.baseUrl}/api/v1/mpesa-pay-bill/recon-management`;

        return this.http.get<any>(getAllRecordsPerTelcoPerStatusUrl, { params });
    }
}
