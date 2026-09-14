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
import { Subscription } from "rxjs";
import { ROUTES } from "./sidebar-items";
import { AuthService } from "src/app/core/service/auth.service";
import { SharedModule } from "../../shared/shared.module";
import { TokenStorageService } from "src/app/core/service/token-storage.service";
import { RouteInfo } from "./sidebar.metadata";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { TransferPointService } from "src/app/shared/services/transfer-point.service";
import { getCookie } from "../recon-main-dashboard/recon-main-dashboard/globalFxn";
import { AccessControlService } from "src/app/data/services/_AccessControlService.service";
import { Inactivity } from "src/app/authservices/inactivity-service/inactivity";
import { TourService } from "src/app/core/service/tour.service";
import { SidebarStateService } from "src/app/core/service/sidebar-state.service";

@Component({
  selector: "app-sidebar",
  templateUrl: "./sidebar.component.html",
  styleUrls: ["./sidebar.component.scss"],
  standalone: false,
})
export class SidebarComponent implements OnInit, OnDestroy {
  public sidebarItems: RouteInfo[];
  public filteredSidebarItems: RouteInfo[] = [];
  level1Menu = "";
  level2Menu = "";
  level3Menu = "";
  sidebarSearchTerm = "";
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
  window = window;

  currentUser: any;
  exported_Route: RouteInfo;
  received_Subsidiary: string;
  dashboardPage: string;

  private tourExpandSub: Subscription;
  private tourResetSub: Subscription;
  private accessSub: Subscription;

  // Use getter/setter to sync with SidebarStateService
  get isSidebarCollapsed(): boolean {
    return this.sidebarStateService.isCollapsed;
  }
  set isSidebarCollapsed(value: boolean) {
    this.sidebarStateService.setCollapsed(value);
  }
  constructor(
    @Inject(DOCUMENT) private document: Document,
    private renderer: Renderer2,
    public elementRef: ElementRef,
    private authService: AuthService,
    private router: Router,
    private tokenStorageService: TokenStorageService,
    private accessControlService: AccessControlService,
    private inactivityService: Inactivity,
    private snackbar: NotificationToastService,
    private transferPointManService: TransferPointService,
    private tourService: TourService,
    public sidebarStateService: SidebarStateService
  ) {
    const body = this.elementRef.nativeElement.closest("body");
    this.routerObj = this.router.events.subscribe((event) => {
      if (event instanceof NavigationEnd) {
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

        if (window.innerWidth < 1024) {
          this.sidebarStateService.setMode('hidden');
        }
        // Close any open fly-out on navigation
        this.closeFlyout();
        this.closeLeafTooltip();

        this.renderer.removeClass(this.document.body, "overlay-open");
      }
    });
  }

  ngAfterViewInit() {
    const sidebarNav = this.elementRef.nativeElement.querySelector(".sidebar-scroll");
    let scrollTimeout: any;

    if (sidebarNav) {
      sidebarNav.addEventListener("scroll", () => {
        sidebarNav.classList.add("scrolling");

        clearTimeout(scrollTimeout);
        scrollTimeout = setTimeout(() => {
          sidebarNav.classList.remove("scrolling");
        }, 800);
      });
    }
  }

  trackByItem = (_: number, item: RouteInfo) => item.moduleName ?? item.path ?? item.title;

  @HostListener('window:resize')
  onResize() {
    const isDesktop = window.innerWidth >= 1024;
    if (!isDesktop) {
      // Collapse to drawer on small screens
      this.sidebarStateService.setMode('hidden');
    } else if (this.sidebarStateService.mode === 'hidden') {
      // Crossing back to desktop: restore sidebar (default to expanded)
      this.sidebarStateService.setMode('expanded');
    }
    // If already expanded or icon on desktop, leave the user's chosen state alone
  }

