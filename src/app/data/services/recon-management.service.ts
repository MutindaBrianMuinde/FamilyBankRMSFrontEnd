import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class ReconManagementService {

  constructor(private http: HttpClient) { }

  fetchEquitelAirtimeReconManagementRecords(): Observable<any>{
    const fetchEquitelAirtimeReconManagementRecordsUrl = `${environment.baseUrl}/api/v1/recon-management/airtime-reconciliation-records`;

    return this.http.get<any>(fetchEquitelAirtimeReconManagementRecordsUrl);
  }

  fetchEquitelATMReconManagementRecords(): Observable<any>{
    const fetchEquitelATMReconManagementRecordsUrl = `${environment.baseUrl}/api/v1/recon-management/atm-reconciliation-records`;

    return this.http.get<any>(fetchEquitelATMReconManagementRecordsUrl);
  }

  fetchKenyaAirtimeReconManagementRecords(): Observable<any>{
    const fetchEquitelATMReconManagementRecordsUrl = `${environment.baseUrl}/api/v1/airtime-recon/recon-management`;

    return this.http.get<any>(fetchEquitelATMReconManagementRecordsUrl);
  }

  updateReconManagementRecord(record): Observable<any>{
    const updateReconManagementRecordUrl = `${environment.baseUrl}/api/v1/recon-management/update-airtime-recon-record`;

    return this.http.put<any>(updateReconManagementRecordUrl, record);
  }

  deleteReconManagementRecord(record): Observable<any>{
    const deleteReconManagementRecordUrl = `${environment.baseUrl}/api/v1/recon-management/delete-airtime-recon-record`;

    return this.http.put<any>(deleteReconManagementRecordUrl, record);
  }

  fecthAllReconRecordsByDate(params): Observable<any>{
    const fecthAllReconRecordsByDateUrl = `${environment.baseUrl}/api/v1/recon-management/recon-management-records-by-recon-date`;

    return this.http.get<any>(fecthAllReconRecordsByDateUrl, { params });
  }

  fetchAllReconRecordsByReconType(params): Observable<any>{
    const fetchAllReconRecordsByReconTypeUrl = `${environment.baseUrl}/api/v1/recon-management/recon-management-records-by-recon-type`;

    return this.http.get<any>(fetchAllReconRecordsByReconTypeUrl, { params });
  }
}
