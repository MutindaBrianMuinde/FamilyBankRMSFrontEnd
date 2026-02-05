import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  standalone: false,
  selector: 'app-view-file-configs',
  templateUrl: './view-file-configs.component.html',
  styleUrls: ['./view-file-configs.component.sass']
})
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
