import { HttpErrorResponse } from '@angular/common/http';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { ReconService, SftpDownloadResponse } from 'src/app/admin/configurations/recon-status/recon.service';
import { MoveFilesDialogComponent, MoveFilesDialogData } from './move-files-dialog.component';

describe('MoveFilesDialogComponent', () => {
  let component: MoveFilesDialogComponent;
  let dialogRef: jasmine.SpyObj<MatDialogRef<MoveFilesDialogComponent>>;
  let snackbar: jasmine.SpyObj<NotificationToastService>;
  let reconService: jasmine.SpyObj<ReconService>;

  beforeEach(() => {
    dialogRef = jasmine.createSpyObj<MatDialogRef<MoveFilesDialogComponent>>('MatDialogRef', ['close']);
    snackbar = jasmine.createSpyObj<NotificationToastService>('NotificationToastService', [
      'alertError',
      'alertInfo',
      'alertSuccess'
    ]);
    reconService = jasmine.createSpyObj<ReconService>('ReconService', [
      'downloadSftpFile',
      'downloadSftpFolder'
    ]);

    const data: MoveFilesDialogData = {
      title: 'Move Files',
      message: 'Select the date for files to download from SFTP:',
      confirmText: 'Move Folder',
      cancelText: 'Cancel',
      sourceType: 'SFTP',
      sourceLocationId: 12,
      jobId: 'source-job',
      hasDateFormat: true
    };

    component = new MoveFilesDialogComponent(
      dialogRef,
      jasmine.createSpyObj<Router>('Router', ['navigate']),
      snackbar,
      reconService,
      data
    );
    component.ngOnInit();
  });

  afterEach(() => component.ngOnDestroy());

  it('completes and closes when the backend returns DOWNLOADED', () => {
    reconService.downloadSftpFile.and.returnValue(of({
      message: 'SFTP download completed: DOWNLOADED',
      result: { outcome: 'DOWNLOADED', jobId: 'download-job' }
    }));

    component.onConfirmDownload();

    expect(component.downloadProgress).toBe(100);
    expect(component.getProgressPercent()).toBe(100);
    expect(component.downloadComplete).toBeTrue();
    expect(component.isLoading).toBeFalse();
    expect(component.isDownloading).toBeFalse();
    expect(snackbar.alertSuccess).toHaveBeenCalledWith('SFTP download completed: DOWNLOADED');
    expect(dialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({
      confirmed: true,
      moveType: 'file'
    }));

    component['applyJobProgress']({ status: 'DOWNLOADED' });
    expect(snackbar.alertSuccess).toHaveBeenCalledTimes(1);
    expect(dialogRef.close).toHaveBeenCalledTimes(1);
  });

  it('selects and downloads the folder automatically when date formatting is disabled', () => {
    component.data.hasDateFormat = false;
    component.ngOnInit();
    reconService.downloadSftpFolder.and.returnValue(of({ outcome: 'DOWNLOADED' }));

    expect(component.getMoveTypeText()).toBe('Download Folder');
    component.onConfirmDownload();

    expect(reconService.downloadSftpFolder).toHaveBeenCalledWith(
      12,
      component.selectedDate,
      'source-job'
    );
    expect(dialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({
      confirmed: true,
      moveType: 'folder'
    }));
  });

  it('does not treat an unrecognized HTTP response as a successful SFTP download', () => {
    reconService.downloadSftpFile.and.returnValue(of({
      message: 'Request accepted'
    } as SftpDownloadResponse));

    component.onConfirmDownload();

    expect(component.downloadFailed).toBeTrue();
    expect(snackbar.alertSuccess).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('displays backend failures without showing success or closing', () => {
    reconService.downloadSftpFile.and.returnValue(of({
      status: 'FAILED',
      message: 'Remote server rejected the download'
    } as SftpDownloadResponse));

    component.onConfirmDownload();

    expect(component.downloadFailed).toBeTrue();
    expect(component.isLoading).toBeFalse();
    expect(component.isDownloading).toBeFalse();
    expect(component.responseMessage).toBe('Remote server rejected the download');
    expect(snackbar.alertError).toHaveBeenCalledWith('Remote server rejected the download');
    expect(snackbar.alertSuccess).not.toHaveBeenCalled();
    expect(dialogRef.close).not.toHaveBeenCalled();
  });

  it('preserves the conflict action and replacement retry flow', () => {
    const conflict = new HttpErrorResponse({
      status: 409,
      error: {
        code: 409,
        message: 'File already exists',
        result: { jobId: 'conflict-job', allowedActions: ['SKIP', 'REPLACE'] }
      }
    });
    reconService.downloadSftpFile.and.returnValues(
      throwError(() => conflict),
      of({ status: 'DOWNLOADED', message: 'Replacement completed' })
    );

    component.onConfirmDownload();

    expect(component.showConflictActions).toBeTrue();
    expect(component.allowedActions).toEqual(['SKIP', 'REPLACE']);
    expect(dialogRef.close).not.toHaveBeenCalled();

    component.handleAllowedAction('REPLACE');

    expect(reconService.downloadSftpFile).toHaveBeenCalledWith(
      12,
      component.selectedDate,
      'conflict-job',
      'REPLACE'
    );
    expect(dialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({
      confirmed: true,
      moveType: 'file'
    }));
  });
});
