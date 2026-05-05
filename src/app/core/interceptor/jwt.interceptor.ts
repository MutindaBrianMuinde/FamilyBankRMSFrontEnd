import { Injectable } from "@angular/core";
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from "@angular/common/http";
import { BehaviorSubject, catchError, filter, finalize, Observable, switchMap, take, throwError } from "rxjs";
import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";
import { SessionTimeout } from "src/app/authservices/session-timeout-service/session-timeout";

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);

  constructor(private tokenStorage: TokenStorageService, private authService: AuthService, private sessionTimeoutService: SessionTimeout) { }

  intercept(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {

    const token = this.tokenStorage.getToken();

    //Cookies
    let cloneReq = request.clone({
      withCredentials: true
    });

    //Access Token
    if (token) {
      cloneReq = cloneReq.clone({
        headers: cloneReq.headers.set('Authorization', `Bearer ${token}`)
      });
    }

    return next.handle(cloneReq).pipe(
      catchError((error: HttpErrorResponse) => {
        // Handle 401 → token refresh
        if (error.status === 401 && error.error?.message === "Expired Access token!!") {
          return this.handle401Error(cloneReq, next);
        }

        // For ALL OTHER errors (including 409) → pass the ORIGINAL error through
        // Do NOT wrap in UserError unless you really need it
        // This is the key change: preserve err.error structure for component
        return throwError(() => error);
      })
    );
  }

  private handle401Error(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    this.sessionTimeoutService.stopWatchingThenLogout();
    return throwError(() => new Error("Logged out due to Inactivity"));
    // if (!this.isRefreshing) {
    //   this.isRefreshing = true;
    //   this.refreshTokenSubject.next(null);

    //   const refreshToken = this.tokenStorage.getRefreshToken();
    //   if (!refreshToken) {
    //     this.isRefreshing = false;
    //     this.sessionTimeoutService.stopWatchingThenLogout();
    //     return throwError(() => new Error("No refresh token available"));
    //   }

    //   return this.authService.refreshToken().pipe(
    //     switchMap((tokenResponse: any) => {
    //       const newAccessToken = tokenResponse?.accessToken;
    //       const newRefreshToken = tokenResponse?.refreshToken;

    //       if (!newAccessToken) {
    //         this.sessionTimeoutService.stopWatchingThenLogout();
    //         return throwError(() => new Error("Token refresh failed"));
    //       }

    //       this.tokenStorage.saveToken(newAccessToken);
    //       if (newRefreshToken) {
    //         this.tokenStorage.saveRefreshToken(newRefreshToken);
    //       }

    //       this.refreshTokenSubject.next(newAccessToken);
    //       return next.handle(this.addTokenHeader(request, newAccessToken));
    //     }),
    //     catchError((err) => {
    //       this.sessionTimeoutService.stopWatchingThenLogout();
    //       return throwError(() => err);
    //     }),
    //     finalize(() => {
    //       this.isRefreshing = false;
    //     })
    //   );
    // }

    // return this.refreshTokenSubject.pipe(
    //   filter((token) => token !== null),
    //   take(1),
    //   switchMap((token) => next.handle(this.addTokenHeader(request, token!)))
    // );
  }

  private addTokenHeader(request: HttpRequest<any>, token: any): HttpRequest<any> {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}
