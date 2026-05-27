import { Injectable, OnDestroy } from '@angular/core';
import { DEFAULT_INTERRUPTSOURCES, Idle } from '@ng-idle/core';
import { BehaviorSubject, Subject, Subscription } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { AuthService } from 'src/app/core/service/auth.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

@Injectable({
  providedIn: 'root',
})
export class Inactivity implements OnDestroy {
  public isWarning$ = new BehaviorSubject<boolean>(false);
  public timeUntilLogout$ = new BehaviorSubject<number>(60000);

  private destroy$ = new Subject<void>();
  private countdownInterval: any;
  private decisionTimer: any;
  private refreshSub: Subscription | null = null;
  private isServiceStarted = false;
  private isActive = false;

  constructor(
    private idle: Idle,
    private authService: AuthService,
    private tokenStorageService: TokenStorageService,
  ) {}

  public start(): void {
    if (this.isServiceStarted) return;

    this.idle.setInterrupts(DEFAULT_INTERRUPTSOURCES);

    // Only show warning if user was never active this token period
    this.idle.onIdleStart
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        if (!this.isActive) {
          console.log('[Inactivity] User has gone idle -- showing warning');
          this.isWarning$.next(true);
          this.startCountdown();
        }
      });

    // Any activity: mark active and dismiss warning if showing
    this.idle.onInterrupt
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.isActive = true;
        console.log('[Inactivity] User activity detected');
        if (this.isWarning$.value) {
          this.isWarning$.next(false);
          this.stopCountdown();
          this.timeUntilLogout$.next(60000);
        }
      });

    this.isServiceStarted = true;
    this.scheduleTokenLifecycle();
  }

  public stop(): void {
    if (!this.isServiceStarted) return;

    this.destroy$.next();
    this.destroy$.complete();
    this.destroy$ = new Subject<void>();

    this.idle.stop();
    this.stopCountdown();
    clearTimeout(this.decisionTimer);
    this.decisionTimer = null;
    this.refreshSub?.unsubscribe();
    this.refreshSub = null;

    this.isWarning$.next(false);
    this.timeUntilLogout$.next(60000);
    this.isActive = false;
    this.isServiceStarted = false;
  }

  private scheduleTokenLifecycle(): void {
    clearTimeout(this.decisionTimer);
    this.isActive = false;

    const tokenDetails = this.tokenStorageService.getTokenDetails();
    console.log("Token details for scheduling:", tokenDetails);
    if (!tokenDetails) {
      this.performLogout('invalid_jwt');
      return;
    }

    const now = Math.floor(Date.now() / 1000);
    const timeUntilExpiry = tokenDetails?.expat - now;

    // Show idle warning 2 minutes before expiry; decision fires 1 minute before expiry
    const warningDelay = Math.max(0, timeUntilExpiry - 120);
    const decisionDelay = Math.max(0, timeUntilExpiry - 60);
    console.log(`[Inactivity] Scheduling token lifecycle: expires in ${timeUntilExpiry}s, warning in ${warningDelay}s, decision in ${decisionDelay}s`);
    this.idle.setIdle(warningDelay);
    this.idle.setTimeout(60);
    this.idle.watch();

    this.decisionTimer = setTimeout(() => {
      if (this.isActive) {
        this.refreshTokenSilently();
      } else {
        this.performLogout('inactive_before_expiry');
      }
    }, decisionDelay * 1000);
  }

  private refreshTokenSilently(): void {
    this.refreshSub?.unsubscribe();
    this.refreshSub = this.authService.refreshToken().subscribe({
      next: (res: any) => {
        console.log('[Inactivity] Token refreshed successfully');
        this.tokenStorageService.saveTokenDetails({iat: res?.iat, expat: res?.expAt});
        this.scheduleTokenLifecycle();
      },
      error: () => this.performLogout('token_refresh_failed'),
    });
  }

  private startCountdown(): void {
    this.stopCountdown();
    let remaining = 60000;
    this.timeUntilLogout$.next(remaining);
    this.countdownInterval = setInterval(() => {
      remaining -= 1000;
      this.timeUntilLogout$.next(Math.max(0, remaining));
      if (remaining <= 0) this.stopCountdown();
    }, 1000);
  }

  private stopCountdown(): void {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  public performLogout(reason = 'timeout'): void {
    console.log(`[Inactivity] Logout: ${reason}`);
    this.stop();
    this.authService.logout();
  }

  ngOnDestroy(): void {
    this.stop();
  }
}
