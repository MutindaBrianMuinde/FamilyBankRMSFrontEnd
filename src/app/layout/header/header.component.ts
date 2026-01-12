import { DOCUMENT } from "@angular/common";
import {
  Component,
  Inject,
  ElementRef,
  OnInit,
  Renderer2,
  AfterViewInit,
  OnDestroy,
  ViewChild,
} from "@angular/core";
import { Router, NavigationEnd } from "@angular/router";
import { ConfigService } from "src/app/config/config.service";
import { AuthService } from "src/app/core/service/auth.service";
import { LanguageService } from "src/app/core/service/language.service";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { UnsubscribeOnDestroyAdapter } from "src/app/shared/UnsubscribeOnDestroyAdapter";
import { getCookie } from "../recon-main-dashboard/recon-main-dashboard/globalFxn";
import { filter } from "rxjs/operators";
import { SidebarComponent } from "../sidebar/sidebar.component";
import { SubsidiaryOption } from "src/app/core/models/country.model";
import { CountryService } from "src/app/shared/services/country-service/country.service";

const document: any = window.document;

@Component({
  selector: "app-header",
  templateUrl: "./header.component.html",
  styleUrls: ["./header.component.scss"],
  standalone: false,
})
export class HeaderComponent
  extends UnsubscribeOnDestroyAdapter
  implements OnInit, AfterViewInit, OnDestroy {
  public config: any = {};
  userImg: string;
  homePage: string;
  dashboardPage: string;
  isNavbarCollapsed = false;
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
  email: string;
  isHomePage: boolean = false;
  isReconDashboardHome: boolean = false;
  listLang = [
    { lang: "en", text: "English", short: "EN" },
    { lang: "fr", text: "French", short: "FR" },
  ];

  //Replace with = tokenStorage.getUser().subsidiaries in future, in the ngOnInit
  userSubsidiaries: string[] = ["KENYA", "UGANDA", "RWANDA", "TANZANIA"]
  subsidiaries: SubsidiaryOption[] = [];
  selectedSubsidiary!: SubsidiaryOption;

  @ViewChild('sidebar') sidebar!: SidebarComponent;

  constructor(
    @Inject(DOCUMENT) private document: Document,
    private renderer: Renderer2,
    public elementRef: ElementRef,
    private configService: ConfigService,
    private authService: AuthService,
    private router: Router,
    public languageService: LanguageService,
    private tokenStorage: TokenStorageService,
    private countryService: CountryService
  ) {
    super();
  }

  ngOnInit() {
    this.subs.sink = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        this.checkIfHomePage(event.url);
        this.checkIfCurrentPageIsHome(event.url);
      });

    this.checkIfHomePage(this.router.url);
    this.checkIfCurrentPageIsHome(this.router.url);

    const getReceivedSubsidiary = () => {
      const cookieValue = getCookie("selected_Subsidiary");
      return JSON.parse(cookieValue) || null;
    };
    this.subsidiary = getReceivedSubsidiary();
    this.showLanguageSwitcher = this.subsidiary === "DRC";

    this.config = this.configService.configData;
    //userSubsidiaries = this.tokenStorage.getUser().subsidiaries
    const userRole = this.tokenStorage.getUser().roles[0];
    this.firstName = this.tokenStorage.getUser().firstName;
    this.lastName = this.tokenStorage.getUser().lastName;
    this.email = this.tokenStorage.getUser().email;
    this.userImg = "assets/images/user/profile_img.png";

    this.homePage = "admin/dashboard";
    this.dashboardPage = "home/dashboard-home";

    this.langStoreValue = sessionStorage.getItem("lang");
    const val = this.listLang.find((x) => x.lang === this.langStoreValue);

    if (val) {
      this.countryName = val.text;
      this.shortCode = val.short;
    } else {
      this.countryName = "English";
      this.shortCode = "EN";
    }

     this.countryService.loadCountries().subscribe(() => {
      this.buildSubsidiaries();
    });
  }

  ngAfterViewInit() {
    if (sessionStorage.getItem("theme")) {
      this.renderer.removeClass(this.document.body, this.config.layout.variant);
      this.renderer.addClass(
        this.document.body,
        sessionStorage.getItem("theme")
      );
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
    this.isReconDashboardHome =
      url === "/" || url === "/home" || url.includes("/recon-dashboard/home");
  }

  checkIfCurrentPageIsHome(url: string): void {
    this.isHomePage = url === "/recon-dashboard/home" || url.endsWith("/home");
  }

  downloadUserGuide(): void {
    console.log("Downloading user guide...");
  }

  downloadTechnicalGuide(): void {
    console.log("Downloading technical guide...");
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
    sessionStorage.setItem("lang", lang);
  }

  mobileMenuSidebarOpen(event: any, className: string) {
    const hasClass = event.target.classList.contains(className);
    if (hasClass) {
      this.renderer.removeClass(this.document.body, className);
    } else {
      this.renderer.addClass(this.document.body, className);
    }
  }

  // Updated method to toggle sidebar using the sidebar component's method
  callSidemenuCollapse() {
    if (this.sidebar) {
      this.sidebar.toggleSidebar();
    }
  }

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
    this.showLanguageSwitcher = false;
    this.router.navigate(["/recon-dashboard/home"]);
  }

  toProfile() {
    this.router.navigate(["/change-password"]);
  }

  ngOnDestroy() {
    super.ngOnDestroy();
  }


  // Subsidiary Helper Methods
  //Remap subsidiaries to include flag paths
  private buildSubsidiaries() {
    this.subsidiaries = this.userSubsidiaries.map(name => ({
      name,
      flag:
        this.countryService.getFlagByCountryName(name) ??
        'assets/flags/default.svg'
    }));
    this.selectedSubsidiary = this.subsidiaries[0];
  }

  //When user switches subsidiaries, update all components that have subscribed to the country service 
  onSubsidiaryChange(value: SubsidiaryOption) {
    console.log("Selected Subsidiary:", value);
    this.countryService.saveSelectedSubsidiary(value.name);
  }
}