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


/**
   * Open Move Files Dialog
   */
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



}
