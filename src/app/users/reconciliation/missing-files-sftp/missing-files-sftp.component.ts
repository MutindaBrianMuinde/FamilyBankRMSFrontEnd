import { Component, Inject, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { DownloadFiles } from '../missing-files-dialog/download-files';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

export interface MissingFilesDialogData {
  title?: string;
  message: string;
  defaultDate?: string;
  sourceType?: string;
  sourceLocationId?: number;
  matchingSources?: any[];
  moduleName?: string;
  canInitiate?: boolean;
  filterSourceTypes?: string[];
}

export interface FileSourceWithStatus {
  id: number;
  sourceType: string;
  localPath: string;
  remotePath: string;
  fileName: string;
  glMaintenanceId: number;
  glNumber: string;
  glName: string;
  reconFileConfigId: number;
  username?: string;
  hasDateFormat?: boolean;
  isDownloading: boolean;
  isDownloaded: boolean;
  downloadError?: string;
  downloadFailed: boolean;
  progressPercent?: number;
  displayedProgress?: number;
  jobId?: string;
  configSourceType?: string;
}

@Component({
  selector: 'app-missing-files-sftp',
  standalone: true,
  imports: [
      CommonModule,
      MatDialogModule,
      MatButtonModule,
      MatIconModule
    ],
  templateUrl: './missing-files-sftp.component.html',
  styleUrl: './missing-files-sftp.component.sass',
})
export class MissingFilesSftpComponent implements OnDestroy {
  selectedDate: string = '';
  isLoading = false;
  matchingSources: FileSourceWithStatus[] = [];
  filteredSources: FileSourceWithStatus[] = [];
  downloadSuccess = false;
  canInitiate = false;
  allFilesDownloaded = false;
  downloadProgress = 0;
  totalFiles = 0;
  downloadedFiles = 0;
  failedFilesCount = 0;
  private isDownloading = false;
  private destroy$ = new Subject<void>();
  private progressClients: Map<number, Client> = new Map();
  private progressAnimationTimers: Map<number, ReturnType<typeof setInterval>> = new Map();

  constructor(
    public dialogRef: MatDialogRef<MissingFilesSftpComponent>,
    @Inject(MAT_DIALOG_DATA) public data: MissingFilesDialogData,
    private snackbar: NotificationToastService,
    private cdr: ChangeDetectorRef,
    private downloadService: DownloadFiles,
    private dialog: MatDialog,
  ) {
    this.selectedDate = this.normalizeDate(data.defaultDate) || this.formatDateForInput(new Date());
    
    this.matchingSources = (data.matchingSources || []).map((source: any) => ({
      ...source,
      isDownloading: false,
      isDownloaded: false,
      downloadError: undefined,
      downloadFailed: false,
      hasDateFormat: source.hasDateFormat || false,
      configSourceType: source.configSourceType || source.sourceType || '',
      progressPercent: 0,
      displayedProgress: 0
    }));
    
    this.applyFilter();
    this.canInitiate = data.canInitiate || false;
    this.updateProgress();
  }

  private applyFilter(): void {
    const filterSourceTypes = this.data.filterSourceTypes || [];
    
    if (filterSourceTypes.length > 0) {
      // Convert all to uppercase for case-insensitive comparison
      const filterTypesUpper = filterSourceTypes.map(t => t.toUpperCase());
      
      this.filteredSources = this.matchingSources.filter(source => {
        const sourceType = (source.sourceType || '').toUpperCase();
        const configType = (source.configSourceType || '').toUpperCase();
        
        // Check if either sourceType or configSourceType matches any filter type
        return filterTypesUpper.some(filterType => 
          sourceType === filterType || configType === filterType
        );
      });
      
      // If no sources match the filter, show all but add a warning
      if (this.filteredSources.length === 0) {
        this.filteredSources = [...this.matchingSources];
        this.snackbar.alertInfo(`No matching sources found for the specified source types. Showing all sources.`);
      }
    } else {
      this.filteredSources = [...this.matchingSources];
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.progressClients.forEach(client => client.active && client.deactivate());
    this.progressClients.clear();
    this.progressAnimationTimers.forEach(timer => clearInterval(timer));
    this.progressAnimationTimers.clear();
  }

  onCancel(): void {
    if (this.isLoading || this.isAnyFileDownloading()) {
      this.snackbar.alertInfo('Please wait for downloads to complete');
      return;
    }
    this.dialogRef.close({ confirmed: false });
  }

  async downloadFileSource(source: FileSourceWithStatus): Promise<void> {
    if (!source || !source.id || source.isDownloading || source.isDownloaded) {
      return;
    }

    if (!this.selectedDate || !/^\d{4}-\d{2}-\d{2}$/.test(this.selectedDate)) {
      this.snackbar.alertError('Select a valid date before downloading');
      return;
    }

    source.isDownloading = true;
    source.downloadError = undefined;
    source.downloadFailed = false;
    source.progressPercent = 0;
    source.displayedProgress = 0;
    this.isDownloading = true;
    this.cdr.detectChanges();

    const jobId = crypto.randomUUID();
    source.jobId = jobId;

    const sourceType = (source.sourceType || 'SFTP').toUpperCase();
    const useFileEndpoint = source.hasDateFormat === true;
    const isAsyncFolder = sourceType === 'SFTP' && !useFileEndpoint;

    this.startProgressAnimation(source);

    if (sourceType === 'SFTP') {
      this.subscribeToProgress(source, jobId);
    }

    try {
      await this.requestDownload(source, sourceType, useFileEndpoint, jobId);

      if (!isAsyncFolder) {
        this.teardownProgress(source);
        this.handleDownloadSuccess(source);
      }

    } catch (error) {
      if (this.isConflict(error)) {
        this.teardownProgress(source);
        const conflictJobId = this.getConflictJobId(error);
        if (conflictJobId) {
          source.jobId = conflictJobId;
        }

        const replace = await this.confirmReplacement(error);
        if (!replace) {
          this.finishCancelledDownload(source);
          return;
        }

        // Keep the original job id and selected values for the confirmed retry.
        const replacementJobId = source.jobId || jobId;
        this.startProgressAnimation(source);
        if (sourceType === 'SFTP') {
          this.subscribeToProgress(source, replacementJobId);
        }

        try {
          await this.requestDownload(source, sourceType, useFileEndpoint, replacementJobId, 'REPLACE');
          if (!isAsyncFolder) {
            this.teardownProgress(source);
            this.handleDownloadSuccess(source);
          }
        } catch (replacementError) {
          this.teardownProgress(source);
          this.handleDownloadError(source, replacementError);
        }
      } else {
        this.teardownProgress(source);
        this.handleDownloadError(source, error);
      }
    }
  }

  private requestDownload(
    source: FileSourceWithStatus,
    sourceType: string,
    useFileEndpoint: boolean,
    jobId: string,
    onConflict?: 'REPLACE'
  ): Promise<unknown> {
    let downloadObservable;

    if (sourceType === 'SFTP') {
      downloadObservable = useFileEndpoint
        ? this.downloadService.downloadSftpFile(source.id, this.selectedDate, jobId, onConflict)
        : this.downloadService.downloadSftpFolder(source.id, this.selectedDate, jobId);
    } else if (sourceType === 'EMAIL') {
      if (!source.username) {
        return Promise.reject(new Error('Email username not found for this source'));
      }
      downloadObservable = this.downloadService.downloadEmailFolder(
        source.username, this.selectedDate, this.selectedDate
      );
    } else {
      return Promise.reject(new Error(`Unsupported source type: ${sourceType}`));
    }

    return firstValueFrom(downloadObservable.pipe(takeUntil(this.destroy$)));
  }

  private isConflict(error: unknown): error is HttpErrorResponse {
    return error instanceof HttpErrorResponse
      ? error.status === 409
      : (error as any)?.status === 409;
  }

  private getConflictJobId(error: HttpErrorResponse): string | undefined {
    const result = error.error?.result;
    return typeof result?.jobId === 'string' ? result.jobId : undefined;
  }

  private async confirmReplacement(error: HttpErrorResponse): Promise<boolean> {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      disableClose: true,
      width: '500px',
      data: {
        title: 'File Already Exists',
        message: `${this.getConflictMessage(error)}\n\nA file for the selected source location and date already exists on the server. Do you want to replace the existing file?`,
        confirmText: 'Replace File',
        cancelText: 'Cancel',
        isWarning: true
      }
    });

    return (await firstValueFrom(dialogRef.afterClosed())) === true;
  }

  private getConflictMessage(error: HttpErrorResponse): string {
    const body = error.error as any;
    const details = body?.result;
    const detailText = details && typeof details === 'object'
      ? Object.entries(details)
          .filter(([key]) => key !== 'jobId')
          .map(([key, value]) => `${key}: ${String(value)}`)
          .join(', ')
      : '';
    return [body?.message, detailText].filter(Boolean).join(' — ') || 'A file conflict was detected.';
  }

  private finishCancelledDownload(source: FileSourceWithStatus): void {
    source.isDownloading = false;
    source.downloadFailed = false;
    source.downloadError = undefined;
    this.isDownloading = false;
    this.updateProgress();
    this.cdr.detectChanges();
  }

  private startProgressAnimation(source: FileSourceWithStatus): void {
    const existingTimer = this.progressAnimationTimers.get(source.id);
    if (existingTimer) {
      clearInterval(existingTimer);
      this.progressAnimationTimers.delete(source.id);
    }

    const timer = setInterval(() => {
      const target = source.progressPercent || 0;
      const current = source.displayedProgress || 0;
      
      if (current < target) {
        const gap = target - current;
        const step = Math.max(1, Math.round(gap * 0.15));
        source.displayedProgress = Math.min(target, current + step);
        this.cdr.detectChanges();
      }
    }, 40);

    this.progressAnimationTimers.set(source.id, timer);
  }

  private subscribeToProgress(source: FileSourceWithStatus, jobId: string): void {
    const client = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws`),
      reconnectDelay: 2000,
      onConnect: () => {
        client.subscribe(`/topic/sftp-progress/${jobId}`, (msg: IMessage) => {
          this.applyJobProgress(source, JSON.parse(msg.body));
        });
      }
    });
    client.activate();
    this.progressClients.set(source.id, client);
  }

  private applyJobProgress(source: FileSourceWithStatus, progress: any): void {
    if (!progress) return;
    
    source.progressPercent = Math.max(0, progress.percentage ?? 0);

    if (progress.status === 'COMPLETED') {
      this.teardownProgress(source);
      this.handleDownloadSuccess(source);
    } else if (progress.status === 'FAILED') {
      this.teardownProgress(source);
      this.handleDownloadError(source, { message: progress.errorMessage || 'Download failed' });
    } else {
      this.cdr.detectChanges();
    }
  }

  private teardownProgress(source: FileSourceWithStatus): void {
    const client = this.progressClients.get(source.id);
    if (client?.active) {
      client.deactivate();
    }
    this.progressClients.delete(source.id);
    
    const timer = this.progressAnimationTimers.get(source.id);
    if (timer) {
      clearInterval(timer);
      this.progressAnimationTimers.delete(source.id);
    }
  }

  private handleDownloadSuccess(source: FileSourceWithStatus): void {
    source.isDownloading = false;
    source.isDownloaded = true;
    source.downloadFailed = false;
    source.progressPercent = 100;
    source.displayedProgress = 100;
    this.downloadSuccess = true;
    this.isDownloading = false;
    
    this.updateProgress();
    this.cdr.detectChanges();
    
    this.snackbar.alertSuccess(
      `File downloaded successfully for ${source.glName || source.glNumber}`
    );
  }

  private handleDownloadError(source: FileSourceWithStatus, err: any): void {
    console.error('Download error:', err);
    
    source.isDownloading = false;
    source.isDownloaded = false;
    source.downloadFailed = true;
    source.downloadError = err?.message || err?.error?.message || 'Failed to download file';
    this.isDownloading = false;
    
    this.updateProgress();
    this.cdr.detectChanges();

    const message = this.isConflict(err)
      ? `${this.getConflictMessage(err)} No automatic retry was attempted.`
      : err?.error?.message || err?.message;
    this.snackbar.alertError(message);
  }

  private updateProgress(): void {
    this.totalFiles = this.filteredSources.length;
    this.downloadedFiles = this.filteredSources.filter(s => s.isDownloaded).length;
    this.failedFilesCount = this.filteredSources.filter(s => s.downloadFailed).length;
    this.downloadProgress = this.totalFiles > 0 ? (this.downloadedFiles / this.totalFiles) * 100 : 0;
    
    this.allFilesDownloaded = this.totalFiles > 0 && this.downloadedFiles === this.totalFiles && this.failedFilesCount === 0;
    this.canInitiate = this.allFilesDownloaded;
  }

  onInitiateRecon(): void {
    this.dialogRef.close({confirmed: true});
  }

  formatDateForInput(date: Date | null): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private normalizeDate(value?: string): string {
    if (!value) return '';
    return value.split('T')[0];
  }

  onClose(): void {
    this.dialogRef.close();
  }

  getDownloadProgressText(): string {
    if (this.totalFiles === 0) return 'No files available';
    if (this.failedFilesCount > 0) {
      return `${this.downloadedFiles} downloaded, ${this.failedFilesCount} failed`;
    }
    return `Downloaded ${this.downloadedFiles} of ${this.totalFiles} files`;
  }

  isAnyFileDownloading(): boolean {
    return this.filteredSources.some(source => source.isDownloading) || this.isDownloading;
  }

  hasAnyFailed(): boolean {
    return this.failedFilesCount > 0;
  }

  async downloadAllFiles(): Promise<void> {
    if (this.isAnyFileDownloading() || this.allFilesDownloaded) {
      return;
    }

    const filesToDownload = this.filteredSources.filter(s => !s.isDownloaded && !s.isDownloading && !s.downloadFailed);
    
    if (filesToDownload.length === 0) {
      this.updateProgress();
      return;
    }

    for (const source of filesToDownload) {
      await this.downloadFileSource(source);
    }
    
    this.updateProgress();
    this.cdr.detectChanges();
  }

  async retryFailedDownloads(): Promise<void> {
    if (this.isAnyFileDownloading()) {
      this.snackbar.alertInfo('Please wait for current downloads to complete');
      return;
    }

    const failedFiles = this.filteredSources.filter(s => s.downloadFailed);
    
    if (failedFiles.length === 0) {
      return;
    }

    for (const source of failedFiles) {
      source.downloadFailed = false;
      source.downloadError = undefined;
      await this.downloadFileSource(source);
    }
    
    this.updateProgress();
    this.cdr.detectChanges();
  }

  getRemainingFilesCount(): number {
    return this.totalFiles - this.downloadedFiles;
  }

  getFilterDisplayText(): string {
    if (this.data.filterSourceTypes && this.data.filterSourceTypes.length > 0) {
      return `Showing ${this.data.filterSourceTypes.join(', ')} sources only`;
    }
    return '';
  }

  getDownloadButtonBackground(source: FileSourceWithStatus): string {
    if (source.isDownloaded) {
      return '#2563eb';
    }
    if (source.isDownloading) {
      const progress = source.displayedProgress || 0;
      return `linear-gradient(to right, #1e4a8f ${progress}%, #2a5caa ${progress}%)`;
    }
    return '#2563eb';
  }

  getDownloadButtonText(source: FileSourceWithStatus): string {
    if (source.isDownloading) {
      return `Downloading ${Math.round(source.displayedProgress || 0)}%`;
    }
    if (source.isDownloaded) {
      return 'Downloaded';
    }
    return 'Download';
  }

  isDownloadButtonDisabled(source: FileSourceWithStatus): boolean {
    return source.isDownloading || source.isDownloaded || this.isDownloading;
  }
}
