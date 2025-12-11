import { Router, NavigationEnd } from "@angular/router";
import { DOCUMENT } from "@angular/common";
import {
  Component,
  Inject,
  ElementRef,
  OnInit,
  Renderer2,
  HostListener,
  OnDestroy,
} from "@angular/core";
import { ROUTES } from "./sidebar-items";
import { AuthService } from "src/app/core/service/auth.service";
import {SharedModule} from "../../shared/shared.module";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import {RouteInfo} from "./sidebar.metadata";
import { SnackbarService } from "src/app/shared/services/snackbar.service";
import { TransferPointService } from "src/app/shared/services/transfer-point.service";
import { getCookie } from "../recon-main-dashboard/recon-main-dashboard/globalFxn";

@Component({
    selector: "app-sidebar",
    templateUrl: "./sidebar.component.html",
    styleUrls: ["./sidebar.component.scss"],
    standalone: false
})
export class SidebarComponent implements OnInit, OnDestroy {
  public sidebarItems: RouteInfo[];
  level1Menu = "";
  level2Menu = "";
  level3Menu = "";
  public innerHeight: any;
  public bodyTag: any;
  listMaxHeight: string;
  listMaxWidth: string;
  userFullName: string;
  userImg: string;
  userType: string;
  headerHeight = 60;
  currentRoute: string;
  routerObj = null;
  country_found: boolean;

  currentUser: any;
  // @Output() change = new EventEmitter<RouteInfo>();
  exported_Route: RouteInfo;
  received_Subsidiary: string;
  dashboardPage: string;

  constructor(
    @Inject(DOCUMENT) private document: Document,
    private renderer: Renderer2,
    public elementRef: ElementRef,
    private authService: AuthService,
    private router: Router,
    private tokenStorageService: TokenStorageService,
    private snackbar: SnackbarService,
    private transferPointManService: TransferPointService,

  ) {
    const body = this.elementRef.nativeElement.closest("body");
    this.routerObj = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
        // logic for select active menu in dropdown
        const role = ["ROLE_ADMIN", "ROLE_CLERK"];
        const currenturl = event.url.split("?")[0];
        const firstString = currenturl.split("/").slice(1)[0];

        if (role.indexOf(firstString) !== -1) {
          this.level1Menu = event.url.split("/")[2];
          this.level2Menu = event.url.split("/")[3];
        } else {
          this.level1Menu = event.url.split("/")[1];
          this.level2Menu = event.url.split("/")[2];
        }

        // close sidebar on mobile screen after menu select
        this.renderer.removeClass(this.document.body, "overlay-open");
      }
    });

  }

  @HostListener("window:resize", ["$event"])
  windowResizecall(event) {
    this.setMenuHeight();
    this.checkStatuForResize(false);
  }

  @HostListener("document:mousedown", ["$event"])
  onGlobalClick(event): void {
    if (!this.elementRef.nativeElement.contains(event.target)) {
      this.renderer.removeClass(this.document.body, "overlay-open");
    }
  }

  callLevel1Toggle(event: any, element: any) {
    if (element === this.level1Menu) {
      this.level1Menu = "0";
    } else {
      this.level1Menu = element;
    }
    const hasClass = event.target.classList.contains("toggled");
    if (hasClass) {
      this.renderer.removeClass(event.target, "toggled");
    } else {
      this.renderer.addClass(event.target, "toggled");
    }
  }

  callLevel2Toggle(event: any, element: any) {
    if (element === this.level2Menu) {
      this.level2Menu = "0";
    } else {
      this.level2Menu = element;
    }
  }

  callLevel3Toggle(event: any, element: any) {
    if (element === this.level3Menu) {
      this.level3Menu = "0";
    } else {
      this.level3Menu = element;
    }
  }

  // /**
  //  * canView - verifies whether a user has the privilege to view a certain link
  //  * @Param route: the route being requested
  //  * @Return: true if the user can access false if otherwise
  //  */
  // canViewB(route: RouteInfo): boolean {
  //   const router_privileges = route.privileges;
  //   const user_privileges: string[] = this.currentUser.roles[0].accessRights.map((Privilege) => Privilege.accessRights);
  //   const routeSubsidiaries: string[] = route.subsidiary
  //   for (let country of this.received_Subsidiary) {
  //     const countryFound = routeSubsidiaries.find(sub => sub == country)
  //   //  console.log("FOundCountry:::", countryFound);

  //     if (!!countryFound) {
  //       for (let privilege of router_privileges) {
  //         const privilege_found = user_privileges.find(priv => priv == privilege);
  //         if (!!privilege_found)
  //           return true;
  //       }
  //       return false;
  //       this.snackbar.showNotification("snackbar-danger", "You do not have the rights to access this resource!!")

  //     }
  //   }
  // }

  // canView(route: RouteInfo): boolean {
  //   const router_privileges = route.privileges;
  //   const user_privileges: string[] = this.currentUser.roles[0].accessRights.map((Privilege) => Privilege.accessRights);
  //   const routeSubsidiaries: string[] = route.subsidiary;
    
  //   const hasMatch = this.hasMatchingCountry(this.received_Subsidiary, routeSubsidiaries);
  //   if (hasMatch) {
  //     for (let privilege of router_privileges) {
  //       const privilege_found = user_privileges.find(priv => priv == privilege);
  //       if (!!privilege_found)
  //         return true;
  //     }
  //   } else {
  //     // this.snackbar.showNotification("snackbar-danger", "You do not have the rights to access this resource!!")
  //   }
  //   return false;


  // }



  /**
 * canView - simplified to always return true, removing privilege checks
 * @Param route: the route being requested
 * @Return: always returns true
 */
