import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { fromEvent, merge, Subject, timer } from 'rxjs';
import { throttleTime, takeUntil } from 'rxjs';
import { AuthService } from 'src/app/core/service/auth.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

interface DecodedToken {
  exp: number;
  [key: string]: any;
}

@Injectable({
  providedIn: 'root',
})
export class SessionTimeout implements OnDestroy {
  private readonly destroy$ = new Subject<void>();
  private readonly DECISION_BUFFER_MS = 45_000; // 45 seconds before expiry
  private isWatching = false;

  constructor(
    private ngZone: NgZone,
    private tokenStorageService: TokenStorageService,
    private authService: AuthService
  ) {}

  startWatch(): void {
    // Prevent multiple watches from being started
    if (this.isWatching) {
      console.log('Session watch already active');
      return;
    }

    let decoded: DecodedToken | null = null;
    try {
      decoded = this.tokenStorageService.decodeJWT();
    } catch (err) {
      console.error('Failed to decode JWT:', err);
      this.stopWatchingThenLogout();
      return;
    }

    if (!decoded?.exp) {
      console.warn('JWT missing expiry claim');
      this.stopWatchingThenLogout();
      return;
    }

    const now = Date.now();
    const expiryTime = decoded.exp * 1000;
    const decisionTime = expiryTime - this.DECISION_BUFFER_MS;

    console.log(
      'Session timeout watching started. Expiry at:',
      new Date(expiryTime).toLocaleTimeString()
    );
    console.log(
      'Current time:',
      new Date(now).toLocaleTimeString(),
      'Decision at:',
      new Date(decisionTime).toLocaleTimeString()
    );

    if (expiryTime <= now) {
      console.warn('Token already expired');
      this.stopWatchingThenLogout();
      return;
    }

    this.isWatching = true;

    // Activity tracking starts IMMEDIATELY when startWatch() is called
    let hasActivity = false;

    this.ngZone.runOutsideAngular(() => {
      // 🔹 Start tracking activity immediately - lasts until decision time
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
          console.log('User activity detected');
          hasActivity = true;
        });

      const timeUntilDecision = decisionTime - now;

      console.log(
        `Time until decision: ${(timeUntilDecision / 1000).toFixed(1)}s`
      );

      // If decision time has already passed, make decision immediately
      if (timeUntilDecision <= 0) {
        console.log('Decision time has passed, evaluating activity now');
        activitySub.unsubscribe();
        this.isWatching = false;
        this.ngZone.run(() => this.handleDecision(hasActivity));
        return;
      }

      // 🔹 Wait until exactly exp-45s, then evaluate activity and refresh or logout
      const timerSub = timer(timeUntilDecision)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          console.log(
            `Decision time reached. Activity detected: ${hasActivity}`
          );
          activitySub.unsubscribe();
          this.isWatching = false;
          this.ngZone.run(() => this.handleDecision(hasActivity));
        });
    });
  }

  private handleDecision(hasActivity: boolean): void {
    // hasActivity = true → user was active from startWatch() until exp-45s
    // hasActivity = false → user was inactive during this entire period

    if (!hasActivity) {
      console.log(
        'No activity detected during watch period, logging out user'
      );
      this.stopWatchingThenLogout();
      return;
    }

    console.log('User was active, refreshing token...');

    this.authService.refreshToken().subscribe({
      next: (res: TokenResponse) => {
        console.log('Token refresh successful, new expiry:', res);
        this.tokenStorageService.saveToken(res.accessToken);
        this.tokenStorageService.saveRefreshToken(res.refreshToken);

        // After successful refresh, restart the watch cycle with new token
        this.startWatch();
      },
      error: (err) => {
        console.error('Token refresh failed:', err);
        this.stopWatchingThenLogout();
      },
    });
  }

  public stopWatchingThenLogout(): void {
    console.log('Stopping session watch and logging out');
    this.isWatching = false;
    this.destroy$.next();
    this.authService.logout();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}