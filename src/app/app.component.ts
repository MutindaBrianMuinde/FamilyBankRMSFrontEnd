import { Component, OnDestroy, OnInit } from "@angular/core";
import { Event, Router, NavigationStart, NavigationEnd } from "@angular/router";
import { BnNgIdleService } from "bn-ng-idle";
import { AuthService } from "./core/service/auth.service";
import { md5 } from "blueimp-md5"
import { UserError } from "./shared/data/error";
import { Subscription } from "rxjs";


@Component({
    selector: "app-root",
    templateUrl: "./app.component.html",
    styleUrls: ["./app.component.scss"],
    standalone: false
})
export class AppComponent implements OnInit, OnDestroy {

    currentUrl: string;
    private idleSubscription: Subscription;
    //   isOnEdge = true;

    constructor(
        public _router: Router,
        private bnIdle: BnNgIdleService, 
        private authService: AuthService
    ) {

        const userAgent = window.navigator.userAgent;

    //    if (userAgent.indexOf('Edg/') > -1) {
    //         // Idle timeout: 5 minutes (300 seconds)
    //         // bn-ng-idle expects SECONDS, not milliseconds
    //         this.idleSubscription = this.bnIdle.startWatching(5 * 60).subscribe((isIdle) => {
    //             if (isIdle) {
    //                 console.log('User has been idle for 5 minutes, logging out...');
    //                 this.authService.logout();
    //             }
    //         });

//  const isOldTab = localStorage.getItem("id");

//             if (performance.navigation.type == performance.navigation.TYPE_RELOAD) {
//                 console.info("This page is reloaded");
//             } else if (isOldTab) {
//                 console.info("Multiple sessions of this site are not allowed");
//             } else {
//                 let hash = md5(new Date().getTime().toString());
//                 localStorage.setItem("id", hash);
//             }

//             this._router.events.subscribe((routerEvent: Event) => {
//                 if (routerEvent instanceof NavigationStart) {
//                     this.currentUrl = routerEvent.url.substring(
//                         routerEvent.url.lastIndexOf("/") + 1
//                     );
//                 }
//                 if (routerEvent instanceof NavigationEnd) {
//                 }
//                 window.scrollTo(0, 0);
//             });
//         } else {
//             throw new UserError("This application only works on Edge browser.")
//         }
    // }
    }


   ngOnInit(): void {
        // Validate token and start auto-refresh if valid
        this.authService.validateToken().subscribe({
            next: (isValid) => {
                if (isValid) {
                    console.log('Token validated, auto-refresh started');
                } else {
                    console.log('Token invalid');
                }
            },
            error: (err) => {
                console.error('Token validation error:', err);
            }
        });
    }

    ngOnDestroy(): void {
        // Clean up subscriptions
        if (this.idleSubscription) {
            this.idleSubscription.unsubscribe();
        }
    }
}
