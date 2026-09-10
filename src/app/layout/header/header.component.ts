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
import { NotificationService } from "src/app/core/service/notification.service";
import { Notification } from "src/app/core/models/notification.model";
import { NotificationToastService } from "src/app/data/services/notification-toast.service";
import { TourService } from "src/app/core/service/tour.service";
import { CONFIG_TOUR_STEPS } from "src/app/core/config/config-tour-steps";
import { SidebarStateService } from "src/app/core/service/sidebar-state.service";
import { ThemeService } from "src/app/core/service/theme.service";

const document: any = window.document;

@Component({
  selector: "app-header",
  templateUrl: "./header.component.html",
  styleUrls: ["./header.component.scss"],
  standalone: false,
})
export class HeaderComponent
  extends UnsubscribeOnDestroyAdapter
  implements OnInit, AfterViewInit, OnDestroy
{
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

  isNotifOpen: boolean = false;
  notifTab: 'all' | 'unread' = 'all';
  notifications: Notification[] = [];
  unreadCount: number = 0;
  selectedNotification: Notification | null = null;

  // Profile dropdown
  isProfileMenuOpen: boolean = false;
  currentUserId: number | null = null;

  listLang = [
    { lang: "en", text: "English", short: "EN" },
    { lang: "fr", text: "French", short: "FR" },
  ];

  constructor(
    @Inject(DOCUMENT) private document: Document,
    private renderer: Renderer2,
    public elementRef: ElementRef,
    private configService: ConfigService,
    private authService: AuthService,
    private router: Router,
    public languageService: LanguageService,
    private tokenStorage: TokenStorageService,
    public notificationService: NotificationService,
    public notificationToast: NotificationToastService,
    private tourService: TourService,
    public sidebarStateService: SidebarStateService,
    public themeService: ThemeService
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

    this.config = this.configService.configData;

    // Single source of truth: whatever was saved via tokenStorage.saveUser() at OTP success
    const currentUser = this.tokenStorage.getUser();
    this.firstName = currentUser.firstName;
    this.lastName = currentUser.lastName;
    this.email = currentUser.email;
    this.currentUserId = currentUser.id ?? null;

    this.userImg = "assets/images/user/profile_img.png";

    this.homePage = "admin/dashboard";
    this.dashboardPage = "home/dashboard-home";

    this.notificationService.loadInitial();

    this.subs.sink = this.notificationService.notifications.subscribe(list => {
      this.notifications = list;
      this.unreadCount = this.notificationService.unreadCount;
    });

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
  }

  checkIfHomePage(url: string): void {
    this.isReconDashboardHome =
      url === "/" || url === "/home" || url.includes("/recon-dashboard/home");
  }

  checkIfCurrentPageIsHome(url: string): void {
    this.isHomePage = url === "/recon-dashboard/home" || url.endsWith("/home");
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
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

  callSidemenuCollapse() {
    this.sidebarStateService.toggle();
  }

  toggleNavbar(): void {
    this.isNavbarCollapsed = !this.isNavbarCollapsed;
  }

  logout(): void {
    this.notificationService.disconnect();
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

  openDetail(n: Notification): void {
    this.notificationService.markRead(n.id);
    this.notificationService.getById(n.id).subscribe({
      next: detail => { this.selectedNotification = detail; },
      error: () => { this.selectedNotification = n; }
    });
  }

  closeDetail(): void {
    this.selectedNotification = null;
  }

  toggleNotificationSound(): void {
    if (this.notificationToast.isSoundEnabled) {
      // Disable sound
      this.notificationToast.disableSound();
      // Update the service's internal state to reflect the change
      // Note: The service reads from localStorage each time, so we just need to update localStorage
    } else {
      // Enable sound
      this.notificationToast.enableSound();
      // Test the sound to confirm it works
      this.notificationToast.playSound();
    }
  }

  closePanel(): void {
    this.isNotifOpen = false;
    this.selectedNotification = null;
  }

  toggleNotifications(): void {
    if (this.isNotifOpen) {
      this.closePanel();
    } else {
      this.isNotifOpen = true;
      this.isProfileMenuOpen = false;
      this.notificationService.connect();
    }
  }

  // ---- Profile dropdown ----

  toggleProfileMenu(): void {
    this.isProfileMenuOpen = !this.isProfileMenuOpen;
    if (this.isProfileMenuOpen) {
      this.isNotifOpen = false;
    }
  }

  closeProfileMenu(): void {
    this.isProfileMenuOpen = false;
  }

  viewProfile(): void {
    this.closeProfileMenu();
    if (this.currentUserId != null) {
      this.router.navigate(['/admin/user-accounts/view-account', this.currentUserId]);
    } else {
      console.warn('No user id in session — cannot navigate to profile.');
    }
  }

  downloadUserGuide(): void {
    this.closeProfileMenu();
    const link = document.createElement('a');
    link.href = 'assets/docs/user-Manual.pdf';
    link.download = 'user-Manual.pdf';
    link.click();
  }

  startConfigTour(): void {
    this.closeProfileMenu();

    // Emit reset request through tour service (sidebar subscribes to this)
    this.tourService.requestTourReset();

    // Small delay to ensure sidebar reset completes before tour starts
    setTimeout(() => {
      this.tourService.start(CONFIG_TOUR_STEPS);
    }, 100);
  }

  private attachDocClickListener(): void {}
  private removeDocClickListener(): void {}

  resolveRoute(n: Notification | null): string | null {
    if (!n?.navigation) return null;
    const nav = n.navigation.toUpperCase();
    const id = n.entityId;
    console.log('entityId', id);
    if (nav.includes('USER'))           return id ? `/admin/user-accounts/view-account/${id}` : '/admin/user-accounts/all';
    if (nav.includes('ROLE'))           return id ? `/admin/roles/view-role/${id}` : '/admin/roles/view';
    if (nav.includes('POLICY'))         return id ? `/admin/access-policies/view/${id}` : '/admin/access-policies';
    if (nav.includes('ROLLBACK'))       return '/users/rollback';
    if (nav.includes('MANUAL_MATCH'))   return '/users/manual-triggers';
    if (nav.includes('GL_MAINTENANCE')) return '/admin/configurations/gl-maintenance';
    if (nav.includes('STATUS_CLASS'))   return '/admin/configurations/recon-status/status-classification';
    if (nav.includes('RECONCILIATION')) return '/users/reconciliation-dashboard';
    return null;
  }

  navigateTo(route: string): void {
    this.closePanel();
    this.router.navigate([route]);
  }

  ngOnDestroy() {
    super.ngOnDestroy();
  }
}
