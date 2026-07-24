import { Injectable } from "@angular/core";
import { HttpClient, HttpHeaders } from "@angular/common/http";
import { BehaviorSubject, catchError, finalize, map, Observable, of, shareReplay, tap, timer, Subscription } from "rxjs";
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
        return this.http.post<any>(AUTH_API + "login", user).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }));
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
        // No handleResponse pipe — silent background refresh must not show snackbars
        // and must not have its errors swallowed or re-routed by AccessPolicy.
        return this.http.post<any>(AUTH_API + "refresh", {});
    }

    changePassword(user) {
        return this.http.post<any>(AUTH_API + "update-password", user);
    }

    verifyOtp(otp): Observable<any> {
        return this.http.post<any>(AUTH_API + "otp", otp)
    }

    logout() {
        const email = this._tokenStorage.getUser()?.email;
        // Navigate and clear storage immediately — don't block UX on the HTTP response.
        // The server-side session invalidation fires as a best-effort background call.
        this.clearStoragethenRedirect();
        if (email) {
            this.http.post(AUTH_API + "logout", { userEmail: email }).subscribe({ error: () => {} });
        }
    }

    clearStoragethenRedirect() {
        console.log('[AuthService] clearStoragethenRedirect() — clearing storage and navigating to signin');
        this.isAuthenticated$.next(false);
        sessionStorage.clear();
        this.router.navigate(['/authentication/signin']);
    }

    resendOtp(otp: any, showSuccess: boolean = true): Observable<any> {
        return this.http.post<any>(AUTH_API + "resend-otp", otp).pipe(this.accessPolicyService.handleResponse({ showSuccess: true }))
    }

    isAuthenticated$ = new BehaviorSubject<boolean | null>(null);
    }
