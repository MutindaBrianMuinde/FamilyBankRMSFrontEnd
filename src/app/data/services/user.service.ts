import { HttpClient } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { Observable } from "rxjs";
import { environment } from "src/environments/environment";
import { User } from "../../core/models/user";
import { AccessPolicy } from "src/app/admin/access-policy/data/access-policy-service/access-policy";

@Injectable({
  providedIn: "root",
})
export class UserService {
  user_url = `${environment.apiUrl}/api/v1/users/`;

  constructor(
    private http: HttpClient,
    private accessPolicyService: AccessPolicy,
  ) {}

  getUserById(userId: number, showSuccess?: boolean): Observable<any> {
    const getUserDetailsUrl = `${environment.apiUrl}/api/v1/users/get-user-by-id`;
    return this.http
      .get<any>(getUserDetailsUrl, {
        params: { id: userId },
      })
      .pipe(this.accessPolicyService.handleResponse({ showSuccess }));
  }

  fetchAllActiveAccounts(): Observable<any> {
    const fetchAllActiveAccountsUrl = `${this.user_url}active-accounts`;

    return this.http.get<any>(fetchAllActiveAccountsUrl);
  }

  fetchAllUserAccounts(params?: any): Observable<any> {
    const fetchAllUserAccountsUrl = `${this.user_url}all-accounts`;

    if (params) {
      return this.http.get<any>(fetchAllUserAccountsUrl, { params });
    } else {
      return this.http.get<any>(fetchAllUserAccountsUrl);
    }
  }

  fetchAllPendingUserAccounts(params: any): Observable<any> {
    const fetchAllPendingUserAccountsUrl = `${this.user_url}pending-accounts`;
    return this.http
      .get<any>(fetchAllPendingUserAccountsUrl, { params })
      .pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  createUserAccounts(user: User): Observable<any> {
    const createUserAccountsUrl = `${this.user_url}create-user`;

    return this.http
      .post<any>(createUserAccountsUrl, user)
      .pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  deleteUserAccount(userId): Observable<any> {
    const deleteUserAccountUrl = `${this.user_url}delete-user/${userId}`;

    return this.http.put<any>(deleteUserAccountUrl, {});
  }

  fetchAllDeletedUserAccounts(): Observable<any> {
    const fetchAllDeletedUserAccountsUrl = `${this.user_url}deleted-accounts`;

    return this.http.get<any>(fetchAllDeletedUserAccountsUrl);
  }

  lockUserAccount(userId): Observable<any> {
    const lockUserAccountUrl = `${this.user_url}lock-user/${userId}`;

    return this.http.put<any>(lockUserAccountUrl, {});
  }

  fetchAllLockedUserAccounts(): Observable<any> {
    const fetchAllLockedUserAccountsUrl = `${this.user_url}locked-accounts`;

    return this.http.get<any>(fetchAllLockedUserAccountsUrl, {});
  }

  restoreDeletedUserAccount(email: string): Observable<any> {
    const restoreDeletedUserAccountUrl = `${this.user_url}restore-user/${email}`;

    return this.http.put<any>(restoreDeletedUserAccountUrl, {});
  }

  unlockUserAccount(email: string): Observable<any> {
    const unlockUserAccountUrl = `${this.user_url}unlock-user-account/${email}`;

    return this.http.put<any>(unlockUserAccountUrl, {});
  }

  updateUserPassword(passwordDetails): Observable<any> {
    const updateUserPasswordUrl = `${this.user_url}update-user-password`;

    return this.http.put<any>(updateUserPasswordUrl, passwordDetails);
  }

  updateUserRole(email: string, roleId: string): Observable<any> {
    const requestBody = {
      email,
      roleId,
    };

    const url = `${this.user_url}update-user-role`;
    return this.http.put(url, requestBody);
  }

  resetUserPassword(email: string): Observable<any> {
    const requestBody = { email: email };

    const url = `${this.user_url}reset-password`;
    return this.http.post(url, requestBody);
  }

  updateUser(userId, user): Observable<any> {
    const updateUserUrl = `${this.user_url}update-user/${userId}`;

    return this.http
      .put<any>(updateUserUrl, user)
      .pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  getUserAnalytics() {
    return this.http.get<any>(`${this.user_url}analytics`);
  }

  kickOut(email) {
    const url = `${this.user_url}admin-kick-out`;
    return this.http.post(url, email);
  }

  acceptTerms(): Observable<any> {
    return this.http.post(`${this.user_url}accept-terms`, null);
  }

  //Maker Checker Approval

  makerCheckerApproval(
    params: any,
    showSuccess: boolean = true,
  ): Observable<any> {
    const approveUrl = `${environment.apiUrl}/api/v1/approval/approve`;
    return this.http
      .post<any>(approveUrl, params)
      .pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  searchDrafts(params: any): Observable<any> {
    const searchDraftsUrl = `${environment.apiUrl}/api/v1/approval/search-drafts`;
    return this.http
      .get<any>(searchDraftsUrl, { params })
      .pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }

  getDraftDetailsById(params: any): Observable<any> {
    const getDraftDetailsByIdUrl = `${environment.apiUrl}/api/v1/approval/get-draft-by-id`;
    return this.http
      .get<any>(getDraftDetailsByIdUrl, { params })
      .pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
  }
}
