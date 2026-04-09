import { Injectable, OnDestroy } from '@angular/core';
import { DEFAULT_INTERRUPTSOURCES, Idle } from '@ng-idle/core';
import { BehaviorSubject, Subject } from 'rxjs';
import { takeUntil, catchError } from 'rxjs/operators';
import { of } from 'rxjs';
// import { AuthService } from './auth.service';
import { AuthService } from 'src/app/core/service/auth.service';
import { Router } from '@angular/router';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}
interface DecodedToken {
  exp: number;
  [key: string]: any;
}

/**
 * ✅ PRODUCTION-READY Idle Service using ng-idle + dynamic JWT-based refresh
 *
 * Changes:
 * - Dynamic token refresh: decodes access token → calculates (exp - iat - 60s)
 * - Automatically adapts if backend changes JWT lifetime
 * - Always picks up the latest token stored in localStorage after refresh
 */

@Injectable({
  providedIn: 'root',
})
export class Inactivity implements OnDestroy {
  // Configuration (all in seconds)
  private config = {
    idleTime: 1 * 60,           // 1 minutes inactivity → warning
    timeoutDuration: 30,         // 30 seconds to logout after warning
    refreshBuffer: 60,           // Refresh 60 seconds before token expiry
  };

  // Public observables for UI
  public isWarning$ = new BehaviorSubject<boolean>(false);
  public timeUntilLogout$ = new BehaviorSubject<number>(0);
  public isActive$ = new BehaviorSubject<boolean>(true);

  // Internal
  private destroy$ = new Subject<void>();
  private countdownInterval: any;
  private refreshTimer: any;               // New: proactive refresh timer
  private isServiceStarted = false;
  wasActiveDuringWarning: boolean;
  warningTimer: any;
  warningTime: number;
  decisionTime: number;
  lifeTime: number;
  lastActivityTime = Date.now();

  constructor(
    private idle: Idle,
    private authService: AuthService,
    private router: Router,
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

      this.warningTime = Math.max(0, this.lifeTime - 120);
      this.decisionTime = Math.max(0, this.lifeTime - 60);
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
  /**
   * Initialize idle detection + dynamic token refresh
   * Call this after successful login
   */
  public start(): void {
    if (this.isServiceStarted) {
      console.warn('[Idle Service] Already started, skipping initialization');
      return;
    }

    console.log('[Idle Service] Starting idle detection with dynamic JWT refresh');
    this.setConfigs(); // ← New: set idle/timeout based on token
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
    this.idle.stop();
    this.stopCountdown();
    this.stopTokenRefresh();       // ← New

    this.isWarning$.next(false);
    this.timeUntilLogout$.next(0);
    this.isActive$.next(true);
    this.isServiceStarted = false;
  }


  /**
   * Decode current access token and schedule refresh (exp - iat - buffer)
   */
  private scheduleTokenLifecycle(): void {
    this.stopTokenRefresh();
    this.setConfigs(); // Recalculate timers based on current token
    // ⏱ WARNING TIMER
    setTimeout(() => {
      if (!this.isActive$.value) {
        console.log('[Idle Service] User idle → showing warning');
        this.wasActiveDuringWarning = false;
        this.isWarning$.next(true);
        this.startCountdown();
      }
    }, this.warningTime * 1000);

    // ⏱ DECISION TIMER
    this.refreshTimer = setTimeout(() => {
      console.log('[Idle Service] Decision point reached');
      const now = Date.now();
      const secondsSinceLastActivity = (now - this.lastActivityTime) / 1000;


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

    if (this.warningTimer) {
      clearTimeout(this.warningTimer);
      this.warningTimer = null;
    }
  }

  /**
   * Refresh token and immediately reschedule using the NEW token
   */
  private refreshTokenSilently(): void {
    this.authService.refreshToken().subscribe({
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

  private onUserIdle(): void {
    this.isWarning$.next(true);
    this.startCountdown();
  }

  private onUserActive(): void {
    console.log('[Idle Service] User activity detected');
    this.isActive$.next(true);
    // ✅ Track last activity time ALWAYS
    this.lastActivityTime = Date.now();
    if (this.isWarning$.value) {
      this.wasActiveDuringWarning = true;
    }
    this.isWarning$.next(false);
    this.stopCountdown();
    this.timeUntilLogout$.next(0);
  }

  private startCountdown(): void {
    let remainingTime = (this.decisionTime - this.warningTime) * 1000;
    this.countdownInterval = setInterval(() => {
      remainingTime -= 1000;
      this.timeUntilLogout$.next(Math.max(0, remainingTime));
      if (remainingTime <= 0) this.stopCountdown();
    }, 1000);
  }

  private stopCountdown(): void {
    if (this.countdownInterval) {
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  public extendSession(): void {
    console.log('[Idle Service] Session extended by user');
    this.isWarning$.next(false);
    this.stopCountdown();
    this.timeUntilLogout$.next(0);
    this.idle.watch();
    this.refreshTokenSilently();   // also reschedules
  }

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

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.stop();
  }
}