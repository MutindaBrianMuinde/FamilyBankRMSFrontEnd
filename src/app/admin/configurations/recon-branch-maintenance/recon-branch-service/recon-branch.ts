import { Injectable } from '@angular/core';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { catchError, throwError, tap, Observable } from 'rxjs';
import { environment } from 'src/environments/environment';
import { HttpClient } from '@angular/common/http';
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';

@Injectable({
  providedIn: 'root',
})
export class ReconBranch {
  api_url = environment.apiUrl;
  constructor(private http: HttpClient, private snackbar: NotificationToastService, private accessPolicyService: AccessPolicy) { }

  /**
   * Search for recon branches
   * @param params Search parameters
   * @returns Observable with the search results
   */
  searchReconBranches(params: any): Observable<any> {
    return this.http.get<any>(`${this.api_url}/api/v1/recon-branches/all`, { params }).pipe(this.accessPolicyService.handleResponse({ showSuccess: false }));
  }

  /**
   * Get a recon branch by its ID
   * @param id ID of the recon branch to retrieve
   * @returns HTTP Response
   */
  getReconBranchById(id: number): Observable<any> {
    return this.http.get<any>(`${this.api_url}/api/v1/recon-branches/${id}`).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  /**
   * Create a new recon branch
   * @param data Data for creating a new recon branch
   * @returns HTTP Response
   */
  createReconBranch(data: any): Observable<any> {
    return this.http.post<any>(`${this.api_url}/api/v1/recon-branches/create`, data).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  /**
   * Bulk Import Recon Branches 
   * @param Excel File containing Recon Branches to import
   * @returns 
   */
  importReconBranch(data: any): Observable<any> {
    return this.http.post<any>(`${this.api_url}/api/v1/recon-branches/import`, data).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  /**
   * Update an existing recon branch
   * @param data Updated Recon Branch Data
   * @returns Response after Update
   */
  updateReconBranch(data: any): Observable<any> {
    return this.http.put<any>(`${this.api_url}/api/v1/recon-branches/${data?.id}`, data).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  /**
   * Delete a recon branch by its ID
   * @param id ID of the Branch to delete
   * @returns HTTP Response
   */
  deleteReconBranch(id: number): Observable<any> {
    return this.http.delete<any>(`${this.api_url}/api/v1/recon-branches/${id}`).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  /**
   * Download the Bulk Upload Template for Recon Branches
   * @returns File BLOB
   */
  downloadReconBranchesBulkUploadTemplate(): Observable<any> {
    return this.http.get(`${this.api_url}/api/v1/recon-branches/template`, { responseType: 'blob' }).pipe(this.accessPolicyService.handleResponse({ showSuccess: false }));
  }

}
