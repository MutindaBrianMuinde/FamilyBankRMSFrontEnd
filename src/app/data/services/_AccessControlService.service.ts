import { Injectable } from '@angular/core';
import {  MatSnackBar, MatSnackBarHorizontalPosition,  MatSnackBarVerticalPosition } from '@angular/material/snack-bar';
import { privileges } from '../types/privileges';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

@Injectable({
  providedIn: 'root'
})
export class AccessControlService {
  horizontalPosition: MatSnackBarHorizontalPosition = "end";
  verticalPosition: MatSnackBarVerticalPosition = "top";

  myPolicies: any[];
  hasAccess: boolean = false

  constructor(private _snackBar: MatSnackBar, private tokenStorageService: TokenStorageService) {
   this.myPolicies = this.tokenStorageService.getPolicies();

   }
   

  //Verifies whether a user can access a certain page eg Create Role Page or see a general button eg + Create Role
  //Use this to control the sidebar items display and general action buttons where a specific resource hasn't been selected eg '+ Create Module' Button
  //Allow the user to access the page, if he/she has *ANY* of the needed privileges
  //Once the user has accessed the page, fine-grain the security by logically rendering different sections based on the specific needed permission

  canTakeAction(requiredPrivileges: string[]): boolean {
    console.log("NEEDED PERMISSIONS", requiredPrivileges);
  //Loop through each policy and check whether user has any of the required privileges
    for (const policy of this.myPolicies) {
    if (policy.permissions && Array.isArray(policy.permissions)) {
      this.hasAccess = policy.permissions.some((permission: any) =>
        requiredPrivileges.includes(permission.permissionName)
      );
      if (this.hasAccess) { console.log("has permission"); return true;} 
    }
  }
    console.log("DOESN'T HAVE NEED PERMISSION FOR THIS ACTION")
    return this.hasAccess;
  }

  //Verifies whether a user has a policy that grants him/her access to this Module AND they have the required permission to complete the action 
  canAccessResource(permissionName: string, moduleId: any): boolean {
    console.log("NEEDED PERMISSION", permissionName);
    console.log("MODULE ID", moduleId);
  const policyDetails = this.myPolicies

  
  for ( const policy of this.myPolicies) {
    const hasModule = policy.modules?.some((module: any) => module.id === moduleId);

    if (hasModule) {
      const hasPermission = policy.permissions?.some(
        (permission: any) => permission.permissionName === permissionName
      );
      if (hasPermission){ console.log("has permission"); return true;} 
    }
  }
  console.log("DOESN'T HAVE NEED PERMISSION FOR THIS RESOURCE")
  return false;
}



  hasThisPrivilege(requiredPrivileges: string[]): boolean {
    let hasAccess = false;
    requiredPrivileges.forEach(privilege => {
      if (this.myPolicies.indexOf(privilege) !== -1) {
        hasAccess = true;
      }
    });

    return hasAccess;
  }
}






// export class AccessControlService {

 

//   privileges = ['Dashboar', 'View Expense SubCategories', 'View Users'];

//   constructor( private _snackBar: MatSnackBar,) { }

//   hasAccess(requiredPrivileges: string[]): boolean {
//     let hasAccess = false;
//     requiredPrivileges.forEach(privilege => {
//       if (this.privileges.indexOf(privilege) !== -1) {
//         hasAccess = true;
//       }
//     });
//     return hasAccess;
//   }
// }


// this._snackBar.open(
  
//   "\n You do not have Access rights to this component. Consult System Administrator!! ",
//   "X",
//   {
//     horizontalPosition: this.horizontalPosition,
//     verticalPosition: this.verticalPosition,
//     duration: 20000,
//     panelClass: ["snackbar-danger", "snackbar-success"],
//   }
// );





// import { Injectable } from '@angular/core';
// import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
// import { AuthService } from './auth.service';

// @Injectable({
//   providedIn: 'root'
// })
// export class PrivilegeGuard implements CanActivate {
//   constructor(private authService: AuthService, private router: Router) {}

//   canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
//     const requiredPrivilege = route.data.requiredPrivilege;

//     if (this.authService.hasPrivilege(requiredPrivilege)) {
//       return true;
//     }

//     this.router.navigate(['/']);
//     return false;
//   }
// }
