import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

export interface EmailFilterPreferences {
  approvals: boolean;
  systemAlerts: boolean;
  reconciliation: boolean;
  auditReports: boolean;
  roleUpdates: boolean;
  passwordEvents: boolean;
}

export interface CategoryPreferences {
  CHECKER: boolean;
  MAKER: boolean;
  RECONCILIATION: boolean;
  ROLLBACK: boolean;
  REPORTS: boolean;
  SFTP_FAILURE: boolean;
  PASSWORD: boolean;
  DATARETRIEVAL: boolean;
  LOGIN_OTP: boolean;
}

export interface NotificationPreferences {
  soundEnabled: boolean;
  browserNotificationsEnabled: boolean;
  emailFilters: EmailFilterPreferences;
  categories: CategoryPreferences;
  doNotDisturbUntil: string | null; // ISO date string
}

const PREFS_KEY = 'notification_preferences_v2';

const DEFAULT_PREFS: NotificationPreferences = {
  soundEnabled: true,
  browserNotificationsEnabled: true,
  emailFilters: {
    approvals: true,
    systemAlerts: true,
    reconciliation: true,
    auditReports: true,
    roleUpdates: false,
    passwordEvents: false,
  },
  categories: {
    CHECKER: true,
    MAKER: true,
    RECONCILIATION: true,
    ROLLBACK: true,
    REPORTS: true,
    SFTP_FAILURE: true,
    PASSWORD: false,
    DATARETRIEVAL: true,
    LOGIN_OTP: false,
  },
  doNotDisturbUntil: null,
};

@Injectable({ providedIn: 'root' })
export class NotificationPreferencesService {
  private prefs$ = new BehaviorSubject<NotificationPreferences>(this.load());

  readonly preferences$ = this.prefs$.asObservable();

  constructor(private toastService: NotificationToastService) {}

  get snapshot(): NotificationPreferences {
    return this.prefs$.getValue();
  }

  private load(): NotificationPreferences {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  private save(prefs: NotificationPreferences): void {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    this.prefs$.next(prefs);

    // Keep the existing NotificationToastService sound state in sync
    if (prefs.soundEnabled) {
      this.toastService.enableSound();
    } else {
      this.toastService.disableSound();
    }
  }

  toggleSound(): void {
    const p = { ...this.snapshot };
    p.soundEnabled = !p.soundEnabled;
    this.save(p);
    if (p.soundEnabled) {
      this.toastService.playSound();
    }
  }

  toggleBrowserNotifications(): void {
    const p = { ...this.snapshot };
    p.browserNotificationsEnabled = !p.browserNotificationsEnabled;
    this.save(p);
  }

  updateEmailFilters(filters: Partial<EmailFilterPreferences>): void {
    const p = { ...this.snapshot };
    p.emailFilters = { ...p.emailFilters, ...filters };
    this.save(p);
  }

  toggleEmailFilter(key: keyof EmailFilterPreferences): void {
    const p = { ...this.snapshot };
    p.emailFilters = { ...p.emailFilters, [key]: !p.emailFilters[key] };
    this.save(p);
  }

  updateCategories(cats: Partial<CategoryPreferences>): void {
    const p = { ...this.snapshot };
    p.categories = { ...p.categories, ...cats };
    this.save(p);
  }

  toggleCategory(key: keyof CategoryPreferences): void {
    const p = { ...this.snapshot };
    p.categories = { ...p.categories, [key]: !p.categories[key] };
    this.save(p);
  }

  setDoNotDisturb(until: string | null): void {
    const p = { ...this.snapshot };
    p.doNotDisturbUntil = until;
    this.save(p);
  }

  resetToDefaults(): void {
    this.save({ ...DEFAULT_PREFS });
  }

  isDoNotDisturbActive(): boolean {
    const until = this.snapshot.doNotDisturbUntil;
    if (!until) return false;
    return new Date(until) > new Date();
  }
}
