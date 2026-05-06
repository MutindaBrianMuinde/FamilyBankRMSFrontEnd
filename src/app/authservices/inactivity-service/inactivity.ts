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
interface DecodedToken {
  exp: number;
  [key: string]: any;
}

@Injectable({
  providedIn: 'root',
})
export class Inactivity implements OnDestroy {
  // Configuration (all in seconds)
  private config = {
    idleTime: 1 * 60,
    timeoutDuration: 60,
  };

  // Public observables for UI
  public isWarning$ = new BehaviorSubject<boolean>(false);
  public timeUntilLogout$ = new BehaviorSubject<number>(60);
  public isActive$ = new BehaviorSubject<boolean>(true);

  // Internal
  private destroy$: Subject<void> = new Subject<void>();
  private countdownInterval: any;
  private refreshTimer: any;
  private refreshSub: Subscription | null = null;
  private isServiceStarted = false;
  private warningTime: number;
  private decisionTime: number;
  private lifeTime: number;

  constructor(
    private idle: Idle,
    private authService: AuthService,
    private tokenStorageService: TokenStorageService,
  ) { }

  setConfigs() {
    let decoded: DecodedToken | null = null;
    try {
      decoded = this.tokenStorageService.decodeJWT();

      const exp = decoded.exp;
      const iat = decoded.iat;

      if (!exp || !iat) return;

      this.lifeTime = exp - iat;

      this.warningTime = Math.max(0, this.lifeTime - 75);
      this.decisionTime = Math.max(0, this.lifeTime - 15);

      //Set idle time as duration from exp-iat-120s
      this.config.idleTime = this.warningTime;
      this.config.timeoutDuration = this.decisionTime - this.warningTime;

      this.idle.setIdle(this.config.idleTime);
      this.idle.setTimeout(this.config.timeoutDuration);
      console.log(`[Idle Service] Lifetime: ${this.lifeTime}s`);
      console.log(`[Idle Service] Warning at: ${this.warningTime}s, Decision at: ${this.decisionTime}s`);
    } catch (err) {
      console.error('Failed to decode JWT:', err);
      this.performLogout();
      return;
    }
  }

  //Start the Inactivity Service after OTP Validation
  public start(): void {
    if (this.isServiceStarted) {
      console.warn('[Idle Service] Already started, skipping initialization');
      return;
    }

    console.log('[Idle Service] Starting idle detection with dynamic JWT refresh');
    this.setConfigs();
    this.idle.setInterrupts(DEFAULT_INTERRUPTSOURCES);
    console.log("[Idle Service] Configured idle: ", this.config);

    // Idle status changes
    // Triggered when user becomes idle
    this.idle.onIdleStart
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        console.log('[Idle Service] User went idle');
        this.isActive$.next(false);
        this.onUserIdle();
      });

    // Triggered when user becomes active again
    this.idle.onIdleEnd
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        console.log('[Idle Service] User became active again');
        this.onUserActive();
      });
    console.log('[Idle Service] Subscribed to idle status changes');

    // Idle timeout → logout
    this.idle.onTimeout
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.performLogout('idle_timeout');
      });
    console.log('[Idle Service] Subscribed to idle timeout');

    // Start everything
    this.idle.watch();


    // ✅ Track ANY user activity continuously
    this.idle.onInterrupt
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        console.log('[Idle Service] Interrupt detected');
        this.onUserActive();
      });

    console.log('[Idle Service] Idle watch started');
    this.scheduleTokenLifecycle();   // ← New: start dynamic refresh
    console.log('[Idle Service] Token lifecycle scheduled');
    this.isServiceStarted = true;
    console.log('[Idle Service] Started successfully');
  }

  public stop(): void {
    if (!this.isServiceStarted) return;

    console.log('[Idle Service] Stopping idle detection');
    this.destroy$.next();
    this.destroy$.complete();
    this.destroy$ = new Subject<void>();

    this.idle.stop();
    this.stopCountdown();
    this.stopTokenRefresh();

    this.isWarning$.next(false);
    this.timeUntilLogout$.next(60);
    this.isActive$.next(true);
    this.isServiceStarted = false;
  }


  /**
   * Decode current access token and schedule refresh (exp - iat - buffer)
   */
  private scheduleTokenLifecycle(): void {
    this.stopTokenRefresh();
    this.setConfigs(); // Recalculate timers based on current token
    
    // ⏱ DECISION TIMER
    this.refreshTimer = setTimeout(() => {
      console.log('[Idle Service] Decision point reached');
      if (this.isActive$.value) {
        console.log('[Idle Service] User was active → refreshing token');
        this.refreshTokenSilently();
      } else {
        console.log('[Idle Service] User inactive → logging out');
        this.performLogout('inactive_before_expiry');
      }
    }, this.decisionTime * 1000);

  }

  private stopTokenRefresh(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
    if (this.refreshSub) {
      this.refreshSub.unsubscribe();
      this.refreshSub = null;
    }
  }

  /**
   * Refresh token and immediately reschedule using the NEW token
   */
  private refreshTokenSilently(): void {
    this.refreshSub?.unsubscribe();
    this.refreshSub = this.authService.refreshToken().subscribe({
      next: (res: TokenResponse) => {
        console.log('Token refresh successful, new expiry:', res);
        this.tokenStorageService.saveToken(res.accessToken);
        this.tokenStorageService.saveRefreshToken(res.refreshToken);

        // Start a fresh watch with the new token
        this.scheduleTokenLifecycle();
      },
      error: (err) => {
        console.error('Token refresh failed:', err);
        this.performLogout('token_refresh_failed');
      },
    });
  }


  /**
   * Warn & Start Countdown when User has been Idle for some
   */
  private onUserIdle(): void {
    this.isWarning$.next(true);
    this.startCountdown();
  }

  /**
   * Execute when User Action is Detected ie Active
   */
  private onUserActive(): void {
    console.log('[Idle Service] User activity detected');
    this.isActive$.next(true);
    this.isWarning$.next(false);
    this.stopCountdown();
    this.timeUntilLogout$.next(60);
  }

  /**
   * Start Countdown
   */
  private startCountdown(): void {
    this.stopCountdown();
    let remainingTime = (this.decisionTime - this.warningTime) * 1000;
    this.countdownInterval = setInterval(() => {
      remainingTime -= 1000;
      this.timeUntilLogout$.next(Math.max(0, remainingTime));
      if (remainingTime <= 0) this.stopCountdown();
    }, 1000);
  }

  /**
   * Stop Countdown
   */
  private stopCountdown(): void {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  /**
   * Extend the User's Session by refreshing the token Silently
   */
  public extendSession(): void {
    console.log('[Idle Service] Session extended by user');
    this.isWarning$.next(false);
    this.stopCountdown();
    this.timeUntilLogout$.next(60);
    this.idle.watch();
    this.refreshTokenSilently();   // also reschedules
  }

  /**
  * Stop all Countdowns and Log out the User
  */
  public performLogout(reason: string = 'timeout'): void {
    console.log(`[Idle Service] Performing logout (reason: ${reason})`);
    this.stop();
    this.authService.logout()
  }

  public updateConfig(config: Partial<typeof this.config>): void {
    Object.assign(this.config, config);
    if (this.isServiceStarted) {
      this.stop();
      this.start();
    }
  }

  /**
   * Cleanup
   */
  ngOnDestroy(): void {
    this.stop();
  }
}