import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-view-gl-maintenance',
  standalone: false,
  templateUrl: './view-gl-maintenance.component.html',
  styleUrls: ['./view-gl-maintenance.component.sass']
})
export class ViewGlMaintenanceComponent implements OnInit {
  glAccount: any;

  constructor(
    public dialogRef: MatDialogRef<ViewGlMaintenanceComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.glAccount = data.glAccount;
    console.log('GL Account received in dialog:', this.glAccount);
  }

  ngOnInit(): void {
    // Any init logic if needed
  }

  toDate(dateArray: number[] | null): Date | null {
    if (!dateArray) return null;

    const [year, month, day, hour = 0, min = 0, sec = 0] = dateArray;
    return new Date(year, month - 1, day, hour, min, sec);
  }
}
