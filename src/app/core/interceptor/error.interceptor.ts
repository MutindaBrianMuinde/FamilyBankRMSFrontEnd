import { Injectable } from "@angular/core";
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor, HttpErrorResponse } from "@angular/common/http";
import { BehaviorSubject, Observable, throwError } from "rxjs";
import { catchError, filter, switchMap, take } from "rxjs/operators";
import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";
import { UserError } from "../../shared/data/error";

@Injectable()
export class ErrorInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);

  constructor(
    private authService: AuthService,
    private _tokenStorage: TokenStorageService
  ) {}

  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this._tokenStorage.getToken();
    let authReq = req;

    if (token) {
      authReq = this.addTokenHeader(req, token);
    }

    return next.handle(authReq).pipe(
      catchError((error: HttpErrorResponse) => {
        // Handle 401 → token refresh
        if (error.status === 401 && error.error?.message === "Expired Access token!!") {
          return this.handle401Error(authReq, next);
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
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      const refreshToken = this._tokenStorage.getRefreshToken();
      if (!refreshToken) {
        this.isRefreshing = false;
        this.authService.logout();
        return throwError(() => new Error("No refresh token available"));
      }

      return this.authService.refresh({ refreshToken }).pipe(
        switchMap((response) => {
          this.isRefreshing = false;
          if (!response?.accessToken) {
            this.authService.logout();
            return throwError(() => new Error("Invalid refresh response"));
          }

          const newToken = response.accessToken;
          const refToken = response.refreshToken || refreshToken;

          this._tokenStorage.saveToken(newToken);
          this._tokenStorage.saveRefreshToken(refToken);
          this.refreshTokenSubject.next(newToken);

          return next.handle(this.addTokenHeader(request, newToken));
        }),
        catchError((err) => {
          this.isRefreshing = false;
          this.refreshTokenSubject.next(null);
          this.authService.logout();
          return throwError(() => err);
        })
      );
    } else {
      return this.refreshTokenSubject.pipe(
        filter((token) => token !== null),
        take(1),
        switchMap((token) => next.handle(this.addTokenHeader(request, token!)))
      );
    }
  }

  //if access token is present in the session storage, add it to the request header
  private addTokenHeader(request: HttpRequest<any>, token: string): HttpRequest<any> {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}