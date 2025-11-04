import { Injectable } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivate, Router, RouterStateSnapshot, UrlTree } from '@angular/router';
import { map, Observable, tap } from 'rxjs';
import { AuthService } from '../core/service/auth.service';
import { TokenStorageService } from '../core/service/token-storage.service';


@Injectable({
  providedIn: 'root'
})
export class LoginRedirectGuard implements CanActivate {

  constructor(private authService: AuthService, private router: Router, private tokenStorage: TokenStorageService) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    // if (this.tokenStorage.getToken()) {
    //   // User is already logged in redirect away from login/OTP pages
    //   this.router.navigate(["/recon-dashboard/home"]);
    //   return false;
    // }
    // return true;
    return this.authService.validateToken().pipe(
      tap((valid) => {
        if (valid) {
          // User is already logged in redirect away from login/OTP pages
          this.router.navigate(["/recon-dashboard/home"]);
        }
      }),
      map((valid) => !valid) // return true if NOT valid
    );
  }
}

