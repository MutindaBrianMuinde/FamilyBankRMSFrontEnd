import { Component, OnDestroy, OnInit } from "@angular/core";
import { Event, Router, NavigationStart, NavigationEnd } from "@angular/router";
import { BnNgIdleService } from "bn-ng-idle";
import { AuthService } from "./core/service/auth.service";
import md5 from "blueimp-md5"
import { distinctUntilChanged, filter, Subject, Subscription, takeUntil } from "rxjs";
import { Inactivity } from "./authservices/inactivity-service/inactivity";
import { NotificationToastService } from "./data/services/notification-toast.service";


@Component({
    selector: "app-root",
    templateUrl: "./app.component.html",
    styleUrls: ["./app.component.scss"],
    standalone: false
})
export class AppComponent implements OnInit, OnDestroy {

    currentUrl: string;
    private idleSubscription: Subscription;
    private destroy$ = new Subject<void>();
    constructor(
        public _router: Router,
    private authService: AuthService,
        private inactivityService: Inactivity,
        private notificationToast: NotificationToastService
    ) {


        const isOldTab = localStorage.getItem("id");
        if (performance.navigation.type == performance.navigation.TYPE_RELOAD) {
            console.info("This page is reloaded");
        } else if (isOldTab) {
            console.info("Multiple sessions of this site are not allowed");
        } else {
            let hash = md5(new Date().getTime().toString());
            localStorage.setItem("id", hash);
        }

        this._router.events.subscribe((routerEvent: Event) => {
            if (routerEvent instanceof NavigationStart) {
                this.currentUrl = routerEvent.url.substring(
                    routerEvent.url.lastIndexOf("/") + 1
                );
            }
            if (routerEvent instanceof NavigationEnd) {
            }
            window.scrollTo(0, 0);
        });
    }

    ngOnInit(): void {
        document.addEventListener('click', this.restoreSound);
        document.addEventListener('keydown', this.restoreSound);

        // // Validate token and start auto-refresh if valid
        // this.authService.validateToken().subscribe({
        //     next: (isValid) => {
        //         if (isValid) {
        //             console.log('Token validated, auto-refresh started');
        //         } else {
        //             console.log('Token invalid');
        //         }
        //     },
        //     error: (err) => {
        //         console.error('Token validation error:', err);
        //     }
        // });
        console.log(`[AppComponent] ngOnInit — isAuthenticated$ current value: ${this.authService.isAuthenticated$.value}`);

        this.authService.isAuthenticated$
            .pipe(
                filter((isAuthenticated): isAuthenticated is boolean => isAuthenticated !== null), //skip null
                distinctUntilChanged(), // avoid duplicate triggers
                takeUntil(this.destroy$)
            )
            .subscribe((isAuthenticated) => {
                console.log(`[AppComponent] isAuthenticated$ emitted: ${isAuthenticated}`);
                if (isAuthenticated) {
                    console.log(`[AppComponent] → calling inactivityService.start()`);
                    this.inactivityService.start();
                } else {
                    console.log(`[AppComponent] → calling inactivityService.stop()`);
                    this.inactivityService.stop();
                }
            });
    }

    ngOnDestroy(): void {
        document.removeEventListener('click', this.restoreSound);
        document.removeEventListener('keydown', this.restoreSound);
        this.destroy$.next();
        this.destroy$.complete();
    }

    private readonly restoreSound = (): void => {
        if (this.notificationToast.isSoundEnabled) {
            this.notificationToast.unlockAudio();
        }

        document.removeEventListener('click', this.restoreSound);
        document.removeEventListener('keydown', this.restoreSound);
    };
}
