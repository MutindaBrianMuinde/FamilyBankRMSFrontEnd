import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

interface GlDetail {
  glNumber: string;
  glName: string;
  paybill?: string;
  status?: boolean;
  [key: string]: any;
}

@Component({
  selector: 'app-gl-details-dialog',
  standalone: false,
  templateUrl: './gl-details-dialog.component.html',
  styleUrl: './gl-details-dialog.component.sass',
})
export class GlDetailsDialogComponent {
  glDetails: GlDetail[] = [];

  constructor(
    public dialogRef: MatDialogRef<GlDetailsDialogComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { glDetails?: GlDetail[] }
  ) {
    this.glDetails = data?.glDetails || [];
  }

  close(): void {
    this.dialogRef.close();
  }
}