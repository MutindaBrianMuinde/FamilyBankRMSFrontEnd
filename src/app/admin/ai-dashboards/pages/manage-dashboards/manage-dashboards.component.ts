import { Component, OnInit, OnDestroy } from '@angular/core';
import { Router } from '@angular/router';
import { ToastrService } from 'ngx-toastr';
import { Subject } from 'rxjs';
import { takeUntil, finalize } from 'rxjs/operators';
import { AiDashboardService } from '../../services/ai-dashboard.service';
import { AiDashboardSessionService } from 'src/app/core/service/ai-dashboard-session.service';
import { SavedDashboard, UpdateDashboardRequest } from 'src/app/data/types/saved-dashboard.types';

@Component({
  selector: 'app-manage-dashboards',
  standalone: false,
  templateUrl: './manage-dashboards.component.html',
})
export class ManageDashboardsComponent implements OnInit, OnDestroy {

  dashboards: SavedDashboard[] = [];
  isLoading = false;
  totalCount = 0;

  // Rename dialog state
  showRenameDialog = false;
  renamingDashboard: SavedDashboard | null = null;
  renameValue = '';
  renameDescription = '';
  isSavingRename = false;

  // Delete confirm state
  showDeleteConfirm = false;
  deletingDashboard: SavedDashboard | null = null;
  isDeleting = false;

  private destroy$ = new Subject<void>();

  constructor(
    private api: AiDashboardService,
    private sessionService: AiDashboardSessionService,
    private router: Router,
    private toastr: ToastrService,
  ) {}

  ngOnInit(): void {
    this.load();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  load(): void {
    this.isLoading = true;
    this.api.listDashboards().pipe(
      takeUntil(this.destroy$),
      finalize(() => this.isLoading = false),
    ).subscribe({
      next: (res) => {
        this.dashboards = res.dashboards ?? [];
        this.totalCount = res.totalCount ?? 0;
      },
      error: () => {
        // Backend not yet implemented — silent fail, show empty state
        this.dashboards = [];
      },
    });
  }

  // ── Open ─────────────────────────────────────────────────────────────────

  openDashboard(dashboard: SavedDashboard): void {
    this.sessionService.openSavedDashboard(dashboard);
    this.router.navigate(['/recon-dashboard/home']);
  }

  // ── Create new ───────────────────────────────────────────────────────────

  createNew(): void {
    this.router.navigate(['/recon-dashboard/home'], { state: { openNewCanvas: true } });
  }

  // ── Rename ───────────────────────────────────────────────────────────────

  startRename(dashboard: SavedDashboard): void {
    this.renamingDashboard = dashboard;
    this.renameValue = dashboard.name;
    this.renameDescription = dashboard.description ?? '';
    this.showRenameDialog = true;
  }

  confirmRename(): void {
    if (!this.renamingDashboard || !this.renameValue.trim()) return;
    const req: UpdateDashboardRequest = {
      name: this.renameValue.trim(),
      description: this.renameDescription.trim() || undefined,
    };
    this.isSavingRename = true;
    this.api.updateDashboard(this.renamingDashboard.id, req).pipe(
      takeUntil(this.destroy$),
      finalize(() => this.isSavingRename = false),
    ).subscribe({
      next: (updated) => {
        const idx = this.dashboards.findIndex(d => d.id === updated.id);
        if (idx !== -1) this.dashboards[idx] = updated;
        this.sessionService.updateTabLabel(updated.id, updated.name);
        this.toastr.success('Dashboard renamed.', 'Success');
        this.cancelRename();
      },
      error: () => this.toastr.error('Could not rename dashboard.', 'Error'),
    });
  }

  cancelRename(): void {
    this.showRenameDialog = false;
    this.renamingDashboard = null;
    this.renameValue = '';
  }

  // ── Delete ────────────────────────────────────────────────────────────────

  startDelete(dashboard: SavedDashboard): void {
    this.deletingDashboard = dashboard;
    this.showDeleteConfirm = true;
  }

  confirmDelete(): void {
    if (!this.deletingDashboard) return;
    this.isDeleting = true;
    this.api.deleteDashboard(this.deletingDashboard.id).pipe(
      takeUntil(this.destroy$),
      finalize(() => this.isDeleting = false),
    ).subscribe({
      next: () => {
        this.dashboards = this.dashboards.filter(d => d.id !== this.deletingDashboard!.id);
        this.totalCount = Math.max(0, this.totalCount - 1);
        this.toastr.success('Dashboard deleted.', 'Success');
        this.cancelDelete();
      },
      error: () => this.toastr.error('Could not delete dashboard.', 'Error'),
    });
  }

  cancelDelete(): void {
    this.showDeleteConfirm = false;
    this.deletingDashboard = null;
  }

  // ── Skeleton array for loading state ─────────────────────────────────────
  get skeletonItems(): number[] {
    return Array(6).fill(0);
  }
}
