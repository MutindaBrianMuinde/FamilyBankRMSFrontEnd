import { Injectable } from "@angular/core";
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from "@angular/common/http";
import { BehaviorSubject, catchError, filter, Observable, switchMap, take, throwError } from "rxjs";
import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";
import { SessionTimeout } from "src/app/authservices/session-timeout-service/session-timeout";

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);
  
  constructor(private tokenStorage: TokenStorageService, private authService: AuthService, private sessionTimeoutService: SessionTimeout) {}

 intercept(
  request: HttpRequest<any>,
  next: HttpHandler
): Observable<HttpEvent<any>> {

  const token = this.tokenStorage.getToken();

  let cloneReq = request.clone({
    withCredentials: true //this is the key for cookies
  });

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
      // if (!this.isRefreshing) {
      //   this.isRefreshing = true;
      //   this.refreshTokenSubject.next(null);
  
      //   const refreshToken = this.tokenStorage.getRefreshToken();
      //   if (!refreshToken) {
      //     this.isRefreshing = false;
      //     this.authService.logout();
      //     return throwError(() => new Error("No refresh token available"));
      //   }
      // } else {
      //   return this.refreshTokenSubject.pipe(
      //     filter((token) => token !== null),
      //     take(1),
      //     switchMap((token) => next.handle(this.addTokenHeader(request, token!)))
      //   );
      // }

      this.sessionTimeoutService.stopWatchingThenLogout();
      return throwError(() => new Error("No refresh token available"));
    }
    
  private addTokenHeader(request: HttpRequest<any>, token: any): HttpRequest<any> {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}
