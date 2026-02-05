import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

@Component({
  selector: 'app-view-module-types',
  templateUrl: './view-module-types.component.html',
  styleUrl: './view-module-types.component.sass',
  standalone: false,
})
export class ViewModuleTypesComponent extends BaseComponent implements OnInit {
  modules: string[] = [];

  constructor(
    public dialogRef: MatDialogRef<ViewModuleTypesComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {
    super();
    this.modules = Object.keys(data.module || {});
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
}