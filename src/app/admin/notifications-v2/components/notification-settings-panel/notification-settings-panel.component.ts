import {
  Component, Input, ChangeDetectionStrategy, ChangeDetectorRef, OnInit, OnDestroy
} from '@angular/core';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import {
  NotificationPreferencesService,
  NotificationPreferences,
  EmailFilterPreferences,
  CategoryPreferences,
} from '../../data/notification-preferences.service';

interface CategoryRow {
  key: keyof CategoryPreferences;
  label: string;
  description: string;
  icon: string;
  iconColor: string;
  iconBg: string;
}

interface EmailRow {
  key: keyof EmailFilterPreferences;
  label: string;
  description: string;
}

@Component({
  selector: 'app-notification-settings-panel',
  templateUrl: './notification-settings-panel.component.html',
  styleUrls: ['./notification-settings-panel.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class NotificationSettingsPanelComponent implements OnInit, OnDestroy {
  @Input() prefsService!: NotificationPreferencesService;

  private destroy$ = new Subject<void>();

  prefs!: NotificationPreferences;

  dndValue = '';   

  readonly categoryRows: CategoryRow[] = [
    { key: 'CHECKER',        label: 'Checker Approvals',    description: 'Requests awaiting your review',        icon: 'check-circle',   iconColor: 'var(--dark-blue)', iconBg: '#dbeafe' },
    { key: 'MAKER',          label: 'Maker Initiations',    description: 'Actions you or others have initiated',  icon: 'user-check',     iconColor: '#16a34a',          iconBg: '#dcfce7' },
    { key: 'SFTP_FAILURE',   label: 'SFTP / File Failures', description: 'File transfer and ingestion errors',    icon: 'alert-triangle', iconColor: '#d97706',          iconBg: '#fef3c7' },
    { key: 'PASSWORD',       label: 'Password Events',      description: 'Reset, change, and expiry notices',     icon: 'lock',           iconColor: '#7c3aed',          iconBg: '#ede9fe' },
  ];

  constructor(private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.prefsService.preferences$
      .pipe(takeUntil(this.destroy$))
      .subscribe(p => {
        this.prefs = p;
        this.cdr.markForCheck();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  toggleSound(): void { this.prefsService.toggleSound(); }
  toggleBrowser(): void { this.prefsService.toggleBrowserNotifications(); }
  toggleCategory(k: keyof CategoryPreferences): void { this.prefsService.toggleCategory(k); }
  toggleEmail(k: keyof EmailFilterPreferences): void { this.prefsService.toggleEmailFilter(k); }

  enableAllCategories(): void {
    const all: Partial<CategoryPreferences> = {};
    this.categoryRows.forEach(r => (all[r.key] = true));
    this.prefsService.updateCategories(all);
  }

  disableAllCategories(): void {
    const none: Partial<CategoryPreferences> = {};
    this.categoryRows.forEach(r => (none[r.key] = false));
    this.prefsService.updateCategories(none);
  }

  setDnd(): void {
    if (this.dndValue) {
      this.prefsService.setDoNotDisturb(new Date(this.dndValue).toISOString());
    }
  }

  clearDnd(): void {
    this.dndValue = '';
    this.prefsService.setDoNotDisturb(null);
  }

  isDndActive(): boolean { return this.prefsService.isDoNotDisturbActive(); }

  resetAll(): void { this.prefsService.resetToDefaults(); }

  allCategoriesOn(): boolean {
    return this.categoryRows.every(r => this.prefs.categories[r.key]);
  }

  countActive(): number {
    return this.categoryRows.filter(r => this.prefs.categories[r.key]).length;
  }
}
