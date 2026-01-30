import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

@Component({
  selector: 'app-view-httum',
  standalone: false,
  templateUrl: './view-httum.component.html',
  styleUrl: './view-httum.component.sass',
})
export class ViewHttumComponent extends BaseComponent implements OnInit {
  httumConfigs: any[] = [];

  constructor(
    public dialogRef: MatDialogRef<any>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    super();

    // ✅ Ensure array always
    this.httumConfigs = Array.isArray(data.httum)
      ? data.httum
      : [data.httum];

    console.log('HTTUM received in dialog:', this.httumConfigs);
  }

  ngOnInit(): void {}

  toDate(dateArray: number[] | null): Date | null {
    if (!dateArray) return null;
    const [year, month, day, hour = 0, min = 0, sec = 0] = dateArray;
    return new Date(year, month - 1, day, hour, min, sec);
  }

  isAmountSource(source: string, type: string): boolean {
    return source === type;
  }

  getNarrationArray(glEntry: any): any[] {
    if (!glEntry?.narrationConfig) return [];
    return Array.isArray(glEntry.narrationConfig)
      ? glEntry.narrationConfig
      : [glEntry.narrationConfig];
  }
}
