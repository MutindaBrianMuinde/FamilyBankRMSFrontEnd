import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
import { MatDialog, MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom, Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';

export interface MoveFilesDialogData {
  title: string;
  message: string;
  confirmText: string;
  cancelText: string;
  showFileOption?: boolean;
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
  downloadComplete = false;
  downloadFailed = false;
  downloadStatus = '';
  selectedMoveType: 'file' | 'folder' = 'folder';
  private destroy$ = new Subject<void>();
  private progressAnimationTimer?: ReturnType<typeof setInterval>;
  private displayedProgressPercentage = 0;
  private progressClient?: Client;
  private currentJobId?: string;

  constructor(
    public dialogRef: MatDialogRef<MoveFilesDialogComponent>,
    private router: Router,
    private snackbar: NotificationToastService,
    private reconService: ReconService,
    private dialog: MatDialog,
    @Inject(MAT_DIALOG_DATA) public data: MoveFilesDialogData
  ) {}

  ngOnInit(): void {
    this.selectedMoveType = this.data.hasDateFormat ? 'file' : 'folder';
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

  toggleMoveType(): void {
    if (this.isDownloading || this.downloadComplete) {
      return;
    }

    this.selectedMoveType =
      this.selectedMoveType === 'file' ? 'folder' : 'file';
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
    this.isLoading = true;
    this.isDownloading = true;
    this.downloadProgress = 0;
    this.displayedProgressPercentage = 0;
    this.downloadComplete = false;
    this.downloadFailed = false;
    this.downloadStatus = 'Starting download...';
    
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
      next: (response: any) => {
        // Check if we have a job ID for progress tracking
        if (response.jobId || response.taskId) {
          this.currentJobId = response.jobId || response.taskId;
          this.subscribeToProgress(this.currentJobId);
          this.downloadStatus = 'Download in progress...';
        } else {
          // Immediate success
          this.downloadProgress = 100;
          this.displayedProgressPercentage = 100;
          this.handleDownloadComplete('Download completed successfully!');
        }
      },
      error: (error: any) => {
        if (this.isConflict(error) && sourceType === 'SFTP' && moveType === 'file') {
          void this.handleFileConflict(error, sourceLocationId!, dateFrom, jobId);
        } else {
          this.handleDownloadError(error);
        }
      }
    });
  }

  private async handleFileConflict(
    error: HttpErrorResponse,
    sourceLocationId: number,
    dateStr: string,
    originalJobId?: string
  ): Promise<void> {
    this.stopProgressAnimation();
    this.disconnectProgressClient();

    const conflictJobId = this.getConflictJobId(error) || originalJobId;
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

    const replace = (await firstValueFrom(dialogRef.afterClosed())) === true;
    if (!replace) {
      this.resetAfterCancelledConflict();
      return;
    }

    this.startReplacementDownload(sourceLocationId, dateStr, conflictJobId);
  }

  private startReplacementDownload(sourceLocationId: number, dateStr: string, jobId?: string): void {
    this.isLoading = true;
    this.isDownloading = true;
    this.downloadFailed = false;
    this.downloadStatus = 'Replacing existing file...';
    this.downloadProgress = 0;
    this.displayedProgressPercentage = 0;
    this.startProgressAnimation();

    this.reconService.downloadSftpFile(sourceLocationId, dateStr, jobId, 'REPLACE')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: () => {
          this.downloadProgress = 100;
          this.displayedProgressPercentage = 100;
          this.handleDownloadComplete('File replaced successfully!');
        },
        error: (error: any) => this.handleDownloadError(error)
      });
  }

  private resetAfterCancelledConflict(): void {
    this.isLoading = false;
    this.isDownloading = false;
    this.downloadFailed = false;
    this.downloadStatus = '';
    this.stopProgressAnimation();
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

  private applyJobProgress(progress: any): void {
    if (!progress) return;
    
    // Update progress based on the response
    if (progress.percentage !== undefined) {
      this.downloadProgress = Math.min(100, Math.round(progress.percentage));
    }
    
    if (progress.processed !== undefined && progress.total !== undefined && progress.total > 0) {
      this.downloadProgress = Math.min(100, Math.round((progress.processed / progress.total) * 100));
    }
    
    if (progress.filesDownloaded !== undefined && progress.totalFiles !== undefined && progress.totalFiles > 0) {
      this.downloadProgress = Math.min(100, Math.round((progress.filesDownloaded / progress.totalFiles) * 100));
    }
    
    if (progress.message) {
      this.downloadStatus = progress.message;
    }
    
    if (progress.stage) {
      this.downloadStatus = `${progress.stage}...`;
    }
    
    // Handle completion
    if (progress.status === 'COMPLETED' || progress.status === 'SUCCESS') {
      this.downloadProgress = 100;
      this.displayedProgressPercentage = 100;
      this.handleDownloadComplete(progress.message || 'Download completed successfully!');
    }
    
    // Handle failure
    if (progress.status === 'FAILED' || progress.status === 'ERROR') {
      this.handleDownloadError(new Error(progress.message || 'Download failed'));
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
    this.isLoading = false;
    this.isDownloading = false;
    this.downloadComplete = true;
    this.downloadFailed = false;
    this.downloadStatus = 'Complete';
    this.stopProgressAnimation();
    this.disconnectProgressClient();
    
    this.snackbar.alertSuccess(message);
    
    // Close dialog after a short delay to show completion
    setTimeout(() => {
      this.dialogRef.close({
        confirmed: true,
        dateFrom: this.data.sourceType === 'EMAIL' ? this.dateFrom : this.selectedDate,
        dateTo: this.data.sourceType === 'EMAIL' ? this.dateTo : null,
        moveType: 'folder'
      });
    }, 1000);
  }

  private handleDownloadError(error: any): void {
    this.isLoading = false;
    this.isDownloading = false;
    this.downloadFailed = true;
    this.downloadComplete = false;
    this.downloadStatus = 'Failed';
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
      return `Downloading ${this.getProgressPercent()}%`;
    }
    if (this.downloadComplete) {
      return 'Complete';
    }
    return this.data.confirmText;
  }

  getFileButtonText(): string {
    if (this.isDownloading) {
      return `Downloading ${this.getProgressPercent()}%`;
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
