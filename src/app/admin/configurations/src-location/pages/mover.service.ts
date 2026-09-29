import { Injectable } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { 
  MoveFilesDialogComponent, 
  MoveFilesDialogData, 
  MoveFilesDialogResult 
} from '../pages/add-src-location/move-files-dialog/move-files-dialog.component';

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
    private dialog: MatDialog
  ) {}

  // openMoveFilesDialog(
  //   sourceType: string, 
  //   onSuccess?: () => void,
  //   sourceLocationId?: number,
  //   jobId?: string,
  //   username?: string,
  //   hasDateFormat?: boolean
  // ): void {
  //   const dialogData: MoveFilesDialogData = {
  //     title: 'Move Files',
  //     message: sourceType === 'EMAIL' 
  //       ? 'Select the date range for emails to download:' 
  //       : `Select the date for files to download from ${sourceType}:`,
  //     confirmText: 'Move Folder',
  //     cancelText: 'Cancel',
  //     showFileOption: sourceType === SourceType.SFTP,
  //     fileButtonText: 'Move File',
  //     sourceType: sourceType,
  //     hasDateFormat: hasDateFormat,
  //     sourceLocationId: sourceLocationId,
  //     jobId: jobId,
  //     username: username
  //   };

  //   const dialogRef = this.dialog.open(MoveFilesDialogComponent, {
  //     disableClose: true,
  //     width: '960px',
  //     maxWidth: '90vw',
  //     panelClass: 'move-files-dialog',
  //     data: dialogData
  //   });

  //   dialogRef.afterClosed().subscribe((result: MoveFilesDialogResult) => {
  //     if (result && result.confirmed) {
  //       // The download is handled inside the dialog now
  //       // We just need to call onSuccess when dialog closes with success
  //       if (onSuccess) {
  //         onSuccess();
  //       }
  //     }
  //   });
  // }
  
  openMoveFilesDialog(
    sourceType: string,
    onSuccess?: () => void,
    sourceLocationId?: number,
    jobId?: string,
    username?: string,
    hasDateFormat?: boolean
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
      sourceType: sourceType,
      hasDateFormat: hasDateFormat,
      sourceLocationId: sourceLocationId,
      jobId: jobId,
      username: username
    };

    const dialogRef = this.dialog.open(MoveFilesDialogComponent, {
      disableClose: true,
      width: '960px',
      maxWidth: '90vw',
      panelClass: 'move-files-dialog',
      data: dialogData
    });

    dialogRef.afterClosed().subscribe((result: MoveFilesDialogResult) => {
      if (result && result.confirmed) {
        if (onSuccess) {
          onSuccess();
        }
      }
    });
  }

  destroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}