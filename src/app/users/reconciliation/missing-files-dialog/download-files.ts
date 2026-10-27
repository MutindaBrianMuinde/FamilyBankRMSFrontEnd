import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
  providedIn: 'root'
})
export class DownloadFiles {
  private baseUrl = environment.apiUrl;

  constructor(private http: HttpClient) {}

  /**
   * Download SFTP folder by source location ID and date
   */
  downloadSftpFolder(sourceLocationId: number, dateStr: string, jobId: string): Observable<any> {
  const params = new HttpParams()
    .set('sourceLocationId', sourceLocationId.toString())
    .set('dateStr', dateStr)
    .set('jobId', jobId);
  return this.http.post(`${this.baseUrl}/api/v1/sftp-files/download-folder`, null, { params });
  }

  /**
   * Download SFTP file by source location ID and date
   */
  downloadSftpFile(sourceLocationId: number, dateStr: string, jobId?: string, onConflict?: ConflictPolicy): Observable<SftpDownloadResponse> {
  let params = new HttpParams()
    .set('sourceLocationId', sourceLocationId.toString())
    .set('dateStr', dateStr);
  if (jobId) params = params.set('jobId', jobId);
  if (onConflict) params = params.set('onConflict', onConflict);
  return this.http.get<SftpDownloadResponse>(`${this.baseUrl}/api/v1/sftp-files/download-file`, { params });
  }

  /**
   * Download Database folder by source location ID and date
   */
  // downloadDatabaseFolder(sourceLocationId: number, date: string, isFullLoad?: boolean): Observable<any> {
  //   const params = new HttpParams()
  //     .set('sourceLocationId', sourceLocationId.toString())
  //     .set('date', date)
  //     .set('isFullLoad', String(isFullLoad || false));
  //   return this.http.post(`${this.baseUrl}/api/v1/database/download-folder`, null, { params });
  // }

  /**
   * Download Database file by source location ID and date
   */
  // downloadDatabaseFile(sourceLocationId: number, date: string): Observable<any> {
  //   const params = new HttpParams()
  //     .set('sourceLocationId', sourceLocationId.toString())
  //     .set('date', date);
  //   return this.http.post(`${this.baseUrl}/api/v1/database/download-file`, null, { params });
  // }

  /**
   * Download Email folder
   */
  downloadEmailFolder(email: string, dateFrom: string, dateTo: string): Observable<any> {
    const params = new HttpParams()
      .set('email', email)
      .set('dateFrom', dateFrom)
      .set('dateTo', dateTo);
    return this.http.post(`${this.baseUrl}/api/v1/mail/download`, null, { params });
  }
}

export type ConflictPolicy = 'SKIP' | 'REPLACE' | 'MERGE' | 'BACKUP_REPLACE';

export interface SftpDownloadResult {
  jobId?: string;
  outcome?: string;
  [key: string]: unknown;
}

export interface SftpDownloadResponse {
  success?: boolean;
  code?: number;
  jobId?: string;
  outcome?: string;
  message?: string;
  result?: SftpDownloadResult;
}
