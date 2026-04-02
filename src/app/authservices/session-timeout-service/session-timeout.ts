import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { fromEvent, merge, Subject, timer } from 'rxjs';
import { throttleTime, takeUntil, switchMap } from 'rxjs';
import { AuthService } from 'src/app/core/service/auth.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

@Injectable({
  providedIn: 'root',
})
export class SessionTimeout implements OnDestroy {
  private readonly destroy$ = new Subject<void>();
  private readonly timeoutDuration = 1 * 60 * 1000; // 15 minutes

  constructor(
    private ngZone: NgZone,
    private tokenStorageService: TokenStorageService,
    private authService: AuthService
  ) { }

  startWatch() {
    const decoded = this.tokenStorageService.decodeJWT();
    if (!decoded?.exp) {
      this.stopWatchingthenLogout();
      return;
    }

    const now = Date.now();
    const expiryTime = decoded?.exp * 1000;
    const decisionTime = expiryTime - 30_000; // exp - 30s
    console.log("Session timeout Watching started. Expiry at:", new Date(expiryTime).toLocaleTimeString());
    console.log("Current time:", new Date(now).toLocaleTimeString(), "Decision at:", new Date(decisionTime).toLocaleTimeString());
    if (expiryTime <= now) {
      this.stopWatchingthenLogout();
      return;
    }

    // 🔑 Reset state for this cycle
    let hasActivity = false;

    this.ngZone.runOutsideAngular(() => {

      // 🔹 Track ANY activity
      const activitySub = merge(
        fromEvent(document, 'mousemove'),
        fromEvent(document, 'click'),
        fromEvent(document, 'keydown'),
        fromEvent(document, 'scroll')
      )
        .pipe(
          throttleTime(1000),
          takeUntil(this.destroy$)
        )
        .subscribe(() => {
          console.log("User activity detected......");
          hasActivity = true;
        });

      // 🔹 Schedule decision at (exp - 30s)
      const timeUntilDecision = decisionTime - now;

      if (timeUntilDecision <= 0) {
        this.ngZone.run(() => this.handleDecision(hasActivity));
        return;
      }

      timer(timeUntilDecision)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          this.ngZone.run(() => this.handleDecision(hasActivity));
        });

    });
  }

  stopWatchingthenLogout() {
    this.authService.logout();
    this.destroy$.next();
  }

  private handleDecision(hasActivity: boolean) {
    if (!hasActivity) {
    this.stopWatchingthenLogout
      return;
    }

    console.log("Handling Decision: User was active, refreshing token...");
    // Active → refresh and restart lifecycle
    this.authService.refreshToken().subscribe({
      next: (res: any) => {
        console.log("Token refresh successful, new expiry")
        this.tokenStorageService.saveToken(res?.accessToken);
        this.tokenStorageService.saveRefreshToken(res?.refreshToken);
        this.restart(); //startWatch() again with new token
      },
      error: () => {
        console.warn("Token refresh failed...");
        this.authService.logout()
        }
    });
  }

  restart(){
    this.destroy$.next();
    this.startWatch();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
