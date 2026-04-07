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
  private destroy$ = new Subject<void>();
  private readonly DECISION_BUFFER_MS = 45_000; // 45 seconds
  private isWatching = false;

  constructor(
    private ngZone: NgZone,
    private tokenStorageService: TokenStorageService,
    private authService: AuthService
  ) {}

  startWatch(): void {
    if (this.isWatching) {
      console.log('Session watch already active');
      return;
    }

    // 🔹 Reset previous lifecycle (CRITICAL FIX)
    this.resetStreams();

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

    if (expiryTime <= now) {
      console.warn('Token already expired');
      this.stopWatchingThenLogout();
      return;
    }

    this.isWatching = true;

    console.log('Session watch started');
    console.log('Expiry:', new Date(expiryTime).toLocaleTimeString());
    console.log('Decision at:', new Date(decisionTime).toLocaleTimeString());

    let hasActivity = false;

    this.ngZone.runOutsideAngular(() => {
      // 🔹 Activity tracking
      merge(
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
          hasActivity = true;
          console.log('User activity detected');
        });

      const delayMs = Math.max(0, decisionTime - now);

      console.log(`Time until decision: ${(delayMs / 1000).toFixed(1)}s`);

      timer(delayMs)
        .pipe(takeUntil(this.destroy$))
        .subscribe(() => {
          console.log(
            `Decision time reached. Activity detected: ${hasActivity}`
          );

          this.ngZone.run(() => {
            this.handleDecision(hasActivity);
          });
        });
    });
  }

  private handleDecision(hasActivity: boolean): void {
    // 🔹 Stop current streams before proceeding
    this.resetStreams();
    this.isWatching = false;

    if (!hasActivity) {
      console.log('No activity detected → logging out');
      this.authService.logout();
      return;
    }

    console.log('User active → refreshing token');

    this.authService.refreshToken().subscribe({
      next: (res: TokenResponse) => {
        console.log('Token refresh successful');

        this.tokenStorageService.saveToken(res.accessToken);
        this.tokenStorageService.saveRefreshToken(res.refreshToken);

        // 🔹 Restart fresh cycle
        this.startWatch();
      },
      error: (err) => {
        console.error('Token refresh failed:', err);
        this.authService.logout();
      },
    });
  }

  public stopWatchingThenLogout(): void {
    console.log('Stopping session watch and logging out');
    this.resetStreams();
    this.isWatching = false;
    this.authService.logout();
  }

  private resetStreams(): void {
    // 🔹 Properly terminate ALL active streams
    this.destroy$.next();
    this.destroy$.complete();
    this.destroy$ = new Subject<void>();
  }

  ngOnDestroy(): void {
    this.resetStreams();
  }
}