canView(route: RouteInfo): boolean {
  return true; // Simply return true to show all items
}

// You can also remove or comment out these methods as they're no longer needed:
// canViewB(route: RouteInfo): boolean { ... }
// hasMatchingCountry(...): boolean { ... }


  hasMatchingCountry(received_Subsidiary: string, routeSubsidiaries: string[]): boolean {
    const countryToMatch = received_Subsidiary;
     for (let subsidiary of routeSubsidiaries) {
      const sub_found = routeSubsidiaries.find(sub => sub == subsidiary);
      if (countryToMatch == sub_found){
        return true;
      }
       
    }
    return false;
  }


  // ngOnInit() {
  //   this.currentUser = this.tokenStorageService.getUser();
  //   const getReceivedSubsidiary = () => {
  //     const cookieValue = getCookie('selected_Subsidiary');
  //     return JSON.parse(cookieValue) || null;
  //   };
  //   this.received_Subsidiary = getReceivedSubsidiary();

  //   if (this.currentUser) {
  //     let userRole = this.currentUser.roles[0].name;
  //     this.userFullName = this.currentUser.username;
  //     this.userImg = "assets/images/logo1.png";

  //     this.sidebarItems = ROUTES.filter((x) => this.canView(x));
  //   }
  //   this.initLeftSidebar();
  //   this.bodyTag = this.document.body;

  //   //printing everything in the local storage:
  //   for (const key of Object.keys(localStorage)) {
  //     const value = localStorage.getItem(key);
  //   }

  // }

ngOnInit() {
  this.currentUser = this.tokenStorageService.getUser();
      this.dashboardPage = "home/dashboard-home";

  
  // Removed subsidiary cookie check - no longer needed
  // const getReceivedSubsidiary = () => {
  //   const cookieValue = getCookie('selected_Subsidiary');
  //   return JSON.parse(cookieValue) || null;
  // };
  // this.received_Subsidiary = getReceivedSubsidiary();
  
  if (this.currentUser) {
    let userRole = this.currentUser.roles[0].name;
    this.userFullName = this.currentUser.username;
    this.userImg = "assets/images/logo1.png";
    
    // Show all routes without filtering
    this.sidebarItems = ROUTES;
  }
  
  this.initLeftSidebar();
  this.bodyTag = this.document.body;
}



  ngOnDestroy() {
    this.routerObj.unsubscribe();
  }

  initLeftSidebar() {
    const _this = this;
    // Set menu height
    _this.setMenuHeight();
    _this.checkStatuForResize(true);
  }

  setMenuHeight() {
    this.innerHeight = window.innerHeight;
    const height = this.innerHeight - this.headerHeight;
    this.listMaxHeight = height + "";
    this.listMaxWidth = "500px";
  }

  isOpen() {
    return this.bodyTag.classList.contains("overlay-open");
  }

  checkStatuForResize(firstTime) {
    if (window.innerWidth < 1170) {
      this.renderer.addClass(this.document.body, "ls-closed");
    } else {
      this.renderer.removeClass(this.document.body, "ls-closed");
    }
  }

  mouseHover(e) {
    const body = this.elementRef.nativeElement.closest("body");
    if (body.classList.contains("submenu-closed")) {
      this.renderer.addClass(this.document.body, "side-closed-hover");
      this.renderer.removeClass(this.document.body, "submenu-closed");
    }
  }

  mouseOut(e) {
    const body = this.elementRef.nativeElement.closest("body");
    if (body.classList.contains("side-closed-hover")) {
      this.renderer.removeClass(this.document.body, "side-closed-hover");
      this.renderer.addClass(this.document.body, "submenu-closed");
    }
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(["/authentication/signin"]);
    
  }


  
  downloadUserGuide(): void {
    // Implement your user guide download logic here
    console.log('Downloading user guide...');
    
    // Example implementation:
    // const link = document.createElement('a');
    // link.href = 'assets/documents/user-guide.pdf';
    // link.download = 'User-Guide.pdf';
    // link.click();
    
    // Or if you have a service:
    // this.fileService.downloadUserGuide().subscribe(blob => {
    //   const url = window.URL.createObjectURL(blob);
    //   const link = document.createElement('a');
    //   link.href = url;
    //   link.download = 'User-Guide.pdf';
    //   link.click();
    //   window.URL.revokeObjectURL(url);
    // });
  }

  downloadTechnicalGuide(): void {
    // Implement your technical guide download logic here
    console.log('Downloading technical guide...');
    
    // Example implementation:
    // const link = document.createElement('a');
    // link.href = 'assets/documents/technical-documentation.pdf';
    // link.download = 'Technical-Documentation.pdf';
    // link.click();
    
    // Or if you have a service:
    // this.fileService.downloadTechnicalGuide().subscribe(blob => {
    //   const url = window.URL.createObjectURL(blob);
    //   const link = document.createElement('a');
    //   link.href = url;
    //   link.download = 'Technical-Documentation.pdf';
    //   link.click();
    //   window.URL.revokeObjectURL(url);
    // });
  }


  backToDashboard() {
    this.router.navigate(["/recon-dashboard/home"]);
  }
}