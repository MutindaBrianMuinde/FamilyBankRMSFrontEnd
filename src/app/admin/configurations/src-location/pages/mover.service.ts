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
}
