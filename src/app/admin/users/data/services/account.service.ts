import { HttpClient, HttpHeaders, HttpParams } from "@angular/common/http";
import { Injectable } from "@angular/core";
import { map, Observable } from "rxjs";
import { environment } from "src/environments/environment.prod";

import { Account } from "../types/account";
import { Log } from "../types/log";
import { Role } from "../types/role";

@Injectable({
  providedIn: "root",
})
export class AccountService {

  user_url = environment.apiUrl+"/admin/api/v1/users/";
  constructor(private http: HttpClient) {}

  public addUser(account: any): Observable<any> {
    const registerUrl = `${this.user_url}create-user`;

    return this.http.post<any>(registerUrl, account);
  }

  public getActiveSession(): Observable<any> {
    const getActiveSessionUrl = `${this.user_url}active/sessions`;

    return this.http.get<any>(getActiveSessionUrl);
  }

  public deleteUser(email: string): Observable<any> {
    const deleteUrl = `${this.user_url}delete-user/${email}`;

    return this.http.delete<any>(deleteUrl);
  }

  public getUserByEmail(email: string): Observable<any> {
    const ugetUserByUsernameUrl = `${this.user_url}${email}`;

    return this.http.get<any>(ugetUserByUsernameUrl);
  }

  public forgotPassword(emailAddress): Observable<any> {
    const forgotPasswordUrl = `${this.user_url}forgot-password`;

    return this.http.post<any>(forgotPasswordUrl, emailAddress);
  }

  public lockUser(id): Observable<any> {
    const lockUserUrl = `${this.user_url}lock-user/${id}`;

    return this.http.put<any>(lockUserUrl, {});
  }

  public createOTPCollateral(params): Observable<any> {
    const createOTPCollateralUrl = `${this.user_url}otp/createOTP-collateral`;

    return this.http.post<any>(createOTPCollateralUrl, {}, { params});
  }


  public verifyOTP(params): Observable<any> {
    const verifyOTPUrl = `${this.user_url}otp/verify`;

    return this.http.get<any>(verifyOTPUrl, { params});
  }

  public validateOTPCollateral(params): Observable<any> {
    const validateOTPCollateralUrl = `${this.user_url}otp/verifyOTP-collateral`;

    return this.http.get<any>(validateOTPCollateralUrl, { params });
  }

  public resetPassword(passwordDetails): Observable<any> {
    const resetPasswordUrl = `${this.user_url}reset-password`;

    return this.http.post<any>(resetPasswordUrl, passwordDetails);
  }

  public lockUserAccount(id): Observable<any> {
    const lockUserUrl = `${this.user_url}restore/${id}`;

    return this.http.put<any>(lockUserUrl, {});
  }

  public getRoles(): Observable<any> {
    const getRolesUrl = `${this.user_url}roles`;

    return this.http.get<any>(getRolesUrl);
  }

  public unlockUserAccount(id): Observable<any> {
    const unlockUserAccountUrl = `${this.user_url}unlock/${id}`;

    return this.http.put<any>(unlockUserAccountUrl, {});
  }


  public signin(user): Observable<any> {
    const signinUrl = `${this.user_url}signin`;

    return this.http.post<any>(signinUrl, user);
  }

  public registerUser(user): Observable<any> {
    const registerUserUrl = `${this.user_url}signup`;

    return this.http.post<any>(registerUserUrl, user);
  }


  public fetchAllUsers(): Observable<any> {
    const fetchAllUsersUrl = `${this.user_url}all-accounts`;

    return this.http.get<any>(fetchAllUsersUrl);
  }

  public updateUser(user): Observable<any> {
    const updateUserUrl = `${this.user_url}users/update`;

    return this.http.put<any>(updateUserUrl, user);
  }
}
