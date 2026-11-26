import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ConflictPolicy, ReconService, SftpDownloadResponse } from 'src/app/admin/configurations/recon-status/recon.service';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';

export interface MoveFilesDialogData {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  fileButtonText?: string;
  sourceType: string;
  hasDateFormat?: boolean;
  sourceLocationId?: number;
  jobId?: string;
  username?: string;
}

export interface MoveFilesDialogResult {
  confirmed: boolean;
  dateFrom?: string;
  dateTo?: string;
  moveType?: 'folder' | 'file';
}

@Component({
  selector: 'app-move-files-dialog',
  standalone: false,
  templateUrl: './move-files-dialog.component.html',
  styleUrls: ['./move-files-dialog.component.scss']
})
export class MoveFilesDialogComponent implements OnInit, OnDestroy {
  selectedDate: string = this.formatDateForInput(new Date());
  dateFrom: string = this.formatDateForInput(new Date());
  dateTo: string = this.formatDateForInput(new Date());
  maxDate: string = this.formatDateForInput(new Date());

  isLoading = false;
  isDownloading = false;
  downloadProgress = 0;
  hasDownloadProgress = false;
  downloadComplete = false;
  downloadFailed = false;
  downloadStatus = '';
  responseMessage = '';
  allowedActions: string[] = [];
  showConflictActions = false;
  selectedMoveType: 'file' | 'folder' = 'folder';
  private destroy$ = new Subject<void>();
  private progressAnimationTimer?: ReturnType<typeof setInterval>;
  private displayedProgressPercentage = 0;
  private progressClient?: Client;
  private currentJobId?: string;
  private currentMoveType: 'folder' | 'file' = 'folder';

  constructor(
    public dialogRef: MatDialogRef<MoveFilesDialogComponent>,
    private router: Router,
    private snackbar: NotificationToastService,
    private reconService: ReconService,
    @Inject(MAT_DIALOG_DATA) public data: MoveFilesDialogData
  ) {}

  ngOnInit(): void {
    this.selectedMoveType = this.data.sourceType === 'SFTP' && this.data.hasDateFormat
      ? 'file'
      : 'folder';
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.stopProgressAnimation();
    this.disconnectProgressClient();
  }

  isDateValid(): boolean {
    if (this.data.sourceType === 'EMAIL') {
      return !!(this.dateFrom && this.dateTo && this.dateFrom <= this.dateTo);
    } else {
      return !!this.selectedDate;
    }
  }

  onCancel(): void {
    if (this.isDownloading) {
      this.snackbar.alertInfo('Please wait for the download to complete');
      return;
    }
    this.disconnectProgressClient();
    this.dialogRef.close({ confirmed: false });
    this.router.navigate(["/admin/configurations/src-location/file-sources"]);
  }

  onConfirmDownload(): void {
    if (!this.isDateValid() || this.isDownloading) {
      return;
    }

    this.startDownload(this.selectedMoveType);
  }

  getMoveTypeText(): string {
    return this.selectedMoveType === 'file'
      ? 'Download File'
      : 'Download Folder';
  }

  getMoveTypeIcon(): string {
    return this.selectedMoveType === 'file'
      ? 'description'
      : 'folder';
  }

  onConfirmFolder(): void {
    if (!this.isDateValid() || this.isDownloading) {
      return;
    }
    this.startDownload('folder');
  }

  onConfirmFile(): void {
    if (!this.isDateValid() || this.isDownloading) {
      return;
    }
    this.startDownload('file');
  }

