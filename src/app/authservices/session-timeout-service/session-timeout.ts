import { Injectable, OnDestroy } from '@angular/core';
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
  private readonly DECISION_BUFFER_MS = 45_000; // 45 seconds before expiry
  private isWatching = false;

  constructor(
    private tokenStorageService: TokenStorageService,
    private authService: AuthService
  ) {}

  startWatch(): void {
    if (this.isWatching) {
      console.log('Session watch already active');
      return;
    }

    this.resetStreams();

    let decoded: DecodedToken | null = null;
    try {
      decoded = this.tokenStorageService.decodeJWT();
    } catch (err) {
      console.error('Failed to decode JWT:', err);
      this.logoutUser();
      return;
    }

    if (!decoded?.exp) {
      console.warn('JWT missing expiry claim');
      this.logoutUser();
      return;
    }

    const now = Date.now();
    const expiryTime = decoded.exp * 1000;
    const decisionTime = expiryTime - this.DECISION_BUFFER_MS;

    console.log('Session timeout watching started. Expiry at:', new Date(expiryTime).toLocaleTimeString());
    console.log('Current time:', new Date(now).toLocaleTimeString(), 'Decision at:', new Date(decisionTime).toLocaleTimeString());

    if (expiryTime <= now) {
      console.warn('Token already expired');
      this.logoutUser();
      return;
    }

    this.isWatching = true;

    let hasActivity = false;

    // Track user activity
    const activitySub = merge(
      fromEvent(document, 'mousemove'),
      fromEvent(document, 'click'),
      fromEvent(document, 'keydown'),
      fromEvent(document, 'scroll')
    )
      .pipe(throttleTime(1000), takeUntil(this.destroy$))
      .subscribe(() => {
        hasActivity = true;
        console.log('User activity detected');
      });

    const timeUntilDecision = Math.max(0, decisionTime - now);
    console.log(`Time until decision: ${(timeUntilDecision / 1000).toFixed(1)}s`);

    // Single timer until T - 45s
    timer(timeUntilDecision)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        console.log(`Decision time reached. Activity detected: ${hasActivity}`);
        activitySub.unsubscribe();
        this.isWatching = false;
        this.handleDecision(hasActivity);
      });

    // Optional safety: if user returns to tab near expiry
    fromEvent(document, 'visibilitychange')
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (document.visibilityState === 'visible') {
          const currentTime = Date.now();
          if (expiryTime - currentTime <= this.DECISION_BUFFER_MS && this.isWatching) {
            console.log('User returned near expiry → forcing decision now');
            activitySub.unsubscribe();
            this.isWatching = false;
            this.handleDecision(hasActivity);
          }
        }
      });
  }

  private handleDecision(hasActivity: boolean): void {
    if (!hasActivity) {
      console.log('No activity detected → logging out');
      this.logoutUser();
      return;
    }

    console.log('User active → refreshing token');
    this.authService.refreshToken().subscribe({
      next: (res: TokenResponse) => {
        console.log('Token refresh successful, new expiry:', res);
        this.tokenStorageService.saveToken(res.accessToken);
        this.tokenStorageService.saveRefreshToken(res.refreshToken);

        // Start a fresh watch with the new token
        this.startWatch();
      },
      error: (err) => {
        console.error('Token refresh failed:', err);
        this.logoutUser();
      },
    });
  }

  public stopWatchingThenLogout(): void {
    console.log('Stopping session watch and logging out');
    this.logoutUser();
  }

  private logoutUser(): void {
    this.isWatching = false;
    this.resetStreams();
    this.authService.logout();
  }

  private resetStreams(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.destroy$ = new Subject<void>();
  }

  ngOnDestroy(): void {
    this.resetStreams();
  }
}