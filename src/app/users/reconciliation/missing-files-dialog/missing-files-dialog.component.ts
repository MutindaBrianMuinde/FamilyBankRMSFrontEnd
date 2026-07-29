import { Component, Inject, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { DownloadFiles } from './download-files';

export interface MissingFilesDialogData {
  title?: string;
  message: string;
  defaultDate?: string;
  sourceType?: string;
  sourceLocationId?: number;
  matchingSources?: any[];
  moduleName?: string;
  canInitiate?: boolean;
  filterSourceType?: string; // Added for filtering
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
  configSourceType?: string; // Source type from reconFileConfig
}

@Component({
  selector: 'app-missing-files-dialog',
  standalone: false,
  templateUrl: './missing-files-dialog.component.html',
  styleUrls: ['./missing-files-dialog.component.sass']
})
export class MissingFilesDialogComponent implements OnDestroy {
  selectedDate: string = '';
  isLoading = false;
  matchingSources: FileSourceWithStatus[] = [];
  filteredSources: FileSourceWithStatus[] = []; // Added filtered sources
  downloadSuccess = false;
  canInitiate = false;
  allFilesDownloaded = false;
  downloadProgress = 0;
  totalFiles = 0;
  downloadedFiles = 0;
  failedFilesCount = 0;
  private isDownloading = false;
  private destroy$ = new Subject<void>();

  constructor(
    public dialogRef: MatDialogRef<MissingFilesDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: MissingFilesDialogData,
    private snackbar: SnackbarService,
    private cdr: ChangeDetectorRef,
    private downloadService: DownloadFiles,
  ) {
    this.selectedDate = this.normalizeDate(data.defaultDate) || this.formatDateForInput(new Date());
    
    // Initialize matching sources with status tracking
    this.matchingSources = (data.matchingSources || []).map((source: any) => ({
      ...source,
      isDownloading: false,
      isDownloaded: false,
      downloadError: undefined,
      downloadFailed: false,
      hasDateFormat: source.hasDateFormat || false,
      configSourceType: source.configSourceType || source.sourceType || ''
    }));
    
    // Filter sources based on error source type if provided
    this.applyFilter();
    
    this.canInitiate = data.canInitiate || false;
    this.updateProgress();
  }

  // Apply filter based on source type from error
  private applyFilter(): void {
    const filterSourceType = this.data.filterSourceType;
    
    if (filterSourceType) {
      this.filteredSources = this.matchingSources.filter(source => {
        // Check both sourceType and configSourceType
        const sourceType = (source.sourceType || '').toUpperCase();
        const configType = (source.configSourceType || '').toUpperCase();
        const filterType = filterSourceType.toUpperCase();
        
        return sourceType === filterType || configType === filterType;
      });
      
      // If no sources match the filter, show all but add a warning
      if (this.filteredSources.length === 0) {
        this.filteredSources = [...this.matchingSources];
        this.snackbar.alertInfo(`No ${filterSourceType} sources found for this module. Showing all sources.`);
      }
    } else {
      this.filteredSources = [...this.matchingSources];
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onCancel(): void {
    if (this.isLoading || this.isAnyFileDownloading()) {
      this.snackbar.alertInfo('Please wait for downloads to complete');
      return;
    }
    this.dialogRef.close({ confirmed: false });
  }

  async downloadFileSource(source: FileSourceWithStatus): Promise<void> {
    // Prevent multiple downloads of the same file
    if (!source || !source.id || source.isDownloading || source.isDownloaded) {
      return;
    }

    // Reset previous error state
    source.isDownloading = true;
    source.downloadError = undefined;
    source.downloadFailed = false;
    this.isDownloading = true;
    this.cdr.detectChanges();

    try {
      // Determine which download method to call based on source type and hasDateFormat
      const sourceType = (source.sourceType || 'SFTP').toUpperCase();
      let downloadObservable;

      // hasDateFormat determines if we download files or folders
      const useFileEndpoint = source.hasDateFormat === true;

      if (sourceType === 'SFTP') {
        if (useFileEndpoint) {
          // Download individual file (hasDateFormat = true)
          downloadObservable = this.downloadService.downloadSftpFile(source.id, this.selectedDate);
        } else {
          // Download folder (hasDateFormat = false)
          downloadObservable = this.downloadService.downloadSftpFolder(source.id, this.selectedDate);
        }
      } else if (sourceType === 'DATABASE') {
        if (useFileEndpoint) {
          // Download individual file (hasDateFormat = true)
          downloadObservable = this.downloadService.downloadDatabaseFile(source.id, this.selectedDate);
        } else {
          // Download folder (hasDateFormat = false)
          downloadObservable = this.downloadService.downloadDatabaseFolder(source.id, this.selectedDate, false);
        }
      } else if (sourceType === 'EMAIL') {
        if (!source.username) {
          throw new Error('Email username not found for this source');
        }
        // Email always uses folder download with date range
        downloadObservable = this.downloadService.downloadEmailFolder(
          source.username,
          this.selectedDate,
          this.selectedDate
        );
      } else {
        throw new Error(`Unsupported source type: ${sourceType}`);
      }

      // Execute the download
      await downloadObservable.pipe(takeUntil(this.destroy$)).toPromise();

      // Success
      this.handleDownloadSuccess(source);

    } catch (error) {
      this.handleDownloadError(source, error);
    }
  }

  private handleDownloadSuccess(source: FileSourceWithStatus): void {
    source.isDownloading = false;
    source.isDownloaded = true;
    source.downloadFailed = false;
    this.downloadSuccess = true;
    this.isDownloading = false;
    
    this.updateProgress();
    this.cdr.detectChanges();
    
    this.snackbar.showNotification(
      `File downloaded successfully for ${source.glName || source.glNumber}`,
      'snackbar-success'
    );
  }

  private handleDownloadError(source: FileSourceWithStatus, err: any): void {
    console.error('Download error:', err);
    
    // Force stop the downloading state
    source.isDownloading = false;
    source.isDownloaded = false;
    source.downloadFailed = true;
    source.downloadError = err?.message || err?.error?.message || 'Failed to download file';
    this.isDownloading = false;
    
    this.updateProgress();
    this.cdr.detectChanges();

    const message = err?.error?.message || err?.message;
    
    this.snackbar.alertError(message);
  }

  private updateProgress(): void {
    this.totalFiles = this.filteredSources.length;
    this.downloadedFiles = this.filteredSources.filter(s => s.isDownloaded).length;
    this.failedFilesCount = this.filteredSources.filter(s => s.downloadFailed).length;
    this.downloadProgress = this.totalFiles > 0 ? (this.downloadedFiles / this.totalFiles) * 100 : 0;
    
    // Check if all files have been downloaded (and none have failed)
    this.allFilesDownloaded = this.totalFiles > 0 && this.downloadedFiles === this.totalFiles && this.failedFilesCount === 0;
    
    // Update canInitiate - only true when all files are downloaded successfully
    this.canInitiate = this.allFilesDownloaded;
  }

  onInitiateRecon(): void {
    if (!this.allFilesDownloaded) {
      this.snackbar.alertError('Please download all files first');
      return;
    }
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

    // Download files sequentially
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

    // Reset failed files and retry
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
    if (this.data.filterSourceType) {
      return `Showing ${this.data.filterSourceType} sources only`;
    }
    return '';
  }
}