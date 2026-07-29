import { Component, Inject, ChangeDetectorRef, OnDestroy } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { DownloadFiles } from './download-files';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from 'src/environments/environment';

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
  progressPercent?: number;
  jobId?: string;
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
        // this.snackbar.alertInfo(`No ${filterSourceType} sources found for this module. Showing all sources.`);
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
}

  onCancel(): void {
    if (this.isLoading || this.isAnyFileDownloading()) {
      this.snackbar.alertInfo('Please wait for downloads to complete');
      return;
    }
    this.dialogRef.close({ confirmed: false });
  }

  private progressClients: Map<number, Client> = new Map();

  async downloadFileSource(source: FileSourceWithStatus): Promise<void> {
  if (!source || !source.id || source.isDownloading || source.isDownloaded) {
    return;
  }

  source.isDownloading = true;
  source.downloadError = undefined;
  source.downloadFailed = false;
  source.progressPercent = 0;
  this.isDownloading = true;
  this.cdr.detectChanges();

  const jobId = crypto.randomUUID();
  source.jobId = jobId;

  const sourceType = (source.sourceType || 'SFTP').toUpperCase();
  const useFileEndpoint = source.hasDateFormat === true;
  const isAsyncFolder = sourceType === 'SFTP' && !useFileEndpoint;

  if (sourceType === 'SFTP') {
    this.subscribeToProgress(source, jobId);
  }

  try {
    let downloadObservable;

    if (sourceType === 'SFTP') {
      downloadObservable = useFileEndpoint
        ? this.downloadService.downloadSftpFile(source.id, this.selectedDate, jobId)
        : this.downloadService.downloadSftpFolder(source.id, this.selectedDate, jobId);
    } else if (sourceType === 'DATABASE') {
      downloadObservable = useFileEndpoint
        ? this.downloadService.downloadDatabaseFile(source.id, this.selectedDate)
        : this.downloadService.downloadDatabaseFolder(source.id, this.selectedDate, false);
    } else if (sourceType === 'EMAIL') {
      if (!source.username) {
        throw new Error('Email username not found for this source');
      }
      downloadObservable = this.downloadService.downloadEmailFolder(
        source.username, this.selectedDate, this.selectedDate
      );
    } else {
      throw new Error(`Unsupported source type: ${sourceType}`);
    }

    await downloadObservable.pipe(takeUntil(this.destroy$)).toPromise();

    // Folder downloads return 202 immediately — real completion only arrives via the
    // WS 'COMPLETED' event (see applyJobProgress), so don't finish here for those.
    if (!isAsyncFolder) {
      this.teardownProgress(source);
      this.handleDownloadSuccess(source);
    }

  } catch (error) {
    this.teardownProgress(source);
    this.handleDownloadError(source, error);
  }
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