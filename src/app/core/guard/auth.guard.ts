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
     // If navigation state was used when navigating, prefer that (only available on non-refresh navigations)
    const nav = this.router.currentNavigation();
    const statePermissions: string[] | undefined = nav?.extras?.state?.['data']?.permissions;

    // Helper: walk snapshot tree to find permissions on any descendant/child route
    const findPermissionsInSnapshot = (snap: ActivatedRouteSnapshot): string[] | undefined => {
      if (snap.data && snap.data['permissions'] && Array.isArray(snap.data['permissions'])) {
        return snap.data['permissions'];
      }
      for (const child of snap.children || []) {
        const found = findPermissionsInSnapshot(child);
        if (found) return found;
      }
      return undefined;
    };

    const routePermissions: string[] = findPermissionsInSnapshot(route) ?? [];
    const permissions: string[] = statePermissions ?? routePermissions;

    const hasAccess = this.accessControlService.canTakeAction(permissions);
    if (hasAccess ) {
      console.log("Access granted by AuthGuard for permissions:", permissions);
      return true;
    } else if (!hasAccess || (!permissions || permissions.length === 0) ) {
      console.warn("Access denied by AuthGuard. Required permissions:", permissions);
      return this.router.createUrlTree(['/unauthorized']); 
    }
    // return true;
  }
}
