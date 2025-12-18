// src/app/shared/services/confirmation-dialog.service.ts
import { Injectable } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { DeleteConfirmationDialogComponent, DeleteDialogData } from '../components/delete-confirmation-dialog/delete-confirmation-dialog.component';
import { firstValueFrom } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ConfirmationDialogService {

  constructor(private dialog: MatDialog) {}

  /** Returns Promise<boolean> → true = confirmed, false = cancelled */
  async confirm(data: DeleteDialogData = {}): Promise<boolean> {
    const defaultData: DeleteDialogData = {
      title: 'Delete Confirmation',
      message: 'Are you sure you want to delete this item?',
      confirmButtonText: "Yes, I'm sure",
      cancelButtonText: 'No, cancel',
      ...data
    };

    const ref: MatDialogRef<DeleteConfirmationDialogComponent> = this.dialog.open(
      DeleteConfirmationDialogComponent,
      {
        width: '300px',
        maxWidth: '90vw',
        disableClose: true,
        autoFocus: false,
        panelClass: 'delete-confirmation-panel', // optional for custom styling
        data: defaultData
      }
    );

    return firstValueFrom(ref.afterClosed()).then(result => !!result);
  }
}