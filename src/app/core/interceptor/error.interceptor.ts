import { Injectable } from "@angular/core";
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse,
} from "@angular/common/http";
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
        if (
          error.status === 401 &&
          error.error?.message === "Expired Access token!!"
        ) {
          return this.handle401Error(authReq, next);
        }
        // Handle other errors
        let errorMessage = error.error?.message || "Internal server error. If the problem persists, contact your system administrator.";
        return throwError(() => new UserError(errorMessage));
      })
    );
  }

  private handle401Error(
    request: HttpRequest<any>,
    next: HttpHandler
  ): Observable<HttpEvent<any>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null); // Reset the subject 

      let refreshToken = this._tokenStorage.getRefreshToken()

      const refreshObservable = this.authService.refresh({refreshToken: refreshToken});
      if (!refreshObservable) { 
        this.isRefreshing = false;
        this.authService.logout();
        return throwError(() => new Error("Refresh observable is undefined"));
      }

      return refreshObservable.pipe(
        switchMap((response) => {  
          this.isRefreshing = false;
          if (!response || !response.accessToken) { 
            this.authService.logout();
            return throwError(() => new Error("Invalid refresh response"));
          }
          const newToken = response.accessToken;
          const refToken = response.refreshToken;
          this._tokenStorage.saveToken(newToken);
          this._tokenStorage.saveRefreshToken(refToken);
          this.refreshTokenSubject.next(newToken); // Notify queued requests 
          return next.handle(this.addTokenHeader(request, newToken));
        }),
        catchError((err) => { 
          this.isRefreshing = false;
          this.refreshTokenSubject.next(null); // Clear subject on error i.e queded requests
          if (err.status === 401 &&
            err.error?.message === "Expired Access token!!") {
            this.authService.logout();
          }
          return throwError(() => new Error("Internal server error. If the problem persists, contact your system administrator."));
        })
      );
    } else { 
      return this.refreshTokenSubject.pipe(
        filter((token) => token !== null && token !== undefined), 
        take(1), 
        switchMap((token) => {
          if (!token) { 
            return throwError(() => new Error("Invalid token in queue"));
          } 
          return next.handle(this.addTokenHeader(request, token));
        })
      );
    }
  }

  private addTokenHeader(request: HttpRequest<any>, token: string): HttpRequest<any> {
    return request.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }
}