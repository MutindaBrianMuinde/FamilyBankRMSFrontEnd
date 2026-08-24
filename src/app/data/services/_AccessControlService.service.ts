import { Injectable } from '@angular/core';
import {  MatSnackBar, MatSnackBarHorizontalPosition,  MatSnackBarVerticalPosition } from '@angular/material/snack-bar';
import { privileges } from '../types/privileges';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { map, BehaviorSubject, distinctUntilChanged, Observable } from 'rxjs';
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';

@Injectable({
  providedIn: 'root'
})
export class AccessControlService {
  horizontalPosition: MatSnackBarHorizontalPosition = "end";
  verticalPosition: MatSnackBarVerticalPosition = "top";

  myPolicies: any[];
  hasAccess: boolean = false

  /**
   * Emits when the access policies change.
   */
  readonly accessChanged$ = new BehaviorSubject<void>(undefined);


  constructor(
    private _snackBar: MatSnackBar, 
    private tokenStorageService: TokenStorageService,
    private accessPolicyService: AccessPolicy
  ) {
   this.myPolicies = this.tokenStorageService.getPolicies();

   accessPolicyService.rolePoliciesChanges$.subscribe((policies: any) => {
    console.log("AccessControlService: rolePoliciesChanges$ emitted new policies:", policies);
    this.myPolicies = policies ?? tokenStorageService.getPolicies();
    this.accessChanged$.next();
   })

   }
   

  //Verifies whether a user can access a certain page eg Create Role Page or see a general button eg + Create Role
  //Use this to control the sidebar items display and general action buttons where a specific resource hasn't been selected eg '+ Create Module' Button
  //Allow the user to access the page, if he/she has *ANY* of the needed privileges
  //Once the user has accessed the page, fine-grain the security by logically rendering different sections based on the specific needed permission

  canTakeAction(requiredPrivileges: string[]): boolean {
    // Loop through each policy and check whether user has any of the required privileges
    let hasAccess = false;

    for (const policy of this.myPolicies) {
      if (policy.permissions && Array.isArray(policy.permissions)) {
        hasAccess = policy.permissions.some((permission: any) =>
          requiredPrivileges.includes(permission.permissionName)
        );
        if (hasAccess) return true;
      }
    }

    return false;
  }

  //Verifies whether a user has a policy that grants him/her access to this Module AND they have the required permission to complete the action 
  canAccessResource(permissionName: string, moduleId: any): boolean {
  const policyDetails = this.myPolicies

  
  for ( const policy of this.myPolicies) {
    const hasModule = policy.modules?.some((module: any) => module.id === moduleId);

    if (hasModule) {
      const hasPermission = policy.permissions?.some(
        (permission: any) => permission.permissionName === permissionName
      );
      if (hasPermission) return true;
    }
  }
  return false;
}
}