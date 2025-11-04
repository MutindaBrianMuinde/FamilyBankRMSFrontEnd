import { Injectable } from "@angular/core";
import {
  Router,
  CanActivate,
  ActivatedRouteSnapshot,
  RouterStateSnapshot,
  UrlTree,
} from "@angular/router";

import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";
import { Observable, tap } from "rxjs";

@Injectable({
  providedIn: "root",
})
export class AuthGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router, private tokenStorage: TokenStorageService) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    // if (this.tokenStorage.getToken()) {
    //   return true;
    // } else {
    //   this.router.navigate(["/authentication/signin"]);
    //   return false;
    // }
    return this.authService.validateToken().pipe(
      tap((valid) => {
        if (!valid) {
          this.router.navigate(["/authentication/signin"]);
          sessionStorage.clear();
        }
      })
    );
  }
}
