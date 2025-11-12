import { Component, OnDestroy, OnInit } from "@angular/core";
import { Event, Router, NavigationStart, NavigationEnd } from "@angular/router";
import { BnNgIdleService } from "bn-ng-idle";
import { AuthService } from "./core/service/auth.service";
import { md5 } from "blueimp-md5"
import { UserError } from "./shared/data/error";

@Component({
    selector: "app-root",
    templateUrl: "./app.component.html",
    styleUrls: ["./app.component.scss"],
    standalone: false
})
export class AppComponent implements OnInit, OnDestroy {

    currentUrl: string;
    //   isOnEdge = true;

    constructor(public _router: Router, private bnIdle: BnNgIdleService, private authService: AuthService) {

        const userAgent = window.navigator.userAgent;

        if (userAgent.indexOf('Edg/') > -1) {

            //  this.isOnEdge = false;
            //   automatically logout after 5 minutes of inactivity
            // this.bnIdle.startWatching(10 * 60).subscribe((res) => {
            this.bnIdle.startWatching(1000 * 6000).subscribe((res) => {
                if (res) {
                    this._router.navigate(["/authentication/signin"]).then(
                        (_) => this.authService.logout()
                    );
                }
            });


            const isOldTab = localStorage.getItem("id");

            if (performance.navigation.type == performance.navigation.TYPE_RELOAD) {
                console.info("This page is not reloaded");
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
        } else {
            //   this.isOnEdge = false
            throw new UserError("This application only work on Edge browser.")
        }
    }


    ngOnInit(): void {
        this.authService.validateToken().subscribe();
    }


    ngOnDestroy(): void {
        this.authService.logout();
    }
}
