import { Injectable } from "@angular/core";
import { Router, ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree } from "@angular/router";

import { AuthService } from "../service/auth.service";
import { TokenStorageService } from "../service/token-storage.service";
import { Observable, tap } from "rxjs";
import { AccessControlService } from "src/app/data/services/_AccessControlService.service";

export function findPermissionsInSnapshot(snap: ActivatedRouteSnapshot): string[] {
  if (Array.isArray(snap.data?.['permissions'])) return snap.data['permissions'];
  for (const child of snap.children || []) {
    const found = findPermissionsInSnapshot(child);
    if (found.length) return found;
  }
  return [];
}


@Injectable({
  providedIn: "root",
})
export class AuthGuard  {
  // Where unauthenticated users get sent (the login / Auth Page).
  private static readonly AUTH_PAGE = "/authentication/signin";

  constructor(
    private accessControlService: AccessControlService,
    private tokenStorageService: TokenStorageService,
    private router: Router
  ) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot): boolean | UrlTree {
    // Authentication gate: any page other than the login page is off-limits to
    // unauthenticated users. Whether or not the requested page actually exists,
    // send them to the Auth Page.
    if (!this.tokenStorageService.isLoggedIn()) {
      console.warn("Access denied by AuthGuard: user is not authenticated. Redirecting to Auth Page.");
      return this.router.createUrlTree([AuthGuard.AUTH_PAGE]);
    }

     // If navigation state was used when navigating, prefer that (only available on non-refresh navigations)
    const nav = this.router.currentNavigation();
    const statePermissions: string[] | undefined = nav?.extras?.state?.['data']?.permissions;

    // Helper: walk snapshot tree to find permissions on any descendant/child route
    // const findPermissionsInSnapshot = (snap: ActivatedRouteSnapshot): string[] | undefined => {
    //   if (snap.data && snap.data['permissions'] && Array.isArray(snap.data['permissions'])) {
    //     return snap.data['permissions'];
    //   }
    //   for (const child of snap.children || []) {
    //     const found = findPermissionsInSnapshot(child);
    //     if (found) return found;
    //   }
    //   return undefined;
    // };

    

    const routePermissions: string[] = findPermissionsInSnapshot(route) ?? [];
    const permissions: string[] = statePermissions ?? routePermissions;

    // Authenticated user, but the route declares no specific permission
    // requirement (e.g. the 404 page). Let them through.
    if (!permissions || permissions.length === 0) {
      return true;
    }

    const hasAccess = this.accessControlService.canTakeAction(permissions);
    if (hasAccess) {
      console.log("Access granted by AuthGuard for permissions:", permissions);
      return true;
    }

    console.warn("Access denied by AuthGuard. Required permissions:", permissions);
    return this.router.createUrlTree(['/unauthorized']);
  }
}
