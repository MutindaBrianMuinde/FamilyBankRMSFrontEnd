import { Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { BranchType } from '../consolidated-branches.service';

@Component({
  selector: 'app-branch-type-picker-dialog',
  templateUrl: './branch-type-picker-dialog.component.html',
  standalone: false,
})
export class BranchTypePickerDialogComponent {
  readonly BranchType = BranchType;

  constructor(private dialogRef: MatDialogRef<BranchTypePickerDialogComponent>) {}

  select(type: BranchType): void {
    this.dialogRef.close(type);
  }

  cancel(): void {
    this.dialogRef.close();
  }
}
