import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

@Component({
  selector: 'app-view-recon-status',
  standalone: false,
  templateUrl: './view-recon-status.component.html',
  styleUrl: './view-recon-status.component.sass',
})
export class ViewReconStatusComponent extends BaseComponent implements OnInit {
  reconStatus: string[] = [];

  constructor(
    public dialogRef: MatDialogRef<ViewReconStatusComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {
    super();
    this.reconStatus = Object.keys(data.status || {}).filter(
      key => key !== 'conditions'
    );
    console.log('File source:', this.data.status);
  }

  formatColumnName(column: string): string {
    return column
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase());
  }

  isDateColumn(column: string): boolean {
    return column.toLowerCase().includes('date');
  }

  isArray(value: any): boolean {
    return Array.isArray(value);
  }

  isObject(value: any): boolean {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
}
