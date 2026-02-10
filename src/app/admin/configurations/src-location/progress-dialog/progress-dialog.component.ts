import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-progress-dialog',
  templateUrl: './progress-dialog.component.html',
  styleUrls: ['./progress-dialog.component.scss'],
  standalone: false
})
export class ProgressDialogComponent {
  progressData: any = {
    status: "IN_PROGRESS",
    progress: 0,
    totalFiles: 0,
    processedFiles: 0,
    message: "",
  };

  constructor(
    public dialogRef: MatDialogRef<ProgressDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  updateProgress(progress: any): void {
    this.progressData = progress;
  }
}