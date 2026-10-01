import { Component, Inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';

export interface DateMismatchDialogData {
  message: string;
  actions?: {
    investigate?: string;
    proceed?: string;
  };
}

@Component({
  selector: 'app-date-mismatch-dialog',
  standalone: true,
  imports: [MatButtonModule, MatDialogModule],
  templateUrl: './date-mismatch-dialog.component.html',
  styleUrl: './date-mismatch-dialog.component.sass'
})
export class DateMismatchDialogComponent {
  constructor(
    private dialogRef: MatDialogRef<DateMismatchDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: DateMismatchDialogData
  ) {}

  investigate(): void {
    this.dialogRef.close(false);
  }

  proceed(): void {
    this.dialogRef.close(true);
  }
}
