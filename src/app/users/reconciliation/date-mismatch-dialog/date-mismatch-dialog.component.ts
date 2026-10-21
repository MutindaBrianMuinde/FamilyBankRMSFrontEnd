import { Component, Inject, OnDestroy, OnInit } from '@angular/core';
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
export class DateMismatchDialogComponent implements OnInit, OnDestroy {
  secondsRemaining = 30;
  private countdownTimer?: ReturnType<typeof setInterval>;

  constructor(
    private dialogRef: MatDialogRef<DateMismatchDialogComponent, boolean>,
    @Inject(MAT_DIALOG_DATA) public data: DateMismatchDialogData
  ) {}

  ngOnInit(): void {
    this.countdownTimer = setInterval(() => {
      this.secondsRemaining -= 1;
      if (this.secondsRemaining === 0) {
        this.clearCountdown();
        this.dialogRef.close();
      }
    }, 1000);
  }

  ngOnDestroy(): void {
    this.clearCountdown();
  }

  investigate(): void {
    this.clearCountdown();
    this.dialogRef.close(false);
  }

  proceed(): void {
    this.clearCountdown();
    this.dialogRef.close(true);
  }

  private clearCountdown(): void {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = undefined;
    }
  }
}
