import { DOCUMENT } from "@angular/common";
import {
  Component,
  Inject,
  ElementRef,
  OnInit,
  Renderer2,
  AfterViewInit,
  OnDestroy,
} from "@angular/core";
import { Router, NavigationEnd } from "@angular/router";
import { ConfigService } from "src/app/config/config.service";
import { AuthService } from "src/app/core/service/auth.service";
import { LanguageService } from "src/app/core/service/language.service";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { UnsubscribeOnDestroyAdapter } from "src/app/shared/UnsubscribeOnDestroyAdapter";
import { getCookie } from "../recon-main-dashboard/recon-main-dashboard/globalFxn";
import { filter } from "rxjs/operators";

const document: any = window.document;

@Component({
    selector: "app-header",
    templateUrl: "./header.component.html",
    styleUrls: ["./header.component.scss"],
    standalone: false
})
export class HeaderComponent
  extends UnsubscribeOnDestroyAdapter
  implements OnInit, AfterViewInit, OnDestroy {
  public config: any = {};
  userImg: string;
  homePage: string;
  dashboardPage: string;
  isNavbarCollapsed = false; // CHANGED: false instead of true
  showLanguageSwitcher: boolean = false;
  isFullscreen: boolean = false;
  shortCode: string;
  subsidiary: any;
  flagvalue;
  countryName;
  langStoreValue: string;
  defaultFlag: string;
  isOpenSidebar: boolean;
  firstName: string;
  lastName: string;
  isHomePage: boolean = false; // ADDED: This was missing
  isReconDashboardHome: boolean = false;

  constructor(
    @Inject(DOCUMENT) private document: Document,
    private renderer: Renderer2,
    public elementRef: ElementRef,
    private configService: ConfigService,
    private authService: AuthService,
    private router: Router,
    public languageService: LanguageService,
    private tokenStorage: TokenStorageService
  ) {
    super();
  }

  listLang = [
    { text: "English", short: "EN", lang: "en" },
    { text: "French", short: "FR", lang: "fr" },
  ];

  notifications: any[] = [
    {
      message: "Please check your mail",
      time: "14 mins ago",
      icon: "mail",
      color: "nfc-green",
      status: "msg-unread",
    },
    {
      message: "New Employee Added..",
      time: "22 mins ago",
      icon: "person_add",
      color: "nfc-blue",
      status: "msg-read",
    },
    {
      message: "Your leave is approved!! ",
      time: "3 hours ago",
      icon: "event_available",
      color: "nfc-orange",
      status: "msg-read",
    },
    {
      message: "Lets break for lunch...",
      time: "5 hours ago",
      icon: "lunch_dining",
      color: "nfc-blue",
      status: "msg-read",
    },
    {
      message: "Employee report generated",
      time: "14 mins ago",
      icon: "description",
      color: "nfc-green",
      status: "msg-read",
    },
    {
      message: "Please check your mail",
      time: "22 mins ago",
      icon: "mail",
      color: "nfc-red",
      status: "msg-read",
    },
    {
      message: "Salary credited...",
      time: "3 hours ago",
      icon: "paid",
      color: "nfc-purple",
      status: "msg-read",
    },
  ];

  ngOnInit() {
    // Subscribe to router events to detect home page
    this.subs.sink = this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        this.checkIfHomePage(event.url);
        this.checkIfCurrentPageIsHome(event.url); // ADDED: Check for active home page
      });

    // Initial check
    this.checkIfHomePage(this.router.url);
    this.checkIfCurrentPageIsHome(this.router.url); // ADDED: Initial home page check

    // Fetching the subsidiary for dynamic display
    const getReceivedSubsidiary = () => {
      const cookieValue = getCookie('selected_Subsidiary');
      return JSON.parse(cookieValue) || null;
    };
    this.subsidiary = getReceivedSubsidiary();
    this.showLanguageSwitcher = this.subsidiary === 'DRC';

    this.config = this.configService.configData;
    const userRole = this.tokenStorage.getUser().roles[0];
    this.firstName = this.tokenStorage.getUser().firstName;
    this.lastName = this.tokenStorage.getUser().lastName;
    this.userImg = "assets/images/user/profile_img.png";

    this.homePage = "admin/dashboard";
    this.dashboardPage = "home/dashboard-home";

    // if (userRole === "ROLE_ADMIN") {
    //   this.homePage = "admin/dashboard";
    // } else if (userRole === "ROLE_USER") {
    //   this.homePage = "user/dashboard";
    // } else {
    //   // 404?
    //   this.homePage = "page-not-found";
    // }

    this.langStoreValue = sessionStorage.getItem("lang");
    const val = this.listLang.find((x) => x.lang === this.langStoreValue);

    if (val) {
      this.countryName = val.text;
      this.shortCode = val.short;
    } else {
      this.countryName = "English";
      this.shortCode = "EN";
    }
  }

  ngAfterViewInit() {
    // set theme on startup
    if (sessionStorage.getItem("theme")) {
      this.renderer.removeClass(this.document.body, this.config.layout.variant);
      this.renderer.addClass(this.document.body, sessionStorage.getItem("theme"));
    } else {
      this.renderer.addClass(this.document.body, this.config.layout.variant);
    }

    if (sessionStorage.getItem("menuOption")) {
      this.renderer.addClass(
        this.document.body,
        sessionStorage.getItem("menuOption")
      );
    } else {
      this.renderer.addClass(
        this.document.body,
        "menu_" + this.config.layout.sidebar.backgroundColor
      );
    }

    if (sessionStorage.getItem("choose_logoheader")) {
      this.renderer.addClass(
        this.document.body,
        sessionStorage.getItem("choose_logoheader")
      );
    } else {
      this.renderer.addClass(
        this.document.body,
        "logo-" + this.config.layout.logo_bg_color
      );
    }

    if (sessionStorage.getItem("sidebar_status")) {
      if (sessionStorage.getItem("sidebar_status") === "close") {
        this.renderer.addClass(this.document.body, "side-closed");
        this.renderer.addClass(this.document.body, "submenu-closed");
      } else {
        this.renderer.removeClass(this.document.body, "side-closed");
        this.renderer.removeClass(this.document.body, "submenu-closed");
      }
    } else {
      if (this.config.layout.sidebar.collapsed === true) {
        this.renderer.addClass(this.document.body, "side-closed");
        this.renderer.addClass(this.document.body, "submenu-closed");
      }
    }
  }

  checkIfHomePage(url: string): void {
    this.isReconDashboardHome = url === '/' || url === '/home' || url.includes('/recon-dashboard/home');
  }

  // ADDED: Method to check if current page is home for active styling
  checkIfCurrentPageIsHome(url: string): void {
    this.isHomePage = url === '/recon-dashboard/home' || url.endsWith('/home');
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

  callFullscreen() {
    if (
      !document.fullscreenElement &&
      !document.mozFullScreenElement &&
      !document.webkitFullscreenElement &&
      !document.msFullscreenElement
    ) {
      this.isFullscreen = true;
      if (document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen();
      } else if (document.documentElement.msRequestFullscreen) {
        document.documentElement.msRequestFullscreen();
      } else if (document.documentElement.mozRequestFullScreen) {
        document.documentElement.mozRequestFullScreen();
      } else if (document.documentElement.webkitRequestFullscreen) {
        document.documentElement.webkitRequestFullscreen();
      }
    } else {
      this.isFullscreen = false;
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      } else if (document.mozCancelFullScreen) {
        document.mozCancelFullScreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    }
  }

  setLanguage(text: string, lang: string, short: string) {
    this.countryName = text;
    this.shortCode = short;
    this.langStoreValue = lang;
    this.languageService.setLanguage(lang);
    sessionStorage.setItem("lang", lang); // persist selection
  }

  mobileMenuSidebarOpen(event: any, className: string) {
    const hasClass = event.target.classList.contains(className);
    if (hasClass) {
      this.renderer.removeClass(this.document.body, className);
    } else {
      this.renderer.addClass(this.document.body, className);
    }
  }

  callSidemenuCollapse() {
    const hasClass = this.document.body.classList.contains("side-closed");
    if (hasClass) {
      this.renderer.removeClass(this.document.body, "side-closed");
      this.renderer.removeClass(this.document.body, "submenu-closed");
    } else {
      this.renderer.addClass(this.document.body, "side-closed");
      this.renderer.addClass(this.document.body, "submenu-closed");
    }
  }

  // ADDED: Additional toggle method for navbar
  toggleNavbar(): void {
    this.isNavbarCollapsed = !this.isNavbarCollapsed;
  }

  logout(): void {
    this.authService.logout();
    this.router.navigate(["/authentication/signin"]);
  }

  toSettings() {
    this.router.navigate(["/admin/users/settings"]);
  }

  backToDashboard() {
    this.showLanguageSwitcher = false; // hide language dropdown
    this.router.navigate(["/recon-dashboard/home"]);
  }

  toProfile() {
    this.router.navigate(["/change-password"]);
  }

  ngOnDestroy() {
    // UnsubscribeOnDestroyAdapter will handle the cleanup automatically
    super.ngOnDestroy();
  }
}