import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

import {
  DatabridgeService,
  IngestionProfile,
  ProfileType,
  StubType,
} from '../../databridge.service';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

@Component({
  standalone: false,
  selector: 'app-ingestion-profiles',
  templateUrl: './ingestion-profiles.component.html',
  styleUrls: ['./ingestion-profiles.component.scss'],
})
export class IngestionProfilesComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();

  isLoading = false;
  profiles: IngestionProfile[] = [];
  filteredProfiles: IngestionProfile[] = [];
  searchTerm = '';
  activeFilter: ProfileType | 'ALL' = 'ALL';

  readonly profileTypeFilters: { value: ProfileType | 'ALL'; label: string; icon: string }[] = [
    { value: 'ALL',        label: 'All',        icon: 'apps' },
    { value: 'SQL_QUERY',  label: 'SQL Query',  icon: 'terminal' },
    { value: 'FILE_PULL',  label: 'File Pull',  icon: 'folder_open' },
    { value: 'API_CALL',   label: 'API Call',   icon: 'api' },
    { value: 'EMAIL_PULL', label: 'Email Pull', icon: 'mail_outline' },
  ];

  constructor(
    private svc: DatabridgeService,
    private router: Router,
    private toast: NotificationToastService,
  ) {}

  ngOnInit(): void { this.load(); }
  ngOnDestroy(): void { this.destroy$.next(); this.destroy$.complete(); }

  load(): void {
    this.isLoading = true;
    this.svc.getProfiles().pipe(takeUntil(this.destroy$)).subscribe({
      next: (p) => { this.profiles = p; this.applyFilter(); this.isLoading = false; },
      error: () => { this.toast.alertError('Failed to load ingestion profiles'); this.isLoading = false; },
    });
  }

  applyFilter(): void {
    let result = [...this.profiles];
    if (this.activeFilter !== 'ALL') {
      result = result.filter(p => p.profileType === this.activeFilter);
    }
    if (this.searchTerm.trim()) {
      const t = this.searchTerm.toLowerCase();
      result = result.filter(p =>
        p.name.toLowerCase().includes(t) ||
        p.stubName.toLowerCase().includes(t) ||
        (p.description ?? '').toLowerCase().includes(t),
      );
    }
    this.filteredProfiles = result;
  }

  setFilter(f: ProfileType | 'ALL'): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  openNew(): void {
    this.router.navigate(['/admin/databridge/ingestion-profiles/new']);
  }

  openEdit(p: IngestionProfile): void {
    this.router.navigate(['/admin/databridge/ingestion-profiles', p.id, 'edit']);
  }

  onDelete(p: IngestionProfile): void {
    if (!confirm(`Delete profile "${p.name}"?`)) return;
    this.svc.deleteProfile(p.id).pipe(takeUntil(this.destroy$)).subscribe({
      next: () => { this.toast.alertSuccess('Profile deleted'); this.load(); },
      error: () => this.toast.alertError('Failed to delete profile'),
    });
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  getProfileTypeLabel(t: ProfileType): string {
    const map: Record<ProfileType, string> = {
      SQL_QUERY:  'SQL Query',
      FILE_PULL:  'File Pull',
      API_CALL:   'API Call',
      EMAIL_PULL: 'Email Pull',
    };
    return map[t] ?? t;
  }

  getProfileTypeIcon(t: ProfileType): string {
    const map: Record<ProfileType, string> = {
      SQL_QUERY:  'terminal',
      FILE_PULL:  'folder_open',
      API_CALL:   'api',
      EMAIL_PULL: 'mail_outline',
    };
    return map[t] ?? 'device_hub';
  }

  getProfileTypeColor(t: ProfileType): string {
    const map: Record<ProfileType, string> = {
      SQL_QUERY:  'bg-indigo-100 text-indigo-700',
      FILE_PULL:  'bg-blue-100 text-blue-700',
      API_CALL:   'bg-emerald-100 text-emerald-700',
      EMAIL_PULL: 'bg-purple-100 text-purple-700',
    };
    return map[t] ?? 'bg-gray-100 text-gray-600';
  }

  getStubIcon(t: StubType): string {
    const map: Record<string, string> = {
      DATABASE: 'storage', SFTP: 'folder_open', EMAIL: 'mail_outline', API: 'api',
    };
    return map[t] ?? 'device_hub';
  }

  getStatusClass(s: string): string {
    const map: Record<string, string> = {
      SUCCESS: 'text-[#2A5CAA] bg-[#2A5CAA]/10',
      FAILED:  'text-red-500 bg-red-50',
      RUNNING: 'text-white bg-[#2A5CAA]',
    };
    return map[s] ?? 'text-gray-500 bg-gray-100';
  }

  countByType(t: ProfileType): number {
    return this.profiles.filter(p => p.profileType === t).length;
  }
}
