<<<<<<< HEAD
import { Component, Inject } from '@angular/core';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
=======
import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
>>>>>>> 489fe94fec79612e941bd0ab37164000ea384b1c

@Component({
  selector: 'app-view-gl-maintenance',
  standalone: false,
  templateUrl: './view-gl-maintenance.component.html',
  styleUrls: ['./view-gl-maintenance.component.sass']
})
<<<<<<< HEAD
export class ViewGlMaintenanceComponent {
 glMaintenance: any;
  isLoading = true;

  constructor(
    private configService: ConfigshandlerService,
    public dialogRef: MatDialogRef<ViewGlMaintenanceComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { id: string }
  ) {}

  ngOnInit(): void {
    this.loadGLMaintenance();
  }

  loadGLMaintenance() {
    this.isLoading = true;
    const id = Number(this.data.id);
    this.configService.getGLAccountById(id).subscribe({
      next: (res) => {
        this.glMaintenance = res;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching GL Maintenance:', err);
        this.isLoading = false;
      },
    });
  }

  close() {
    this.dialogRef.close();
  }
}
=======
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
>>>>>>> 489fe94fec79612e941bd0ab37164000ea384b1c
