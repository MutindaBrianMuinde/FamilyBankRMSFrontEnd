import { Component, HostListener, Input, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from 'src/app/core/service/auth.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { NotificationToastService as NotificationService } from 'src/app/data/services/notification-toast.service';
import { RouteInfo } from '../../sidebar/sidebar.metadata';
import { TransferPointService } from 'src/app/shared/services/transfer-point.service';
import Swal from 'sweetalert2';
import { ROUTES } from '../../sidebar/sidebar-items';

@Component({
  standalone: false,
  selector: 'app-intermidiate-dashboard',
  templateUrl: './intermidiate-dashboard.component.html',
  styleUrl: './intermidiate-dashboard.component.scss'
})
export class IntermidiateDashboardComponent implements OnInit {

  @Input() exported_Route!: RouteInfo;

  public sidebarItems: RouteInfo[];
  currentUser: any;
  private reloadExecuted: boolean;
  private tokenRefreshSubscription: Subscription;
  pageFunction = "MAIN";
  module: string;

  constructor(
    private router: Router,
    private notificationManAPI: NotificationService,
    private tokenCookieManService: TokenStorageService,
    private authManService: AuthService,
    private transferPointManService: TransferPointService,
  ) { }

  /***********************************************************************************************************************************************************************************
   * Life Cycles
   */

  ngOnInit(): void {
    this.currentUser = this.tokenCookieManService.getUser();
    // console.log("Exported Route", this.exported_Route)
    // // console.log(this.currentUser, 'current user');

    if (this.currentUser !== null && this.currentUser! == undefined) {
      this.performTokenRefresh();
    }

    this.sidebarItems = ROUTES

  }

  ngOnDestroy() {
    if (this.tokenRefreshSubscription) {
      this.tokenRefreshSubscription.unsubscribe();
    }
  }

  ngAfterViewInit(): void { }

  /***********************************************************************************************************************************************************************************
     * Opens the module selected
     */
  // openModule(subsidiary: string[], country: any) {
  //   const stringfiedSubsidiary = JSON.stringify(subsidiary);
  //   this.setCookie('selected_Subsidiary', stringfiedSubsidiary); // save the selected subsidiary in the cookies

  //   //Navigation to internal Modules per subsidiary 
  //   const route = "/admin/dashboard";

  //   //Create a set of the needed unique values from the subs
  //   let subsidiaries = new Set<string>();
  //   for (let sidebarItem of this.sidebarItems) {
  //     sidebarItem.subsidiary.forEach(sub => {
  //       subsidiaries.add(sub)
  //     })
  //   }

  //   // Store the set in an array
  //   let mySubsidiaries: string[] = Array.from(subsidiaries);

  //   // Check for subsidiary access
  //   if (mySubsidiaries.includes(country)) {
  //     this.router.navigate([route])
  //   } else {
  //     //Access denied alert
  //     Swal.fire({
  //       title: "ACCESS DENIED",
  //       text: "You do not have the privilege to access this resource!!!!",
  //       icon: "error",
  //       showCancelButton: false,
  //       confirmButtonText: "OK"
  //     });
  //   }
  // }

  /***********************************************************************************************************************************************************************************
     * Set cookie function 
     */
  setCookie(name: string, value: string) {
    let cookieString = `${name}=${value}`;
    document.cookie = cookieString;
  }

  private performTokenRefresh(): void {
    // const refreshToken = this.tokenCookieManService
    // console.log("TOKEN REFRESH NOT IMPLEMENTED ");

  }

  @HostListener("window:beforeunload")
  onBackButton() {
    return;
  }

  /***********************************************************************************************************************************************************************************
     * Set cookie function 
     */

  hasMatchingCountry(received_Subsidiary: string, routeSubsidiaries: string[]): boolean {
    const countryToMatch = received_Subsidiary;
    for (let subsidiary of routeSubsidiaries) {
      const sub_found = routeSubsidiaries.find(sub => sub == subsidiary);
      if (countryToMatch == sub_found) {
        return true;
      }
    }
    return false;
  }

  /***********************************************************************************************************************************************************************************
   */

}