  @HostListener("document:mousedown", ["$event"])
  onGlobalClick(event): void {
    // On mobile, clicking outside collapses to hidden
    if (
      this.sidebarStateService.mode !== 'hidden' &&
      window.innerWidth < 1024 &&
      !this.elementRef.nativeElement.contains(event.target)
    ) {
      const header = this.document.querySelector('app-header');
      if (!header?.contains(event.target)) {
        this.sidebarStateService.setMode('hidden');
      }
    }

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

  canView(route: RouteInfo): boolean {
    return true;
  }

  hasMatchingCountry(received_Subsidiary: string, routeSubsidiaries: string[]): boolean {
    const countryToMatch = received_Subsidiary;
    for (let subsidiary of routeSubsidiaries) {
      const sub_found = routeSubsidiaries.find((sub) => sub == subsidiary);
      if (countryToMatch == sub_found) {
        return true;
      }
    }
    return false;
  }

  ngOnInit() {
    this.currentUser = this.tokenStorageService.getUser();

    if (this.currentUser) {
      let userRole = this.currentUser.roles?.name;
      this.userFullName = this.currentUser.username;
      this.userImg = "assets/images/logo1.png";
      // this.sidebarItems = this.filterSidebarMenus(ROUTES);
      // this.filteredSidebarItems = [...this.sidebarItems];

      this.accessSub = this.accessControlService.accessChanged$.subscribe(() => {
        console.log("AccessControlService: accessChanged$ emitted, updating sidebar items...");
        this.sidebarItems = this.filterSidebarMenus(ROUTES);
        //re-apply any active search so the view stays consistent
        this.filteredSidebarItems = this.filterSidebarItemsBySearch(this.sidebarItems, this.sidebarSearchTerm);
      })
    }

    this.bodyTag = this.document.body;
    this.initLeftSidebar();
    this.initializeSidebarState();

    this.tourExpandSub = this.tourService.expandRequest$.subscribe(({ level1, level2 }) => {
      // First collapse everything to reset state
      this.level1Menu = "0";
      this.level2Menu = "0";

      // Use setTimeout to let Angular render the collapsed state first
      setTimeout(() => {
        this.level1Menu = level1 ?? "0";

        // If level2 is needed, wait for level1 to expand first
        if (level2) {
          setTimeout(() => {
            this.level2Menu = level2;
          }, 50);
        }
      }, 50);
    });

    // Subscribe to tour reset requests
    this.tourResetSub = this.tourService.resetRequest$.subscribe(() => {
      this.resetForTour();
    });
  }

  filterSidebarMenus(menus: any[]): any[] {
    const filterItems = (items: any[]): any[] => {
      return items.reduce((acc: any[], item: any) => {
        const children = item.submenu ?? item.subMenus;

        if (Array.isArray(children) && children.length > 0) {
          const filteredChildren = filterItems(children);
          if (filteredChildren.length > 0) {
            const newItem = { ...item };
            if (item.hasOwnProperty('submenu')) {
              newItem.submenu = filteredChildren;
            } else if (item.hasOwnProperty('subMenus')) {
              newItem.subMenus = filteredChildren;
            } else {
              newItem.submenu = filteredChildren;
            }
            acc.push(newItem);
          }
          return acc;
        }

        const hasAccess =
          !item.permissions?.length || this.accessControlService.canTakeAction(item.permissions);

        if (hasAccess) acc.push(item);
        return acc;
      }, []);
    };

    return filterItems(menus);
  }

  onSidebarSearch(term: string): void {
    this.sidebarSearchTerm = String(term || "").trim();
    this.filteredSidebarItems = this.filterSidebarItemsBySearch(this.sidebarItems, this.sidebarSearchTerm);
  }

  clearSidebarSearch(): void {
    this.onSidebarSearch("");
  }

  isSearchActive(): boolean {
    return this.sidebarSearchTerm.length > 0;
  }

  hasChildren(route?: RouteInfo): boolean {
    return Array.isArray(route?.submenu) && route!.submenu!.length > 0;
  }

  isLevel1Expanded(route: RouteInfo): boolean {
    return this.isSearchActive() || this.level1Menu === route.moduleName;
  }

  isLevel2Expanded(route: RouteInfo): boolean {
    return this.isSearchActive() || this.level2Menu === route.moduleName;
  }

  private filterSidebarItemsBySearch(items: RouteInfo[], term: string): RouteInfo[] {
    if (!term) {
      return [...items];
    }

    const normalizedTerm = term.toLowerCase();
    const results: RouteInfo[] = [];
    let pendingGroup: RouteInfo | null = null;

    for (const item of items) {
      if (item.groupTitle) {
        pendingGroup = item;
        continue;
      }

      const matchedItem = this.filterRouteItemBySearch(item, normalizedTerm);
      if (!matchedItem) {
        continue;
      }

      if (pendingGroup) {
        results.push(pendingGroup);
        pendingGroup = null;
      }

      results.push(matchedItem);
    }

    return results;
  }

  private filterRouteItemBySearch(item: RouteInfo, normalizedTerm: string): RouteInfo | null {
    const title = (item.title || "").toLowerCase();
    const moduleName = (item.moduleName || "").toLowerCase();
    const path = (item.path || "").toLowerCase();
    const directMatch = title.includes(normalizedTerm)
      || moduleName.includes(normalizedTerm)
      || path.includes(normalizedTerm);

    const children = Array.isArray(item.submenu) ? item.submenu : [];
    const filteredChildren = children
      .map((child) => this.filterRouteItemBySearch(child, normalizedTerm))
      .filter((child): child is RouteInfo => !!child);

    if (directMatch || filteredChildren.length > 0) {
      return {
        ...item,
        submenu: filteredChildren.length > 0 ? filteredChildren : children,
      };
    }

    return null;
  }

  initializeSidebarState() {
    const isDesktop = window.innerWidth >= 1024;
    if (!isDesktop) {
      this.sidebarStateService.setMode('hidden');
    }
    // Desktop: respect whatever was persisted in localStorage (service loads it)
  }

  toggleSidebar() {
    const isMobile = window.innerWidth < 1024;
    this.sidebarStateService.toggle(isMobile);
  }

  resetForTour(): void {
    // Collapse all menus
    this.level1Menu = "0";
    this.level2Menu = "0";
    this.level3Menu = "0";

    // Clear any search
    this.sidebarSearchTerm = "";
    this.filteredSidebarItems = [...this.sidebarItems];

    // Scroll sidebar to top
    const sidebarNav = this.elementRef.nativeElement.querySelector('.sidebar-scroll');
    if (sidebarNav) {
      sidebarNav.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  ngOnDestroy() {
    this.routerObj.unsubscribe();
    this.tourExpandSub?.unsubscribe();
    this.tourResetSub?.unsubscribe();
    this.accessSub?.unsubscribe();
    clearTimeout(this.flyoutCloseTimer);
  }

  initLeftSidebar() {
    const _this = this;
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

  isLoggingOut = false;

  // ── Icon-mode fly-out state ───────────────────────────────────────────────
  hoveredIconItem: RouteInfo | null = null;
  flyoutTop = 0;       // px from top of viewport
  flyoutLeft = 64;     // always right-edge of icon strip (4rem = 64px)
  private flyoutCloseTimer: any = null;

  // ── Icon-mode leaf tooltip state ──────────────────────────────────────────
  hoveredLeafItem: RouteInfo | null = null;
  leafTooltipTop = 0;
  leafTooltipLeft = 72; // 64px strip + 8px gap

  openFlyout(item: RouteInfo, triggerEl: HTMLElement): void {
    clearTimeout(this.flyoutCloseTimer);
    if (!this.hasChildren(item)) { this.hoveredIconItem = null; return; }
    const rect = triggerEl.getBoundingClientRect();
    this.flyoutTop = rect.top;
    this.hoveredIconItem = item;
  }

  scheduleFlyoutClose(): void {
    this.flyoutCloseTimer = setTimeout(() => {
      this.hoveredIconItem = null;
    }, 120);
  }

  cancelFlyoutClose(): void {
    clearTimeout(this.flyoutCloseTimer);
  }

  closeFlyout(): void {
    clearTimeout(this.flyoutCloseTimer);
    this.hoveredIconItem = null;
  }

  navigateFlyout(path: string): void {
    this.closeFlyout();
    this.router.navigate([path]);
  }

  // flyout level-2 expand tracking (within the fly-out panel itself)
  flyoutLevel2: string = '';
  toggleFlyoutLevel2(moduleName: string): void {
    this.flyoutLevel2 = this.flyoutLevel2 === moduleName ? '' : moduleName;
  }

  // ── Leaf-item tooltip (fixed position, outside <aside>) ──────────────────
  openLeafTooltip(item: RouteInfo, triggerEl: HTMLElement): void {
    const rect = triggerEl.getBoundingClientRect();
    this.leafTooltipTop = rect.top + rect.height / 2;
    this.hoveredLeafItem = item;
  }

  closeLeafTooltip(): void {
    this.hoveredLeafItem = null;
  }

  logout(): void {
    if (this.isLoggingOut) return;
    this.isLoggingOut = true;
    this.inactivityService.performLogout('Manual_Logout');
  }

  downloadUserGuide(): void {
    console.log("Downloading user guide...");
  }

  downloadTechnicalGuide(): void {
    console.log("Downloading technical guide...");
  }

  backToDashboard() {
    this.router.navigate(["/recon-dashboard/home"]);
  }
}