  private startDownload(moveType: 'folder' | 'file'): void {
    this.disconnectProgressClient();
    this.isLoading = true;
    this.isDownloading = true;
    this.currentMoveType = moveType;
    this.downloadProgress = 0;
    this.displayedProgressPercentage = 0;
    this.hasDownloadProgress = false;
    this.downloadComplete = false;
    this.downloadFailed = false;
    this.downloadStatus = 'Starting download...';
    this.responseMessage = '';
    this.clearConflictActions();
    
    // Start progress animation
    this.startProgressAnimation();

    const dateFrom = this.data.sourceType === 'EMAIL' ? this.dateFrom : this.selectedDate;
    const dateTo = this.data.sourceType === 'EMAIL' ? this.dateTo : undefined;

    // Get the appropriate download observable
    let downloadObservable;
    const sourceType = this.data.sourceType;
    const sourceLocationId = this.data.sourceLocationId;
    const jobId = this.data.jobId;
    const username = this.data.username;

    if (sourceType === 'SFTP') {
      if (moveType === 'folder') {
        downloadObservable = this.reconService.downloadSftpFolder(
          sourceLocationId!,
          dateFrom,
          jobId
        );
      } else {
        downloadObservable = this.reconService.downloadSftpFile(sourceLocationId!, dateFrom, jobId);
      }
    } else if (sourceType === 'EMAIL') {
      const dateToStr = dateTo || dateFrom;
      if (!username) {
        this.snackbar.alertError("Email username not found");
        this.isLoading = false;
        this.isDownloading = false;
        this.stopProgressAnimation();
        return;
      }
      downloadObservable = this.reconService.downloadEmailFolder(
        username,
        dateFrom,
        dateToStr
      );
    } 
    // else if (sourceType === 'DATABASE') {
    //   if (moveType === 'folder') {
    //     downloadObservable = this.reconService.downloadDatabaseFolder(
    //       sourceLocationId!,
    //       dateFrom,
    //       false
    //     );
    //   } else {
    //     downloadObservable = this.reconService.downloadDatabaseFile(
    //       sourceLocationId!,
    //       dateFrom
    //     );
    //   }
    // }

    if (!downloadObservable) {
      this.snackbar.alertError('Unsupported source type or missing parameters');
      this.isLoading = false;
      this.isDownloading = false;
      this.stopProgressAnimation();
      return;
    }

    // Execute the download
    downloadObservable.pipe(takeUntil(this.destroy$)).subscribe({
      next: (response: SftpDownloadResponse) => {
        if (this.handleConflictResponse(response)) {
          return;
        }
        this.responseMessage = response?.message || '';
        const responseState = this.getDownloadState(response);
        if (this.isSuccessfulDownloadState(responseState)) {
          this.handleDownloadComplete(response.message || 'Download completed successfully!');
          return;
        }
        if (this.isFailedDownloadState(responseState) || response?.success === false) {
          this.handleDownloadError(new Error(response?.message || 'Download failed'));
          return;
        }

        // Check if we have a job ID for progress tracking
        const responseJobId = response?.jobId || response?.taskId || response?.result?.jobId || response?.result?.taskId;
        if (responseJobId) {
          this.currentJobId = responseJobId;
          this.subscribeToProgress(this.currentJobId);
          this.downloadStatus = 'Download in progress...';
        } else if (sourceType === 'SFTP' && response?.success === true && !responseState) {
          this.handleDownloadComplete(response.message || 'Download completed successfully!');
        } else if (sourceType === 'SFTP') {
          this.handleDownloadError(new Error(
            responseState
              ? `Download returned an unrecognized status: ${responseState}`
              : 'Download response did not include a completion status or progress job ID'
          ));
        } else {
          // Non-SFTP download endpoints complete synchronously.
          this.handleDownloadComplete('Download completed successfully!');
        }
      },
      error: (error: any) => {
        if (this.isConflict(error) && sourceType === 'SFTP' && moveType === 'file') {
          this.handleConflictResponse({ ...(error.error || {}), code: error.error?.code ?? error.status });
        } else {
          this.handleDownloadError(error);
        }
      }
    });
  }

