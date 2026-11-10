import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subject, takeUntil } from 'rxjs';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ReconSchedule, ReconSchedulerService } from '../recon-scheduler.service';
import { ModuleTypeHandlerService } from '../../glconfigs/services/module-type-handler.service';

@Component({
  selector: 'app-recon-scheduler',
  standalone: false,
  templateUrl: './recon-scheduler.component.html',
  styleUrl: './recon-scheduler.component.sass',
})
export class ReconSchedulerComponent implements OnInit, OnDestroy {
  schedules: ReconSchedule[] = [];
  isLoading = true;
  page = 0;
  pageSize = 20;
  selectedModuleTypeId: number | null = null;

  totalDataCount = 0;
  searchTerm = '';
  private readonly destroy$ = new Subject<void>();

  private readonly baseColumns = [
    { label: "#", field: "index" },
    { label: 'Module Type', field: 'moduleName' },
    { label: 'Frequency', field: 'frequency' },
    { label: 'Run time', field: 'timeOfDay' },
    { label: 'Next run', field: 'nextRunAt', type: 'date' },
    { label: 'Last outcome', field: 'lastOutcome' },
    { label: 'Status', field: 'status', type: 'badge' }
  ];

  columns = [...this.baseColumns];

  readonly actions = [
    { 
      label: 'View', 
      icon: 'visibility', 
      onClick: (row: ReconSchedule) => this.view(row) 
    },
    { 
      label: 'Edit', 
      icon: 'edit', 
      onClick: (row: ReconSchedule) => this.edit(row) 
    },
    { 
      label: 'Run now', 
      icon: 'play_arrow', 
      onClick: (row: ReconSchedule) => this.confirmRunNow(row) 
    },
    {
      label: 'Pause',
      icon: 'pause_circle',
      show: (row: ReconSchedule) => row.status === 'ACTIVE',
      onClick: (row: ReconSchedule) => this.confirmToggleStatus(row, false)
    },
    {
      label: 'Resume',
      icon: 'fast_forward',
      show: (row: ReconSchedule) => row.status === 'PAUSED',
      onClick: (row: ReconSchedule) => this.confirmToggleStatus(row, true)
    },
    { 
      label: 'Delete', 
      icon: 'delete', 
      onClick: (row: ReconSchedule) => this.confirmDelete(row) 
    }
  ];

  constructor(
    private service: ReconSchedulerService,
    private router: Router,
    private dialog: MatDialog,
    private notifications: NotificationToastService,
    public moduleTypeHandler: ModuleTypeHandlerService,
  ) { }

  ngOnInit(): void {
    this.moduleTypeHandler.loadModuleTypes(
      () => {
        this.loadSchedules();
      },
      (err) => {
        this.notifications.alertError('Failed to load module types');
        this.isLoading = false;
      }
    );
  }

  get moduleTypes() {
    return this.moduleTypeHandler.moduleTypes;
  }

  get moduleTypeOptions() {
    return this.moduleTypeHandler.moduleTypeOptions;
  }

  get filteredSchedules(): ReconSchedule[] {
    const term = this.searchTerm.trim().toLowerCase();
    if (!term) {
      return this.schedules;
    }
    return this.schedules.filter(schedule =>
      [
        schedule.moduleTypeName,
        schedule.sessionName,
        schedule.frequency,
        schedule.status,
        schedule.lastRunOutcome || schedule.lastOutcome
      ].some(value => String(value || '').toLowerCase().includes(term))
    );
  }

  private updateColumns(showSession: boolean): void {
    if (showSession) {
      const cols = [...this.baseColumns];
      cols.splice(2, 0, { label: "Session", field: "sessionName" });
      this.columns = cols;
    } else {
      this.columns = [...this.baseColumns];
    }
  }

  loadSchedules(): void {
    this.isLoading = true;
    this.service.getAll(undefined, this.page, this.pageSize).pipe(takeUntil(this.destroy$)).subscribe({
      next: response => {
        const result = response?.result ?? response?.entity ?? response;
        const data = result?.data ?? result?.content ?? (Array.isArray(result) ? result : []);
        this.schedules = data.map((schedule: ReconSchedule) => ({
          ...schedule,
          lastOutcome: schedule.lastOutcome || schedule.lastRunOutcome
        }));

        // Check if any records have sessions
        const hasAnySessions = this.schedules.some(r => r.sessionName !== null);
        this.updateColumns(hasAnySessions);
        this.totalDataCount = result?.totalItems ?? result?.totalElements ?? data.length;
        this.isLoading = false;
      },
      error: error => {
        this.isLoading = false;
        this.notifications.alertError(error.error?.message || 'Failed to load recon schedules');
      }
    });
  }

  onSearch(term: string): void {
    this.searchTerm = term;
  }

  pageChangeEvent(event: { pageNumber: number; pageSize: number }): void {
    this.page = event.pageNumber;
    this.pageSize = event.pageSize;
    this.loadSchedules();
  }

  onModuleTypeFilterChange(moduleTypeId: number | null): void {
    this.selectedModuleTypeId = moduleTypeId;
    this.loadSchedules();
  }

  add(): void {
    this.router.navigate(['/admin/configurations/recon-scheduler/add']);
  }

  view(schedule: ReconSchedule): void {
    this.router.navigate(['/admin/configurations/recon-scheduler/view', schedule.id]);
  }

  edit(schedule: ReconSchedule): void {
    this.router.navigate(['/admin/configurations/recon-scheduler/edit', schedule.id]);
  }

  confirmRunNow(schedule: ReconSchedule): void {
    this.confirmScheduleAction(
      'Run Recon Now',
      `Start a reconciliation run now for "${schedule.moduleTypeName || `Module ${schedule.moduleTypeId}`}"?`,
      'Run now',
      () => this.service.runNow(schedule.id),
      'Recon run has been queued',
      'Failed to start recon run'
    );
  }

  confirmToggleStatus(schedule: ReconSchedule, resume: boolean): void {
    const action = resume ? 'resume' : 'pause';
    this.confirmScheduleAction(
      `${resume ? 'Resume' : 'Pause'} Recon Schedule`,
      `Are you sure you want to ${action} this recon schedule?`,
      resume ? 'Resume' : 'Pause',
      () => resume ? this.service.resume(schedule.id) : this.service.pause(schedule.id),
      `Recon schedule ${resume ? 'resumed' : 'paused'}`,
      `Failed to ${action} recon schedule`
    );
  }

  private confirmScheduleAction(title: string, message: string, confirmText: string, action: () => Observable<unknown>,
    successMessage: string, errorMessage: string): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '520px',
      data: { 
        title, 
        message, 
        confirmText, 
        cancelText: 'Cancel' 
      }
    }).afterClosed().pipe(takeUntil(this.destroy$)).subscribe(confirmed => {
      if (!confirmed) {
        return;
      }
      action().pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.notifications.alertSuccess(successMessage);
          this.loadSchedules();
        },
        error: error => this.notifications.alertError(error.error?.message || errorMessage)
      });
    });
  }

  confirmDelete(schedule: ReconSchedule): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '520px',
      data: {
        title: 'Delete Recon Schedule',
        message: 'Delete this schedule and its run history? This action cannot be undone.',
        confirmText: 'Delete',
        cancelText: 'Cancel'
      }
    }).afterClosed().pipe(takeUntil(this.destroy$)).subscribe(confirmed => {
      if (!confirmed) {
        return;
      }
      this.service.delete(schedule.id).pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.notifications.alertSuccess('Recon schedule deleted');
          this.loadSchedules();
        },
        error: error => this.notifications.alertError(error.error?.message || 'Failed to delete recon schedule')
      });
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
