import { Injectable } from "@angular/core";
import { HttpRequest, HttpHandler, HttpEvent, HttpInterceptor } from "@angular/common/http";
import { BehaviorSubject, filter, Observable, switchMap, take, throwError } from "rxjs";
import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);
  
  constructor(private tokenStorage: TokenStorageService, private authService: AuthService) {}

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

  return next.handle(cloneReq);
}

    // private handle401Error(
    //   request: HttpRequest<any>,
    //   next: HttpHandler
    // ): Observable<HttpEvent<any>> {
    //   if (!this.isRefreshing) {
    //     this.isRefreshing = true;
    //     this.refreshTokenSubject.next(null);
  
    //     const refreshToken = this.tokenStorage.getRefreshToken();
    //     if (!refreshToken) {
    //       this.isRefreshing = false;
    //       this.authService.logout();
    //       return throwError(() => new Error("No refresh token available"));
    //     }
    //   } else {
    //     return this.refreshTokenSubject.pipe(
    //       filter((token) => token !== null),
    //       take(1),
    //       switchMap((token) => next.handle(this.addTokenHeader(request, token!)))
    //     );
    //   }
    // }
    
  // private addTokenHeader(request: HttpRequest<any>, token: any): HttpRequest<any> {
  //   return request.clone({
  //     setHeaders: {
  //       Authorization: `Bearer ${token}`,
  //     },
  //   });
  // }
}
