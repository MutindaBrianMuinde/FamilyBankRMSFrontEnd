import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subject, interval } from 'rxjs';
import { takeUntil, switchMap, takeWhile } from 'rxjs/operators';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { 
  MoveFilesDialogComponent, 
  MoveFilesDialogData, 
  MoveFilesDialogResult 
} from '../pages/add-src-location/move-files-dialog/move-files-dialog.component';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { ProgressDialogComponent } from './add-src-location/add-src-location.component';
// import { ProgressDialogComponent } from '../add-src-location/add-src-location.component';

export enum SourceType {
  EMAIL = "EMAIL",
  SFTP = "SFTP",
  API = "API",
  DATABASE = "DATABASE",
}

@Injectable({
  providedIn: 'root'
})
export class MoverService {

   private destroy$ = new Subject<void>();

  constructor(
    private dialog: MatDialog,
    private reconService: ReconService,
    private snackbar: SnackbarService
  ) {}


  openMoveFilesDialog(
    sourceType: string, 
    onSuccess?: () => void,
    sourceLocationId?: number,
    username?: string
  ): void {
    const dialogData: MoveFilesDialogData = {
      title: 'Move Files',
      message: sourceType === 'EMAIL' 
        ? 'Select the date range for emails to download:' 
        : `Select the date for files to download from ${sourceType}:`,
      confirmText: 'Move Folder',
      cancelText: 'Cancel',
      showFileOption: sourceType === SourceType.SFTP,
      fileButtonText: 'Move File',
      sourceType: sourceType
    };

    const dialogRef = this.dialog.open(MoveFilesDialogComponent, {
      disableClose: true,
      width: '560px',
      maxWidth: '90vw',
      panelClass: 'move-files-dialog',
      data: dialogData
    });

    dialogRef.afterClosed().subscribe((result: MoveFilesDialogResult) => {
      if (result && result.confirmed) {
        this.moveFiles(
          sourceType,
          result.dateFrom,
          result.dateTo,
          result.moveType,
          sourceLocationId,
          username,
          onSuccess
        );
      }
    });
  }



   /**
   * Move Files Implementation
   */
  moveFiles(
    sourceType: string,
    dateFrom?: string,
    dateTo?: string,
    moveType: "folder" | "file" = "folder",
    sourceLocationId?: number,
    username?: string,
    onSuccess?: () => void
  ): void {
    const dateStr = dateFrom || new Date().toISOString().split("T")[0];

    if (!sourceLocationId && sourceType !== SourceType.EMAIL) {
      this.snackbar.alertError("Source location ID not found");
      return;
    }

    let downloadObservable;

    if (sourceType === SourceType.SFTP) {
      if (moveType === "folder") {
        downloadObservable = this.reconService.downloadSftpFolder(
          sourceLocationId!,
          dateStr
        );
      } else {
        downloadObservable = this.reconService.downloadSftpFile(
          sourceLocationId!,
          dateStr
        );
      }
    } else if (sourceType === SourceType.EMAIL) {
      const dateToStr = dateTo || dateStr;
      const configuredEmail = username;

      if (!configuredEmail) {
        this.snackbar.alertError("Email username not found");
        return;
      }

      if (moveType === "folder") {
        downloadObservable = this.reconService.downloadEmailFolder(
          configuredEmail,
          dateStr,
          dateToStr
        );
      } else {
        // downloadObservable = this.reconService.downloadEmailFile(
        // configuredEmail,
        //   dateStr
        // );
      }
    } else if (sourceType === SourceType.DATABASE) {
      if (moveType === "folder") {
        downloadObservable = this.reconService.downloadDatabaseFolder(
          sourceLocationId!,
          dateStr,
          false
        );
      } else {
        downloadObservable = this.reconService.downloadDatabaseFile(
          sourceLocationId!,
          dateStr
        );
      }
    }

    if (downloadObservable) {
      downloadObservable.pipe(takeUntil(this.destroy$)).subscribe({
        next: (response: any) => {
          // Check if operation is async and we need to poll for progress
          if (response.taskId) {
            this.pollDownloadProgress(sourceType, response.taskId, onSuccess);
          } else {
            this.snackbar.alertSuccess(
              `Files moved successfully! ${moveType === "folder" ? "Folder" : "File"} downloaded.`
            );
            if (onSuccess) onSuccess();
          }
        },
        error: (error: any) => {
          // Extract dynamic error message from backend
          let errorMessage = 'An error occurred while moving files';
          let errorCode = '';
          
          if (error.error) {
            errorMessage = error.error.message || errorMessage;
            errorCode = error.error.errorCode || '';
          }
          
          // Handle specific error codes
          if (errorCode === 'DUPLICATE_RECORD_EXISTS') {
            this.handleDuplicateFileError(
              errorMessage, 
              sourceType, 
              dateFrom, 
              dateTo, 
              moveType,
              sourceLocationId,
              username,
              onSuccess
            );
          } else {
            this.snackbar.alertError(errorMessage);
          }
        },
      });
    }
  }



   /**
   * Handle Duplicate File Error
   */
  private handleDuplicateFileError(
    message: string, 
    sourceType: string, 
    dateFrom?: string, 
    dateTo?: string, 
    moveType?: 'folder' | 'file',
    sourceLocationId?: number,
    username?: string,
    onSuccess?: () => void
  ): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      width: '600px',
      data: {
        title: 'File Already Exists',
        message: message,
        confirmText: 'Overwrite',
        cancelText: 'Cancel'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        // User confirmed - attempt to overwrite
        this.snackbar.alertInfo('Overwrite functionality to be implemented');
        // TODO: Call moveFiles with overwrite flag when backend supports it
      }
    });
  }



  /**
   * Poll Download Progress
   */
  private pollDownloadProgress(
    sourceType: string, 
    taskId: string,
    onSuccess?: () => void
  ): void {
    let progressObservable;

    if (sourceType === SourceType.SFTP) {
      progressObservable = this.reconService.getSftpDownloadProgress(taskId);
    } else if (sourceType === SourceType.EMAIL) {
      progressObservable = this.reconService.getEmailDownloadProgress(taskId);
    } else if (sourceType === SourceType.DATABASE) {
      progressObservable = this.reconService.getDatabaseDownloadProgress(taskId);
    }

    if (progressObservable) {
      // Show progress dialog
      const progressDialogRef = this.dialog.open(ProgressDialogComponent, {
        disableClose: true,
        width: "400px",
        data: { taskId, sourceType },
      });

      // Poll every 2 seconds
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
            progressDialogRef.componentInstance.updateProgress(progress);

            if (
              progress.status === "COMPLETED" ||
              progress.status === "FAILED"
            ) {
              progressDialogRef.close();

              if (progress.status === "COMPLETED") {
                this.snackbar.alertSuccess("Files moved successfully!");
                if (onSuccess) onSuccess();
              } else {
                this.snackbar.alertError(
                  progress.message || "Failed to move files"
                );
              }
            }
          },
          error: (error: any) => {
            progressDialogRef.close();
            this.snackbar.alertError(
              error.error?.message || "Failed to track progress"
            );
          },
        });
    }
  }

  /**
   * Cleanup
   */
  destroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }


}