  handleAllowedAction(action: string): void {
    if (!action || this.isDownloading || !this.isDateValid() || !this.data.sourceLocationId) return;

    const policy = action as ConflictPolicy;
    const jobId = this.currentJobId || this.data.jobId;
    this.isLoading = true;
    this.isDownloading = true;
    this.downloadFailed = false;
    this.downloadComplete = false;
    this.currentMoveType = 'file';
    this.downloadProgress = 0;
    this.displayedProgressPercentage = 0;
    this.hasDownloadProgress = false;
    this.downloadStatus = `${this.formatActionLabel(action)} in progress...`;
    this.responseMessage = '';
    this.startProgressAnimation();

    this.reconService.downloadSftpFile(this.data.sourceLocationId, this.selectedDate, jobId, policy)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (this.handleConflictResponse(response)) return;
          this.responseMessage = response?.message || '';
          this.downloadProgress = 100;
          this.displayedProgressPercentage = 100;
          this.handleDownloadComplete(response?.message || `${this.formatActionLabel(action)} completed successfully!`);
        },
        error: (error: any) => {
          if (this.isConflict(error)) {
            this.handleConflictResponse({ ...(error.error || {}), code: error.error?.code ?? error.status });
          }
          else this.handleDownloadError(error);
        }
      });
  }

  private isConflict(error: unknown): error is HttpErrorResponse {
    return error instanceof HttpErrorResponse
      ? error.status === 409 || this.isConflictCode(error.error?.code)
      : (error as any)?.status === 409 || this.isConflictCode((error as any)?.error?.code ?? (error as any)?.code);
  }

  private getConflictJobId(error: HttpErrorResponse): string | undefined {
    const result = error.error?.result;
    const jobId = result?.jobId ?? error.error?.jobId;
    return typeof jobId === 'string' ? jobId : undefined;
  }

  private handleConflictResponse(response: SftpDownloadResponse | any): boolean {
    if (!this.isConflictCode(response?.code)) return false;

    this.stopProgressAnimation();
    this.disconnectProgressClient();
    this.isLoading = false;
    this.isDownloading = false;
    this.downloadFailed = false;
    this.downloadComplete = false;
    this.downloadStatus = 'Action required';
    this.responseMessage = response?.message || 'The server reported a file conflict.';
    this.allowedActions = this.extractAllowedActions(response);
    this.currentJobId = this.getConflictJobId(response) || this.currentJobId;
    this.showConflictActions = true;
    return true;
  }

  private isConflictCode(code: unknown): boolean {
    return String(code) === '409';
  }

  private extractAllowedActions(response: any): string[] {
    const actions = response?.result?.allowedActions ?? response?.allowedActions;
    return Array.isArray(actions)
      ? actions.filter((action): action is string => typeof action === 'string' && action.trim().length > 0)
      : [];
  }

  private clearConflictActions(): void {
    this.allowedActions = [];
    this.showConflictActions = false;
  }

  formatActionLabel(action: string): string {
    return action.toLowerCase().split('_')
      .map(part => part.charAt(0).toUpperCase() + part.slice(1)).join(' ');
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

  private subscribeToProgress(jobId: string): void {
    this.disconnectProgressClient();
    
    this.progressClient = new Client({
      webSocketFactory: () => new SockJS(`${environment.apiUrl}/ws`),
      reconnectDelay: 2000,
      onConnect: () => {
        // Subscribe to the progress topic for this job
        this.progressClient?.subscribe(`/topic/sftp-progress/${jobId}`, (msg: IMessage) => {
          this.applyJobProgress(JSON.parse(msg.body));
        });
        
        // Also subscribe to the generic progress topic as fallback
        this.progressClient?.subscribe(`/topic/download-progress/${jobId}`, (msg: IMessage) => {
          this.applyJobProgress(JSON.parse(msg.body));
        });
      },
      onStompError: (frame) => {
        console.error('STOMP error:', frame);
        // If WebSocket fails, fall back to simulated progress
        this.downloadStatus = 'Downloading...';
      }
    });
    
    this.progressClient.activate();
  }

  private getDownloadState(response: SftpDownloadResponse): string | undefined {
    const state = response?.status
      || response?.outcome
      || response?.result?.status
      || response?.result?.outcome;
    return typeof state === 'string' ? state.trim().toUpperCase() : undefined;
  }

  private isSuccessfulDownloadState(state?: string): boolean {
    return state === 'DOWNLOADED' || state === 'COMPLETED' || state === 'SUCCESS';
  }

  private isFailedDownloadState(state?: string): boolean {
    return state === 'FAILED' || state === 'ERROR' || state === 'FAILURE';
  }

  private applyJobProgress(progress: any): void {
    if (!progress || !this.isDownloading || this.downloadComplete || this.downloadFailed) return;
    
    // Update progress based on the response
    if (progress.percentage !== undefined && Number.isFinite(Number(progress.percentage))) {
      this.downloadProgress = Math.max(0, Math.min(100, Math.round(Number(progress.percentage))));
      this.hasDownloadProgress = true;
    }
    
    if (Number.isFinite(Number(progress.processed)) && Number.isFinite(Number(progress.total)) && Number(progress.total) > 0) {
      this.downloadProgress = Math.max(0, Math.min(100, Math.round((Number(progress.processed) / Number(progress.total)) * 100)));
      this.hasDownloadProgress = true;
    }
    
    if (Number.isFinite(Number(progress.filesDownloaded)) && Number.isFinite(Number(progress.totalFiles)) && Number(progress.totalFiles) > 0) {
      this.downloadProgress = Math.max(0, Math.min(100, Math.round((Number(progress.filesDownloaded) / Number(progress.totalFiles)) * 100)));
      this.hasDownloadProgress = true;
    }
    
    if (progress.message) {
      this.downloadStatus = progress.message;
    }
    
    if (progress.stage) {
      this.downloadStatus = `${progress.stage}...`;
    }
    
    const progressState = this.getDownloadState(progress);
    if (this.isSuccessfulDownloadState(progressState)) {
      this.handleDownloadComplete(progress.message || 'Download completed successfully!');
    } else if (this.isFailedDownloadState(progressState)) {
      this.handleDownloadError(new Error(progress.message || progress.errorMessage || 'Download failed'));
    }
  }

  private disconnectProgressClient(): void {
    if (this.progressClient?.active) {
      this.progressClient.deactivate();
    }
    this.progressClient = undefined;
    this.currentJobId = undefined;
  }

  private handleDownloadComplete(message: string): void {
    if (!this.isDownloading || this.downloadComplete || this.downloadFailed) return;

    this.downloadProgress = 100;
    this.displayedProgressPercentage = 100;
    this.hasDownloadProgress = true;
    this.isLoading = false;
    this.isDownloading = false;
    this.downloadComplete = true;
    this.downloadFailed = false;
    this.downloadStatus = 'Complete';
    this.stopProgressAnimation();
    this.disconnectProgressClient();
    
    this.snackbar.alertSuccess(message);
    
    this.dialogRef.close({
      confirmed: true,
      dateFrom: this.data.sourceType === 'EMAIL' ? this.dateFrom : this.selectedDate,
      dateTo: this.data.sourceType === 'EMAIL' ? this.dateTo : undefined,
      moveType: this.currentMoveType
    });
  }

  private handleDownloadError(error: any): void {
    if (!this.isDownloading || this.downloadComplete || this.downloadFailed) return;

    this.isLoading = false;
    this.isDownloading = false;
    this.downloadFailed = true;
    this.downloadComplete = false;
    this.downloadStatus = 'Failed';
    this.responseMessage = error?.error?.message || error?.message || 'Download failed';
    this.stopProgressAnimation();
    this.disconnectProgressClient();
    
    const errorMessage = this.isConflict(error)
      ? `${this.getConflictMessage(error)} No automatic retry was attempted.`
      : error?.error?.message || error?.message || 'Download failed';
    this.snackbar.alertError(errorMessage);
  }

  // Progress animation - smoothly ramps up the progress
  private startProgressAnimation(): void {
    this.stopProgressAnimation();
    this.progressAnimationTimer = setInterval(() => {
      // Smoothly animate toward the actual progress
      const target = this.downloadProgress || 0;
      if (this.displayedProgressPercentage < target) {
        const gap = target - this.displayedProgressPercentage;
        const step = Math.max(1, Math.round(gap * 0.15));
        this.displayedProgressPercentage = Math.min(target, this.displayedProgressPercentage + step);
      }
    }, 40);
  }

  private stopProgressAnimation(): void {
    if (this.progressAnimationTimer) {
      clearInterval(this.progressAnimationTimer);
      this.progressAnimationTimer = undefined;
    }
  }

  formatDateForInput(date: Date | null): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  getProgressPercent(): number {
    return Math.min(100, Math.round(this.displayedProgressPercentage || this.downloadProgress || 0));
  }

  isDownloadInProgress(): boolean {
    return this.isDownloading && !this.downloadComplete && !this.downloadFailed;
  }

  getButtonBackground(): string {
    if (this.downloadComplete) {
      return '#2a5caa'; 
    }
    if (this.isDownloading) {
      // Gradient progress bar on button - similar to recon dashboard
      return `linear-gradient(to right, #1a5c3a ${this.getProgressPercent()}%, #2a5caa ${this.getProgressPercent()}%)`;
    }
    return '#2a5caa'; // default blue
  }

  getButtonText(): string {
    if (this.isDownloading) {
      return this.hasDownloadProgress
        ? `Downloading ${this.getProgressPercent()}%`
        : 'Downloading...';
    }
    if (this.downloadComplete) {
      return 'Complete';
    }
    return this.data.confirmText;
  }

  getFileButtonText(): string {
    if (this.isDownloading) {
      return this.hasDownloadProgress
        ? `Downloading ${this.getProgressPercent()}%`
        : 'Downloading...';
    }
    if (this.downloadComplete) {
      return 'Complete';
    }
    return this.data.fileButtonText || 'Move File';
  }

  isButtonDisabled(): boolean {
    return !this.isDateValid() || this.isLoading || this.isDownloading || this.downloadComplete;
  }

  onRetry(): void {
    if (this.downloadFailed && !this.isDownloading) {
      this.startDownload(this.selectedMoveType);
    }
  }

  getStatusText(): string {
    if (this.downloadComplete) {
      return '✓ Download Complete';
    }
    if (this.isDownloading) {
      return this.downloadStatus || 'Downloading...';
    }
    return '';
  }
}
