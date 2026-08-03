import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
    selector: 'app-recon-file-config-details',
    templateUrl: './recon-file-config-details.component.html',
    styleUrls: ['./recon-file-config-details.component.sass'],
    standalone: false
})
export class ReconFileConfigDetailsComponent implements OnInit {
  config: any;
  
  constructor(
    public dialogRef: MatDialogRef<ReconFileConfigDetailsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
    
  ) {
  }

  ngOnInit(): void {
    this.config = this.data.data;
    console.log(this.config);
  }

}
