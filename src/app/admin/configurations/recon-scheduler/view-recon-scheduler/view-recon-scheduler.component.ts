import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { MatDialog } from '@angular/material/dialog';
import { Observable, Subject, forkJoin, takeUntil } from 'rxjs';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import {
  ReconSchedule,
  ReconSchedulerService,
  RunOutcome,
  ScheduleRun
} from '../recon-scheduler.service';

@Component({
  standalone: false,
  selector: 'app-view-recon-scheduler',
  templateUrl: './view-recon-scheduler.component.html',
  styleUrl: './view-recon-scheduler.component.sass'
})
export class ViewReconSchedulerComponent implements OnInit, OnDestroy {
  private readonly destroy$ = new Subject<void>();
  schedule!: ReconSchedule;
  runs: ScheduleRun[] = [];
  loading = true;
  isWorking = false;
  headerTitle = 'Recon Schedule Details';
  headerSubtitle = 'View configuration and execution history';
  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  reconSchedulerFeatures?: {
    leftColumn: { label: string; value: string; clickable?: boolean }[];
    rightColumn: { label: string; value: string; clickable?: boolean }[];
  };

  @ViewChild(ViewDetailsComponent)
  viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
    private service: ReconSchedulerService,
    private notifications: NotificationToastService
  ) { }

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (Number.isFinite(id) && id > 0) {
      this.loadSchedule(id);
    } else {
      this.router.navigate(['/admin/configurations/recon-scheduler']);
    }
  }

  private loadSchedule(id: number): void {
    this.loading = true;
    forkJoin({
      schedule: this.service.getById(id),
      runs: this.service.getRuns(id, 0, 20)
    }).pipe(takeUntil(this.destroy$)).subscribe({
      next: ({ schedule, runs }) => {
        this.schedule = schedule;

        this.reconSchedulerFeatures = {
          leftColumn: [
            { label: 'Session', value: schedule.sessionName || 'No session' },
            { label: 'Frequency', value: schedule.frequency },
            { label: 'Run time', value: schedule.timeOfDay },
            { label: 'Days of week', value: schedule.daysOfWeek?.join(', ') || 'N/A' },
            { label: 'Monthly run day', value: schedule.lastDayOfMonth ? 'Last day of month' : String(schedule.dayOfMonth || 'N/A') },
            { label: 'Active period', value: `${schedule.activeFrom || 'No start'} - ${schedule.activeUntil || 'No end'}` },
            { label: 'Reconciliation date mode', value: schedule.reconDateMode },
            { label: 'Range days', value: String(schedule.rangeDays || 'N/A') },
          ],
          rightColumn: [
            { label: 'Skip weekends', value: schedule.skipWeekends ? 'True' : 'False' },
            { label: 'Skip dates', value: schedule.skipDates?.join(', ') || 'None' },
            { label: 'File-missing policy', value: schedule.onFileMiss },
            { label: 'Date-mismatch policy', value: schedule.onDateMismatch },
            { label: 'Recipients', value: schedule.recipientEmails?.join(', ') || 'N/A' },
            { label: 'Next run', value: this.formatReconDateTime(schedule.nextRunAt) || 'N/A' },
            { label: 'Last outcome', value: schedule.lastRunOutcome || schedule.lastOutcome || 'N/A' }
          ]
        };

        this.runs = runs.data.map(run => ({
          ...run,
          scheduledFor: this.formatReconDateTime(run.scheduledFor || ''),
          startedAt: this.formatReconDateTime(run.startedAt || '')
        }));
        this.buildView();
        this.loading = false;
        this.isWorking = false;
      },
      error: error => {
        this.loading = false;
        this.isWorking = false;
        this.notifications.alertError(error.error?.message || 'Failed to load recon schedule');
      }
    });
  }

  private buildView(): void {
    this.leftColumnFields = [
      { label: 'Module Type', value: this.schedule.moduleName },
      { label: 'Status', value: this.schedule.status, type: 'badge' }
    ];
    this.rightColumnFields = [
      { label: 'Created at', value: this.formatReconDateTime(this.schedule.createdAt) },
      { label: 'Created by', value: this.schedule.createdBy || 'N/A' },
    ];
    this.entityActions = [
      {
        label: 'Edit',
        icon: 'edit',
        onClick: () => this.edit()
      },
      // {
      //   label: 'Run now',
      //   icon: 'play_arrow',
      //   onClick: () => this.runNow()
      // },
      // {
      //   label: this.schedule.status === 'PAUSED' ? 'Resume' : 'Pause',
      //   icon: this.schedule.status === 'PAUSED' ? 'play_circle' : 'pause_circle',
      //   onClick: () => this.toggleStatus()
      // }
    ];
    this.tabs = [{
      label: 'Run history',
      icon: 'clock-svgrepo-com.svg',
      data: this.runs,
      columns: [
        { label: 'Trigger Type', field: 'triggerType' },
        { label: 'Triggered By', field: 'triggeredBy' },
        { label: 'Attempt', field: 'attempt' },
        { label: 'Scheduled for', field: 'scheduledFor', type: 'date' },
        { label: 'Started at', field: 'startedAt', type: 'date' },
        { label: 'Outcome', field: 'outcome', type: 'badge' },
        { label: 'Message', field: 'message' }
      ],
      actions: [{
        label: 'Retry',
        icon: 'replay',
        onClick: (run: ScheduleRun) => this.retry(run),
        show: (run: ScheduleRun) => this.canRetry(run)
      }]
    }];
  }

  formatReconDateTime(dateTimeString: string): string {
    if (!dateTimeString) return '-';
    
    try {
      // Handle format like "2026-03-19 10:33:49"
      const date = new Date(dateTimeString);
      if (!isNaN(date.getTime())) {
        const year = date.getFullYear();
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        const hours = date.getHours().toString().padStart(2, '0');
        const minutes = date.getMinutes().toString().padStart(2, '0');
        return `${year}-${month}-${day}, ${hours}:${minutes}`;
      }
      
      // Fallback to string parsing
      const parts = dateTimeString.split(' ');
      if (parts.length === 2) {
        const datePart = parts[0];
        const timePart = parts[1].substring(0, 5);
        return `${datePart}, ${timePart}`;
      }
      return dateTimeString;
    } catch (e) {
      return dateTimeString;
    }
  }

  private canRetry(run: ScheduleRun): boolean {
    return [RunOutcome.FAILED, RunOutcome.BUSY, RunOutcome.INTERRUPTED].includes(run.outcome);
  }

  back(): void {
    this.router.navigate(['/admin/configurations/recon-scheduler']);
  }

  edit(): void {
    this.router.navigate(['/admin/configurations/recon-scheduler/edit', this.schedule.id]);
  }

  runNow(): void {
    this.confirmAction(
      'Run Recon Now',
      'Start a reconciliation run now for this schedule?',
      'Run now',
      () => this.service.runNow(this.schedule.id),
      'Recon run has been queued',
      'Failed to start recon run'
    );
  }

  toggleStatus(): void {
    const resume = this.schedule.status === 'PAUSED';
    const verb = resume ? 'resume' : 'pause';
    this.confirmAction(
      `${resume ? 'Resume' : 'Pause'} Recon Schedule`,
      `Are you sure you want to ${verb} this recon schedule?`,
      resume ? 'Resume' : 'Pause',
      () => resume ? this.service.resume(this.schedule.id) : this.service.pause(this.schedule.id),
      `Schedule ${resume ? 'resumed' : 'paused'}`,
      'Failed to update schedule status'
    );
  }

  retry(run: ScheduleRun): void {
    this.confirmAction(
      'Retry Recon Run',
      `Retry run #${run.id}? A new run will be queued.`,
      'Retry',
      () => this.service.retry(run.id),
      'Retry has been queued',
      'Failed to retry recon run'
    );
  }

  private confirmAction(title: string, message: string, confirmText: string, action: () => Observable<unknown>,
    successMessage: string, errorMessage: string): void {
    this.dialog.open(ConfirmDialogComponent, {
      width: '520px',
      data: { title, message, confirmText, cancelText: 'Cancel' }
    }).afterClosed().pipe(takeUntil(this.destroy$)).subscribe(confirmed => {
      if (!confirmed) {
        return;
      }
      this.isWorking = true;
      action().pipe(takeUntil(this.destroy$)).subscribe({
        next: () => {
          this.notifications.alertSuccess(successMessage);
          this.refresh();
        },
        error: error => {
          this.isWorking = false;
          this.notifications.alertError(error.error?.message || errorMessage);
        }
      });
    });
  }

  private refresh(): void {
    this.loadSchedule(this.schedule.id);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
