import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

@Component({
  selector: 'app-reusable-src-location',
  standalone: false,
  templateUrl: './reusable-src-location.component.html',
  styleUrl: './reusable-src-location.component.sass'
})
export class ReusableSrcLocationComponent extends BaseComponent implements OnInit {
  srcLocations: string[] = [];

  constructor(
    public dialogRef: MatDialogRef<ReusableSrcLocationComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {
    super();
    this.srcLocations = Object.keys(data.src || {});
    console.log('File source:', this.data.src);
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