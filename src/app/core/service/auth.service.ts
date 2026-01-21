import { Injectable } from "@angular/core";
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { BehaviorSubject, catchError, finalize, map, Observable, of, shareReplay, tap, timer, Subscription} from "rxjs";
import { User } from "../models/user";
import { environment } from "src/environments/environment";
import { Router } from "@angular/router";
import { TokenStorageService } from "./token-storage.service";
import { switchMap } from "rxjs/operators";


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


// Token refresh timer
    private tokenRefreshSubscription: Subscription | null = null;
    private readonly TOKEN_REFRESH_INTERVAL = 4 * 60 * 1000;

    constructor(
         private http: HttpClient,
         private router: Router,
         private _tokenStorage: TokenStorageService
        ) {
        this.currentUserSubject = new BehaviorSubject<User>(JSON.parse(sessionStorage.getItem('currentUser') || '{}'));
        this.currentUser = this.currentUserSubject.asObservable();
    }

    login(user): Observable<any> { 
        return this.http.post<any>(AUTH_API + "login", user).pipe(
            tap((response) => {
                if (response?.accessToken) {
                    // Start automatic token refresh after successful login
                    this.startTokenRefresh();
                }
            })
        );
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



/**
     * Start automatic token refresh
     * This ensures the token is refreshed before it expires (every 4 minutes)
     */
    startTokenRefresh(): void {
        // Stop any existing refresh timer
        this.stopTokenRefresh();

        // Start a new timer that refreshes the token periodically
        this.tokenRefreshSubscription = timer(this.TOKEN_REFRESH_INTERVAL, this.TOKEN_REFRESH_INTERVAL)
            .pipe(
                switchMap(() => {
                    const refreshToken = this._tokenStorage.getRefreshToken();
                    if (!refreshToken) {
                        console.warn('No refresh token available, stopping auto-refresh');
                        this.stopTokenRefresh();
                        return of(null);
                    }
                    
                    console.log('Auto-refreshing token...');
                    return this.refresh({ refreshToken }).pipe(
                        catchError((err) => {
                            console.error('Token auto-refresh failed:', err);
                            this.logout();
                            return of(null);
                        })
                    );
                })
            )
            .subscribe({
                next: (response) => {
                    if (response?.accessToken) {
                        console.log('Token refreshed successfully');
                        this._tokenStorage.saveToken(response.accessToken);
                        if (response.refreshToken) {
                            this._tokenStorage.saveRefreshToken(response.refreshToken);
                        }
                    }
                },
                error: (err) => {
                    console.error('Token refresh error:', err);
                    this.logout();
                }
            });
    }




     /**
     * Stop automatic token refresh
     */
    stopTokenRefresh(): void {
        if (this.tokenRefreshSubscription) {
            this.tokenRefreshSubscription.unsubscribe();
            this.tokenRefreshSubscription = null;
        }
    }


    changePassword(user) {
        return this.http.post<any>(AUTH_API + "update-password", user);
    }

   verifyOtp(otp): Observable<any> {
        return this.http.post<any>(AUTH_API + "otp", otp).pipe(
            tap((response) => {
                if (response?.accessToken) {
                    // Start token refresh after OTP verification
                    this.startTokenRefresh();
                }
            })
        );
    }

    logout() {

        // Stop token refresh
        this.stopTokenRefresh();
        if (sessionStorage.length !== 0) {
            this.http.post(AUTH_API + "logout", { accessToken: this._tokenStorage.getToken() }).subscribe({
                next: (_) => {
                    this.router.navigate(["/authentication/signin"]);
                    sessionStorage.clear();
                    this.isAuthenticated$.next(false);
                },
                error: (_) => { }
            });
        }
    }

    resendOtp(otp): Observable<any> {
        return this.http.post<any>(AUTH_API + "resend-otp", otp)
    }

    private isAuthenticated$ = new BehaviorSubject<boolean | null>(null);
 validateToken(): Observable<boolean> {
        const token = this._tokenStorage.getToken();
        if (!token) {
            this.isAuthenticated$.next(false);
            this.stopTokenRefresh();
            return of(false);
        }

    
    return this.http.get<boolean>(AUTH_API + "validate-token").pipe(
            tap((isValid) => {
                this.isAuthenticated$.next(isValid);
                if (isValid) {
                    // Start token refresh if validated successfully
                    this.startTokenRefresh();
                } else {
                    this.stopTokenRefresh();
                }
            }),
            catchError(() => {
                this.isAuthenticated$.next(false);
                this.stopTokenRefresh();
                return of(false);
            })
        );
    }

}
