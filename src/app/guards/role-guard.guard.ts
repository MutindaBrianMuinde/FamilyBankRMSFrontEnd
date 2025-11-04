import { Injectable } from "@angular/core";
import {
  ActivatedRouteSnapshot,
  CanActivate,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from "@angular/router";
import { Observable } from "rxjs";
import * as CryptoJS from "crypto-js";
import { TokenStorageService } from "../core/service/token-storage.service";
import { RolefilterService } from "../authservices/rolefilter.service";
import { UserError } from "../shared/data/error";

interface UrlRole {
  url: string;
  curRoles: string;
}

@Injectable({
  providedIn: "root",
})
export class RoleGuardGuard implements CanActivate {
  constructor(
    private router: Router,
    private tokenStorage: TokenStorageService,
    private roleFilter: RolefilterService
  ) { }

  canActivate(
    route: ActivatedRouteSnapshot,
    state: RouterStateSnapshot
  ):
    | Observable<boolean | UrlTree>
    | Promise<boolean | UrlTree>
    | boolean
    | UrlTree {
    let curRoles: string[];
    let curUrl: string;

    const key = this.tokenStorage.getToken();

    return true;
  }
}
