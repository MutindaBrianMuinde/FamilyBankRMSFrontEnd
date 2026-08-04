import { Injectable, OnDestroy } from '@angular/core';
import { DocumentInterruptSource, Idle } from '@ng-idle/core';
import { BehaviorSubject, Subject, Subscription, timer } from 'rxjs';
import { finalize, retry, takeUntil, timeout } from 'rxjs/operators';
import { AuthService } from 'src/app/core/service/auth.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
}

const LOG_TAG = '[Inactivity]';

function ts(): string {
  return new Date().toISOString();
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
  private manualInterruptListener: (() => void) | null = null;
  private isServiceStarted = false;
  private isActive = false;
  private isLoggingOut = false;
  tokenDetails: { iat: number; expat: number; clientSaveTime: number } | null = null;

  constructor(
    private idle: Idle,
    private authService: AuthService,
    private tokenStorageService: TokenStorageService,
  ) {}

  public start(): void {
    console.log(`${LOG_TAG} [${ts()}] start() called — stopping any existing session first`);
    this.isLoggingOut = false;
    this.stop();

    // Exclude scroll/mousemove — Angular routing and DOM rendering trigger those
    // programmatically, causing spurious "activity" immediately after idle.watch() starts.
    // Only genuine human input (key press, click, touch) marks the user as active.
    this.idle.setInterrupts([
      new DocumentInterruptSource('keydown mousedown touchstart touchmove MSPointerDown MSPointerMove'),
    ]);

    // Keep tokenDetails in sync whenever the token is saved (login or silent refresh)
    this.tokenStorageService.tokenDetails$
      .pipe(takeUntil(this.destroy$))
      .subscribe(details => {
        this.tokenDetails = details;
      });

    // Only show warning if user was never active this token period
    this.idle.onIdleStart
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        console.log(`${LOG_TAG} [${ts()}] onIdleStart fired — isActive=${this.isActive}`);
        if (!this.isActive) {
          console.log(`${LOG_TAG} [${ts()}] User is idle and was not active this token period — showing warning`);
          this.isWarning$.next(true);
          this.startCountdown();
        } else {
          console.log(`${LOG_TAG} [${ts()}] User was active — suppressing idle warning`);
        }
      });

    // Any activity: mark active and dismiss warning if showing
    this.idle.onInterrupt
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        const wasActive = this.isActive;
        this.isActive = true;

        if (!wasActive) {
          console.log(`${LOG_TAG} [${ts()}] onInterrupt: first activity detected this token period — persisting to sessionStorage`);
          this.tokenStorageService.saveUserActivity(true);
        }

        if (this.isWarning$.value) {
          console.log(`${LOG_TAG} [${ts()}] onInterrupt: dismissing idle warning due to user activity`);
          this.isWarning$.next(false);
          this.stopCountdown();
          this.timeUntilLogout$.next(60000);
        }

        // Catch Token Expiry During Activity
        if (this.tokenDetails) {
          const tokenLifetime = this.tokenDetails.expat - this.tokenDetails.iat;
          const elapsed = Math.floor(Date.now() / 1000) - this.tokenDetails.clientSaveTime;
          const secondsLeft = tokenLifetime - elapsed;

          console.log(`${LOG_TAG} [${ts()}] onInterrupt: token check — secondsLeft=${secondsLeft}s, clientExpiryDue=${new Date((this.tokenDetails.clientSaveTime + tokenLifetime) * 1000).toISOString()}, refreshInFlight=${!!this.refreshSub}`);

          if (secondsLeft <= 0) {
            console.warn(`${LOG_TAG} [${ts()}] onInterrupt: token already expired (expat=${this.tokenDetails.expat}, now=${Math.floor(Date.now() / 1000)}, clientSaveTime=${this.tokenDetails.clientSaveTime}, clientExpiryDue=${new Date((this.tokenDetails.clientSaveTime + tokenLifetime) * 1000).toISOString()}) — logging out`);
            this.performLogout('token_expired_during_activity');
          } else if (secondsLeft <= 10) {
            if (this.refreshSub) {
              console.log(`${LOG_TAG} [${ts()}] onInterrupt: token critically low (${secondsLeft}s) but refresh already in flight — skipping duplicate refresh`);
            } else {
              console.warn(`${LOG_TAG} [${ts()}] onInterrupt: token critically low (${secondsLeft}s remaining, clientExpiryDue=${new Date((this.tokenDetails.clientSaveTime + tokenLifetime) * 1000).toISOString()}) — triggering emergency silent refresh`);
              this.refreshTokenSilently();
            }
          }
        }
      });

    this.isServiceStarted = true;
    console.log(`${LOG_TAG} [${ts()}] Service started — scheduling token lifecycle`);
    this.scheduleTokenLifecycle();
  }

  public stop(): void {
    if (!this.isServiceStarted) {
      console.log(`${LOG_TAG} [${ts()}] stop() called but service was not running — no-op`);
      return;
    }

    console.log(`${LOG_TAG} [${ts()}] stop() — tearing down subscriptions and timers`);
    this.destroy$.next();
    this.destroy$.complete();
    this.destroy$ = new Subject<void>();

    this.idle.stop();
    this.stopCountdown();
    clearTimeout(this.decisionTimer);
    this.decisionTimer = null;
    this.refreshSub?.unsubscribe();
    this.refreshSub = null;
    this.removeManualInterruptListener();

    this.isWarning$.next(false);
    this.timeUntilLogout$.next(60000);
    this.isActive = false;
    this.isServiceStarted = false;
    console.log(`${LOG_TAG} [${ts()}] stop() complete`);
  }

  private scheduleTokenLifecycle(): void {
    console.group(`${LOG_TAG} [${ts()}] scheduleTokenLifecycle()`);
    clearTimeout(this.decisionTimer);
    this.isActive = false;

    this.tokenDetails = this.tokenStorageService.getTokenDetails();
    if (!this.tokenDetails) {
      console.error(`${LOG_TAG} [${ts()}] No token details found in storage — logging out (reason: invalid_jwt)`);
      console.groupEnd();
      this.performLogout('invalid_jwt');
      return;
    }

    // Restore activity across hard refreshes within the same token period.
    // saveTokenDetails() clears this flag whenever a new token is issued, so
    // getUserActivity() only returns true when the user was active before a hard
    // refresh but the token hasn't changed.
    const restoredActivity = this.tokenStorageService.getUserActivity();
    if (restoredActivity) {
      this.isActive = true;
      console.log(`${LOG_TAG} [${ts()}] isActive restored from sessionStorage — user was active before hard refresh`);
    } else {
      console.log(`${LOG_TAG} [${ts()}] isActive reset to FALSE — new activity tracking period starts now`);
    }

    // Use duration math so a client clock that is wrong by hours still
    // produces correct delays. Both clientSaveTime and Date.now() are read
    // from the same (possibly wrong) client clock, so the offset cancels out.
    const tokenLifetime = this.tokenDetails.expat - this.tokenDetails.iat;
    const elapsed = Math.floor(Date.now() / 1000) - this.tokenDetails.clientSaveTime;
    const timeUntilExpiry = tokenLifetime - elapsed;
    // Warning at T-120s, decision at T-60s → 60s countdown gap.
    // 60s budget: 4 attempts × 10s timeout + 3 × 3s back-off = 49s worst case.
    const warningDelay = Math.max(0, timeUntilExpiry - 120);
    const decisionDelay = Math.max(0, timeUntilExpiry - 60);

    console.log(`${LOG_TAG} Token details:`, {
      iat: this.tokenDetails.iat,
      expat: this.tokenDetails.expat,
      issuedAt: new Date(this.tokenDetails.iat * 1000).toISOString(),
      expiresAt: new Date(this.tokenDetails.expat * 1000).toISOString(),
      now: Math.floor(Date.now() / 1000),
      timeUntilExpirySeconds: timeUntilExpiry,
    });
    console.log(`${LOG_TAG} Timer schedule:`, {
      warningDelaySeconds: warningDelay,
      warningFiresAt: new Date(Date.now() + warningDelay * 1000).toISOString(),
      decisionDelaySeconds: decisionDelay,
      decisionFiresAt: new Date(Date.now() + decisionDelay * 1000).toISOString(),
    });

    if (timeUntilExpiry <= 0) {
      console.warn(`${LOG_TAG} [${ts()}] Token is already expired (timeUntilExpiry=${timeUntilExpiry}s) — logging out immediately`);
      console.groupEnd();
      this.performLogout('token_already_expired_on_schedule');
      return;
    }

    if (warningDelay > 0) {
      this.idle.setIdle(warningDelay);
      this.idle.setTimeout(60);
      this.idle.watch();
      console.log(`${LOG_TAG} [${ts()}] idle.watch() started — idle window=${warningDelay}s, timeout=60s`);
    } else {
      // Token is already inside the 120s warning window. idle.setIdle(0) would cause ng-idle
      // to fire onIdleStart before registering interrupt listeners, so onInterrupt never fires.
      // Skip ng-idle entirely and handle this window manually.
      if (!this.isActive && decisionDelay > 0) {
        // User was not active — this happens either on first load when little token time
        // remains, or after a hard reload mid-countdown. Show the warning immediately and
        // register raw document listeners so the user can still cancel the logout by clicking.
        console.log(`${LOG_TAG} [${ts()}] In warning window, user inactive — showing warning now and registering manual interrupts (${decisionDelay}s until logout decision)`);
        this.isWarning$.next(true);
        this.startCountdown(decisionDelay * 1000);
        this.registerManualInterruptListener();
      } else {
        // Either already active (no warning needed) or decision fires immediately (decisionDelay=0).
        console.log(`${LOG_TAG} [${ts()}] Token already within warning window (${timeUntilExpiry}s left)${this.isActive ? ' — user was active' : ' — decision imminent'} — skipping idle watch; decisionTimer at T-${decisionDelay}s will handle refresh/logout`);
      }
    }

    this.decisionTimer = setTimeout(() => {
      console.log(`${LOG_TAG} [${ts()}] decisionTimer fired — isActive=${this.isActive}`);
      if (this.isActive) {
        console.log(`${LOG_TAG} [${ts()}] User was active — attempting silent token refresh`);
        this.refreshTokenSilently();
      } else {
        console.warn(`${LOG_TAG} [${ts()}] User was NOT active — logging out (reason: inactive_before_expiry)`);
        this.performLogout('inactive_before_expiry');
      }
    }, decisionDelay * 1000);

    console.log(`${LOG_TAG} [${ts()}] decisionTimer set (id=${this.decisionTimer})`);
    console.groupEnd();
  }

  private refreshTokenSilently(): void {
    console.log(`${LOG_TAG} [${ts()}] refreshTokenSilently() — unsubscribing from any previous refresh attempt`);
    this.refreshSub?.unsubscribe();

    console.log(`${LOG_TAG} [${ts()}] Calling authService.refreshToken() — current token expat=${this.tokenDetails?.expat}`);

    this.refreshSub = this.authService.refreshToken().pipe(
      timeout(10000),
      retry({
        count: 3,
        delay: (error, attempt) => {
          console.warn(`${LOG_TAG} [${ts()}] refreshToken() attempt ${attempt} failed — retrying in 3s (${attempt}/3)`, {
            status: error?.status,
            message: error?.message,
          });
          return timer(3000);
        },
      }),
      finalize(() => {
        this.refreshSub = null;
        console.log(`${LOG_TAG} [${ts()}] refreshSub finalized — refreshInFlight cleared`);
      }),
    ).subscribe({
      next: (res: any) => {
        console.log(`${LOG_TAG} [${ts()}] refreshToken() SUCCESS — raw response:`, res);

        const newIat = res?.iat;
        const newExpat = res?.expAt;

        if (!newExpat) {
          console.error(`${LOG_TAG} [${ts()}] refreshToken() response missing expAt — cannot schedule next lifecycle. Response keys:`, Object.keys(res ?? {}));
          this.performLogout('refresh_response_missing_expat');
          return;
        }

        // Server returns date strings (e.g. 'Fri Jul 24 11:13:15 EAT 2026'), not epoch numbers.
        // Log them as-is; saveTokenDetails.normalizeDate converts them to epoch seconds.
        console.log(`${LOG_TAG} [${ts()}] Raw server token fields — iat="${newIat}", expAt="${newExpat}"`);
        // saveTokenDetails pushes to tokenDetails$ — our subscription updates this.tokenDetails automatically
        this.tokenStorageService.saveTokenDetails({ iat: newIat, expat: newExpat });

        // Validate that normalization produced a usable expat
        if (!this.tokenDetails || isNaN(this.tokenDetails.expat)) {
          console.error(`${LOG_TAG} [${ts()}] Normalized expat invalid after save (tokenDetails=${JSON.stringify(this.tokenDetails)}) — saveTokenDetails.normalizeDate likely failed to parse: "${newExpat}"`);
          this.performLogout('refresh_normalization_failed');
          return;
        }
        console.log(`${LOG_TAG} [${ts()}] Token saved — normalized: iat=${this.tokenDetails.iat}, expat=${this.tokenDetails.expat}, expiresAt=${new Date(this.tokenDetails.expat * 1000).toISOString()}`);
        this.scheduleTokenLifecycle();
      },
      error: (_err: any) => {
        console.error(`${LOG_TAG} [${ts()}] refreshToken() FAILED — logging out (reason: token_refresh_failed)`);
        console.error(`${LOG_TAG} Error details:`, {
          status: _err?.status,
          statusText: _err?.statusText,
          message: _err?.message,
          url: _err?.url,
          error: _err?.error,
        });
        this.performLogout('token_refresh_failed');
      },
    });

    console.log(`${LOG_TAG} [${ts()}] refreshToken() subscription created`);
  }

  private startCountdown(startMs = 60000): void {
    this.stopCountdown();
    let remaining = startMs;
    this.timeUntilLogout$.next(remaining);
    console.log(`${LOG_TAG} [${ts()}] Countdown started — ${Math.round(startMs / 1000)}s until logout`);
    this.countdownInterval = setInterval(() => {
      remaining -= 1000;
      this.timeUntilLogout$.next(Math.max(0, remaining));
      if (remaining <= 0) {
        console.warn(`${LOG_TAG} [${ts()}] Countdown reached zero`);
        this.stopCountdown();
      }
    }, 1000);
  }

  private stopCountdown(): void {
    if (this.countdownInterval) {
      console.log(`${LOG_TAG} [${ts()}] Countdown stopped`);
      clearInterval(this.countdownInterval);
      this.countdownInterval = null;
    }
  }

  private registerManualInterruptListener(): void {
    this.removeManualInterruptListener();
    this.manualInterruptListener = () => {
      console.log(`${LOG_TAG} [${ts()}] Manual interrupt: user active during warning window (hard-reload path) — marking active`);
      this.isActive = true;
      this.tokenStorageService.saveUserActivity(true);
      if (this.isWarning$.value) {
        this.isWarning$.next(false);
        this.stopCountdown();
        this.timeUntilLogout$.next(60000);
      }
      this.removeManualInterruptListener();
    };
    document.addEventListener('keydown', this.manualInterruptListener);
    document.addEventListener('mousedown', this.manualInterruptListener);
    document.addEventListener('touchstart', this.manualInterruptListener);
    console.log(`${LOG_TAG} [${ts()}] Manual interrupt listeners registered (keydown/mousedown/touchstart)`);
  }

  private removeManualInterruptListener(): void {
    if (this.manualInterruptListener) {
      document.removeEventListener('keydown', this.manualInterruptListener);
      document.removeEventListener('mousedown', this.manualInterruptListener);
      document.removeEventListener('touchstart', this.manualInterruptListener);
      this.manualInterruptListener = null;
      console.log(`${LOG_TAG} [${ts()}] Manual interrupt listeners removed`);
    }
  }

  public performLogout(reason = 'timeout'): void {
    
    if (this.isLoggingOut) {
      console.warn(`${LOG_TAG} [${ts()}] performLogout() called again with reason="${reason}" — already logging out, ignoring to prevent double-logout`);
      return;
    }
    this.isLoggingOut = true;

    console.warn(`${LOG_TAG} [${ts()}] *** LOGOUT TRIGGERED *** reason="${reason}"`);
    console.log(`${LOG_TAG} [${ts()}] Token state at logout:`, this.tokenDetails
      ? {
          expat: this.tokenDetails.expat,
          expiresAt: new Date(this.tokenDetails.expat * 1000).toISOString(),
          secondsSinceExpiry: Math.floor(Date.now() / 1000) - this.tokenDetails.expat,
        }
      : 'no token details available'
    );

    // Close popup and reset countdown immediately — do NOT wait for HTTP/navigation.
    // The countdown interval may already be queued in zone.js when this fires,
    // so we force-close here rather than relying solely on stop() to do it.
    this.isWarning$.next(false);
    this.stopCountdown();
    this.timeUntilLogout$.next(60000);

    this.stop();
    console.log(`${LOG_TAG} [${ts()}] Calling authService.logout()`);
    this.authService.logout();
  }

  ngOnDestroy(): void {
    console.log(`${LOG_TAG} [${ts()}] ngOnDestroy() — stopping service`);
    this.stop();
  }
}
