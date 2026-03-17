import { Injectable } from "@angular/core";
import { Router, ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from "@angular/router";

import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";
import { Observable, tap } from "rxjs";
import { AccessControlService } from "src/app/data/services/_AccessControlService.service";

@Injectable({
  providedIn: "root",
})
export class AuthGuard  {
  constructor(private accessControlService: AccessControlService, private router: Router) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): boolean | UrlTree {
    
    const navigation = this.router.currentNavigation()
    const permissions = navigation?.extras?.state?.['data']?.permissions ?? route?.data?.['permissions'] ?? []
    console.log("Navs",navigation)
    const hasAccess = this.accessControlService.canTakeAction(permissions);

    // if (hasAccess ) {
    //   return true;
    // } else if (!hasAccess || (!permissions || permissions.length === 0) ) {
    //   return this.router.createUrlTree(['/unauthorized']); 
    // }
    return true;
  }
}
