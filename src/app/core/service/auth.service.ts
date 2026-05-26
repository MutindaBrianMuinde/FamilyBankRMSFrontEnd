import { Injectable } from "@angular/core";
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { BehaviorSubject, catchError, finalize, map, Observable, of, shareReplay, tap, timer, Subscription} from "rxjs";
import { User } from "../models/user";
import { environment } from "src/environments/environment";
import { Router } from "@angular/router";
import { TokenStorageService } from "./token-storage.service";
import { switchMap } from "rxjs/operators";
import { AccessPolicy } from "src/app/admin/access-policy/data/access-policy-service/access-policy";


const PASSWORD_RESET_API = `${environment.apiUrl}/api/v1/reset/`;
const USERS_API = `${environment.apiUrl}/api/v1/users/`;
const AUTH_API = `${environment.apiUrl}/api/v1/authentication/`;

const httpOptions = {
    headers: new HttpHeaders({ 'Content-Type': 'application/json' })
};

@Injectable({
    providedIn: "root",
})
export class AuthService {

    private currentUserSubject: BehaviorSubject<User>;
    public currentUser: Observable<User>;
    headers = new HttpHeaders().set('Content-Type', 'application/json');


    private tokenRefreshSubscription: Subscription | null = null;
    private readonly TOKEN_REFRESH_INTERVAL = 4 * 60 * 1000;

    constructor(
         private http: HttpClient,
         private router: Router,
         private _tokenStorage: TokenStorageService,
         private accessPolicyService: AccessPolicy,
        ) {
        this.currentUserSubject = new BehaviorSubject<User>(JSON.parse(sessionStorage.getItem('currentUser') || '{}'));
        this.currentUser = this.currentUserSubject.asObservable();
    }

    login(user: any): Observable<any> { 
        return this.http.post<any>(AUTH_API + "login", user).pipe(this.accessPolicyService.handleResponse({showSuccess: true}));
    }

    private refreshTokenObservable: Observable<{ accessToken: string, refreshToken: string }> | null = null;
    
    refresh(req): Observable<{ accessToken: string, refreshToken: string }> {
        if (!this.refreshTokenObservable) {
            this.refreshTokenObservable = this.http.post<any>(AUTH_API + "refresh", req).pipe(
                shareReplay(1),
                finalize(() => (this.refreshTokenObservable = null))
            );
        }
        return this.refreshTokenObservable;
    }

    refreshToken(): Observable<any> {
        const refreshToken = this._tokenStorage.getRefreshToken();
        if (!refreshToken) {
            return of(null);
        }
        return this.http.post<any>(AUTH_API + "refresh", { refreshToken, accessToken: this._tokenStorage.getTokenDetails() });
    }

    // startTokenRefresh(): void {
    //     this.stopTokenRefresh();
    //     this.tokenRefreshSubscription = timer(this.TOKEN_REFRESH_INTERVAL, this.TOKEN_REFRESH_INTERVAL)
    //         .pipe(
    //             switchMap(() => {
    //                 const refreshToken = this._tokenStorage.getRefreshToken();
    //                 if (!refreshToken) {
    //                     console.warn('No refresh token available, stopping auto-refresh');
    //                     this.stopTokenRefresh();
    //                     return of(null);
    //                 }
                    
    //                 console.log('Auto-refreshing token...');
    //                 return this.refresh({ refreshToken }).pipe(
    //                     catchError((err) => {
    //                         console.error('Token auto-refresh failed:', err);
    //                         this.logout();
    //                         return of(null);
    //                     })
    //                 );f
    //             })
    //         )
    //         .subscribe({
    //             next: (response) => {
    //                 if (response?.accessToken) {
    //                     console.log('Token refreshed successfully');
    //                     this._tokenStorage.saveTokenDetails(response.accessToken);
    //                     if (response.refreshToken) {
    //                         this._tokenStorage.saveRefreshToken(response.refreshToken);
    //                     }
    //                 }
    //             },
    //             error: (err) => {
    //                 console.error('Token refresh error:', err);
    //                 this.logout();
    //             }
    //         });
    // }



    // stopTokenRefresh(): void {
    //     if (this.tokenRefreshSubscription) {
    //         this.tokenRefreshSubscription.unsubscribe();
    //         this.tokenRefreshSubscription = null;
    //     }
    // }


    changePassword(user) {
        return this.http.post<any>(AUTH_API + "update-password", user);
    }

   verifyOtp(otp): Observable<any> {
        return this.http.post<any>(AUTH_API + "otp", otp)
    }

    logout() {
        if (sessionStorage.length !== 0) {
            this.http.post(AUTH_API + "logout", { accessToken: this._tokenStorage.getTokenDetails() }).subscribe({
                next: (_) => {
                    this.isAuthenticated$.next(false);
                    sessionStorage.clear();
                    localStorage.clear();
                    window.location.href = '/authentication/signin'
                },
                error: (_) => { }
            });
        }
    }

    resendOtp(otp: any, showSuccess: boolean = true): Observable<any> {
        return this.http.post<any>(AUTH_API + "resend-otp", otp).pipe(this.accessPolicyService.handleResponse({showSuccess: true}))
    }

    isAuthenticated$ = new BehaviorSubject<boolean | null>(null);
//  validateToken(): Observable<boolean> {
//         const token = this._tokenStorage.getTokenDetails();
//         if (!token) {
//             this.isAuthenticated$.next(false);
//             this.stopTokenRefresh();
//             return of(false);
//         }

    
//     return this.http.get<boolean>(AUTH_API + "validate-token").pipe(
//             tap((isValid) => {
//                 this.isAuthenticated$.next(isValid);
//                 if (isValid) {
//                     // Start token refresh if validated successfully
//                     this.startTokenRefresh();
//                 } else {
//                     this.stopTokenRefresh();
//                 }
//             }),
//             catchError(() => {
//                 this.isAuthenticated$.next(false);
//                 this.stopTokenRefresh();
//                 return of(false);
//             })
//         );
//     }

}
