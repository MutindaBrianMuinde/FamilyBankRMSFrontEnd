import { Injectable ,signal} from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from 'src/environments/environment';
import { catchError, Observable, tap, throwError } from 'rxjs';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { BehaviorSubject } from 'rxjs';
@Injectable({
  providedIn: 'root',
})
export class AccessPolicy {
    api_url = environment.apiUrl;
  // public rolePolicies = signal<any>(null);
     private rolePolicies$ = new BehaviorSubject<any>(null);
  public rolePoliciesChanges$ = this.rolePolicies$.asObservable();

  constructor(
    private http: HttpClient,
    private snackbar: SnackbarService,
    private tokenStorage: TokenStorageService
  ) {
    const existing = this.tokenStorage.getPolicies?.();
    if (existing) {
      this.rolePolicies$.next(existing);
      // this.rolePolicies.set(existing);
    }
  }
  //Get Role Summary (Policies, Permisssions, Modules)
  getRolePolicies(params: any): Observable<any>{
    return this .http.get<any>(`${this.api_url}/api/v1/policies/get-role-details`, { params });
  }


 storeRolePolicies(roleDetails: any): void {
    const policies = roleDetails?.result ?? roleDetails;
    this.tokenStorage.savePolicies(policies);
      // this.rolePolicies.set(policies);
    this.rolePolicies$.next(policies); // ← notify all subscribers, no reload needed
  }
  //Policies Analytics
  getPoliciesAnalytics(): Observable<any> {
    return this.http.get<any>(`${this.api_url}/api/v1/policies/get-polies-status-count`);
  }

  //Access Policy APIs
  searchAccessPolicies(params: any, showSuccess: boolean = false) {
    return this.http.get<any>(`${this.api_url}/api/v1/policies/search-policies`, { params }).pipe(this.handleResponse({ showSuccess }));
  }

  getAccessPolicy(params: any, showSuccess: boolean = true) {
    return this.http.get<any>(`${this.api_url}/api/v1/policies/get-policy-by-id`, { params }).pipe(this.handleResponse({ showSuccess }));
  }

  createAccessPolicy(data: any, showSuccess: boolean = true) {
    return this.http.post<any>(`${this.api_url}/api/v1/policies/create-policy`, data).pipe(this.handleResponse({ showSuccess }));
  }

  updateAccessPolicy(data: any, showSuccess: boolean = true) {
    return this.http.put<any>(`${this.api_url}/api/v1/policies/update-policies`, data).pipe(this.handleResponse({ showSuccess }));
  }

  deleteAccessPolicy(params: any, showSuccess: boolean = true) {
    return this.http.delete<any>(`${this.api_url}/api/v1/policies/delete-by-policyId`, {params}).pipe(this.handleResponse({ showSuccess }));
  }

  //Permisision APIs
  searchPermissions(params: any, showSuccess: boolean = false) {
    return this.http.get<any>(`${this.api_url}/api/v1/policies/search-permissions`, { params }).pipe(this.handleResponse({ showSuccess }));
  }

  //Approve Access Policy
  approveAccessPolicy(params: any, showSuccess: boolean = true) {
    return this.http.post<any>(`${this.api_url}/api/v1/policies/approve-policy`, params).pipe(this.handleResponse({ showSuccess }));
  }

  handleResponse({ showSuccess = true }: { showSuccess?: boolean; } = {}) {
    return (source$: Observable<any>) =>
      source$.pipe(
        tap((response: any) => {
          if (showSuccess && response) {
            const successMsg = response.message ?? response?.result?.message ?? 'Success';
            this.snackbar.alertSuccess(successMsg);
            console.log("Success", successMsg)
          }
        }),
        catchError((error) => {
          const errorMsg =  error?.error?.message || error?.message || 'Something went wrong';
          console.warn("Error:", error);
          this.snackbar.alertError(errorMsg);
          return throwError(() => error);
        })
      );
  }
}
