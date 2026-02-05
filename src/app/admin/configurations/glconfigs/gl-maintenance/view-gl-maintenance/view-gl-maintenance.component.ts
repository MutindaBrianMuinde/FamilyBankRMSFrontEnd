import { Component, Inject } from '@angular/core';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-view-gl-maintenance',
  standalone : false,
  templateUrl: './view-gl-maintenance.component.html',
  styleUrl: './view-gl-maintenance.component.sass'
})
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
