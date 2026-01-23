import { Component, Inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { NotificationService } from 'src/app/data/services/notification.service';

@Component({
  selector: 'app-add-subsidiary',
  templateUrl: './add-subsidiary.component.html',
  styleUrls: ['./add-subsidiary.component.scss'],
  standalone: false
})
export class AddSubsidiaryComponent implements OnInit {
  mode: 'add' | 'view' | 'update' | 'delete' = 'add';
  isReadonly = false;

  subsidiaryId = '';
  subsidiaryName = '';
  subsidiaryCode = '';
  shortName = '';
  loading = false;

  constructor(
    private dialogRef: MatDialogRef<AddSubsidiaryComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    private configService: ConfigshandlerService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    if (this.data) {
      this.mode = this.data.mode;
      if (this.data.row) {
        const row = this.data.row;
        this.subsidiaryId = row.id;
        this.subsidiaryName = row.subsidiaryName;
        this.subsidiaryCode = row.subsidiaryCode;
        this.shortName = row.shortName;
      }
    }

    if (this.mode === 'view') {
      this.isReadonly = true;
    }
  }

//   onSubmit() {
//   if (this.isReadonly) return;

//   this.loading = true;

//   if (this.mode === 'delete') {
//     // call delete service
//     this.configService.deleteSub(this.subsidiaryId).subscribe({
//       next: () => {
//         this.notificationService.alertSuccess('Subsidiary deleted successfully!');
//         this.dialogRef.close();
//       },
//       error: (err) => {
//         this.loading = false;
//       const errorMessage = err.error?.message || err.statusText || 'An error occurred';
//         this.notificationService.alertError('Failed to delete subsidiary: ' + errorMessage);
//       },
//       complete: () => (this.loading = false)
//     });
//     return;
//   }

//   // add/update payload
//   const payload = {
//     subsidiaryName: this.subsidiaryName,
//     subsidiaryCode: this.subsidiaryCode,
//     shortName: this.shortName
//   };

//   let request$;
//   if (this.mode === 'update') {
//     request$ = this.configService.updateSubsidiary(this.subsidiaryId, payload);
//   } else if (this.mode === 'add') {
//     request$ = this.configService.createSubsidiary(payload);
//   } else {
//     return;
//   }

//   request$.subscribe({
//     next: () => {
//       this.notificationService.alertSuccess('Subsidiary saved successfully!');
//       this.dialogRef.close();
//     },
//     error: (err) => {
//       this.loading = false;
//       const errorMessage = err.error?.message || err.statusText || 'An error occurred';
//       this.notificationService.alertError('Failed to save subsidiary: ' + errorMessage);
//     },
//     complete: () => (this.loading = false)
//   });
// }

  onClose() {
    this.dialogRef.close();
  }

  getDialogTitle(): string {
  switch (this.mode) {
    case 'add':
      return 'Add Subsidiary';
    case 'update':
      return 'Edit Subsidiary';
    case 'view':
      return 'View Subsidiary';
    case 'delete':
      return 'Delete Subsidiary';
    default:
      return 'Subsidiary';
  }
}
}
