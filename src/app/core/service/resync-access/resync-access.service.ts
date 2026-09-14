import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import {timer} from 'rxjs';
import { AccessPolicy } from 'src/app/admin/access-policy/data/access-policy-service/access-policy';
import { AccessControlService } from 'src/app/data/services/_AccessControlService.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { findPermissionsInSnapshot } from '../../guard/auth.guard';

@Injectable({
  providedIn: 'root',
})
export class ResyncAccessService {
  
  constructor(
    private accessPolicyService: AccessPolicy,
    private accessControlService: AccessControlService,
    private notificationToastService: NotificationToastService,
    private router: Router
  ){  }

  /**
   * 
   * @param accessPolicies The accessPolicies should contain the updated access policies for the user. This method will notify the user about the access update, store the new role policies, and enforce the current route to ensure the user still has access.
   */
  applyUpdate(accessPolicies: any): void{
    //Notify user first
    this.notificationToastService.showNotification(
      { subject: 'Access Updated', status: 'Your Access Rights have been updated' },
      4000
    )

    timer(800).subscribe(() => {
      this.accessPolicyService.storeRolePolicies(accessPolicies);

      //Guard Current Route if user no longer has access
      this.enforceCurrentRoute()
    }) 
  }

  enforceCurrentRoute(): void {
    const required = findPermissionsInSnapshot(this.router.routerState.snapshot.root);

    if(required.length && !this.accessControlService.canTakeAction(required)){
      console.warn("User no longer has access to the current route. Redirecting to home page.");
      this.router.navigate(['/unauthorized']);
    }
  }
}
