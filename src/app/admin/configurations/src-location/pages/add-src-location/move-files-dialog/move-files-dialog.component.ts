import { Component, Inject, OnDestroy } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { Subject, interval } from 'rxjs';
import { takeUntil, switchMap, takeWhile } from 'rxjs/operators';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';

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
export class MoveFilesDialogComponent implements OnDestroy {
  selectedDate: string = this.formatDateForInput(new Date());
  dateFrom: string = this.formatDateForInput(new Date());
  dateTo: string = this.formatDateForInput(new Date());
  maxDate: string = this.formatDateForInput(new Date());

  isLoading = false;
  isDownloading = false;
  downloadProgress = 0;
  downloadComplete = false;
  downloadFailed = false;
  private destroy$ = new Subject<void>();
  private progressAnimationTimer?: ReturnType<typeof setInterval>;
  private displayedProgressPercentage = 0;
  private currentProgress: any = null;

  constructor(
    public dialogRef: MatDialogRef<MoveFilesDialogComponent>,
    private router: Router,
    private snackbar: SnackbarService,
    private reconService: ReconService,
    @Inject(MAT_DIALOG_DATA) public data: MoveFilesDialogData
  ) {}

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.stopProgressAnimation();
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
    this.dialogRef.close({ confirmed: false });
    this.router.navigate(["/admin/configurations/src-location/file-sources"]);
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
    this.currentProgress = null;
    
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
        downloadObservable = this.reconService.downloadSftpFile(
          sourceLocationId!,
          dateFrom,
          jobId
        );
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
    } else if (sourceType === 'DATABASE') {
      if (moveType === 'folder') {
        downloadObservable = this.reconService.downloadDatabaseFolder(
          sourceLocationId!,
          dateFrom,
          false
        );
      } else {
        downloadObservable = this.reconService.downloadDatabaseFile(
          sourceLocationId!,
          dateFrom
        );
      }
    }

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
        // Check if operation is async and we need to poll for progress
        if (response.taskId) {
          this.pollDownloadProgress(response.taskId);
        } else {
          // Immediate success
          this.handleDownloadComplete('Download completed successfully!');
        }
      },
      error: (error: any) => {
        this.handleDownloadError(error);
      }
    });
  }

  private pollDownloadProgress(taskId: string): void {
    let progressObservable;

    const sourceType = this.data.sourceType;
    if (sourceType === 'SFTP') {
      progressObservable = this.reconService.getSftpDownloadProgress(taskId);
    } else if (sourceType === 'EMAIL') {
      progressObservable = this.reconService.getEmailDownloadProgress(taskId);
    } else if (sourceType === 'DATABASE') {
      progressObservable = this.reconService.getDatabaseDownloadProgress(taskId);
    }

    if (!progressObservable) {
      this.handleDownloadError(new Error('Unable to track download progress'));
      return;
    }

    interval(2000)
      .pipe(
        switchMap(() => progressObservable!),
        takeWhile(
          (progress: any) =>
            progress.status !== "COMPLETED" &&
            progress.status !== "FAILED",
          true
        ),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (progress: any) => {
          this.currentProgress = progress;
          this.updateProgress(progress);

          if (progress.status === "COMPLETED") {
            this.handleDownloadComplete(progress.message || 'Download completed successfully!');
          } else if (progress.status === "FAILED") {
            this.handleDownloadError(new Error(progress.message || 'Download failed'));
          }
        },
        error: (error: any) => {
          this.handleDownloadError(error);
        }
      });
  }

  private updateProgress(progress: any): void {
    if (progress.percentage !== undefined) {
      this.downloadProgress = Math.min(100, Math.round(progress.percentage));
    }
    
    if (progress.processed !== undefined && progress.total !== undefined && progress.total > 0) {
      this.downloadProgress = Math.min(100, Math.round((progress.processed / progress.total) * 100));
    }
    
    if (progress.filesDownloaded !== undefined && progress.totalFiles !== undefined && progress.totalFiles > 0) {
      this.downloadProgress = Math.min(100, Math.round((progress.filesDownloaded / progress.totalFiles) * 100));
    }
  }

  private handleDownloadComplete(message: string): void {
    this.downloadProgress = 100;
    this.displayedProgressPercentage = 100;
    this.isLoading = false;
    this.isDownloading = false;
    this.downloadComplete = true;
    this.downloadFailed = false;
    this.stopProgressAnimation();
    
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
    this.stopProgressAnimation();
    
    const errorMessage = error?.error?.message || error?.message || 'Download failed';
    this.snackbar.alertError(errorMessage);
  }

  // Progress animation similar to recon dashboard
  private startProgressAnimation(): void {
    this.stopProgressAnimation();
    this.progressAnimationTimer = setInterval(() => {
      const target = this.currentProgress?.percentage || this.downloadProgress || 0;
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
      return '#22c55e'; // green
    }
    if (this.isDownloading) {
      // Gradient progress bar on button
      return `linear-gradient(to right, #1e4a8f ${this.getProgressPercent()}%, #2a5caa ${this.getProgressPercent()}%)`;
    }
    return '#2a5caa'; // default blue
  }

  getButtonText(): string {
    if (this.isDownloading) {
      return `Downloading ${this.getProgressPercent()}%`;
    }
    if (this.downloadComplete) {
      return '✓ Complete';
    }
    return this.data.confirmText;
  }

  getFileButtonText(): string {
    if (this.isDownloading) {
      return `Downloading ${this.getProgressPercent()}%`;
    }
    if (this.downloadComplete) {
      return '✓ Complete';
    }
    return this.data.fileButtonText || 'Move File';
  }

  isButtonDisabled(): boolean {
    return !this.isDateValid() || this.isLoading || this.isDownloading || this.downloadComplete;
  }

  onRetry(): void {
    if (this.downloadFailed && !this.isDownloading) {
      this.startDownload('folder');
    }
  }
}