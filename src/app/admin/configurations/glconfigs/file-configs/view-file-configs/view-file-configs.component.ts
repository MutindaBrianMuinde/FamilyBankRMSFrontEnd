<<<<<<< HEAD
import { Component, Inject } from '@angular/core';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
=======
import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
>>>>>>> 489fe94fec79612e941bd0ab37164000ea384b1c

@Component({
  standalone: false,
  selector: 'app-view-file-configs',
  templateUrl: './view-file-configs.component.html',
  styleUrls: ['./view-file-configs.component.sass']
})
<<<<<<< HEAD
export class ViewFileConfigsComponent {
 fileConfig: any;
  isLoading = true;

  constructor(
    private configService: ConfigshandlerService,
    public dialogRef: MatDialogRef<ViewFileConfigsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { id: string }
  ) {}

  ngOnInit(): void {
    this.loadFileConfig();
  }

  loadFileConfig() {
    this.isLoading = true;
    const id = Number(this.data.id);
    this.configService.getFileConfigurationById(id).subscribe({
      next: (res) => {
        this.fileConfig = res;
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching file config:', err);
        this.isLoading = false;
      },
    });
  }

  close() {
    this.dialogRef.close();
  }
}
=======
export class ViewFileConfigsComponent implements OnInit {
  fileConfig: any;

  constructor(
    public dialogRef: MatDialogRef<ViewFileConfigsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.fileConfig = data.fileConfig;
    console.log('File Configuration received in dialog:', this.fileConfig);
  }

  ngOnInit(): void {
    // Optional: any initialization logic
  }

  getStatusText(status: boolean): string {
    return status ? 'Active' : 'Inactive';
  }
}
>>>>>>> 489fe94fec79612e941bd0ab37164000ea384b1c
