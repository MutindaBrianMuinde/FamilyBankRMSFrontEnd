import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component';

@Component({
  selector: 'app-view-httum-config',
  standalone: false,
  templateUrl: './view-httum-config.component.html',
  styleUrl: './view-httum-config.component.sass',
})
export class ViewHttumConfigComponent extends BaseComponent implements OnInit {
  httumConfigs: any[] = [];
  glExpanded: { [key: number]: boolean } = {}; // keyed by httum id

  constructor(
    public dialogRef: MatDialogRef<any>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    super();

    this.httumConfigs = Array.isArray(data.httum)
      ? data.httum
      : [data.httum];

    // default → expanded
    this.httumConfigs.forEach(cfg => {
      this.glExpanded[cfg.id] = true;
    });

    console.log('HTTUM configs in dialog:', this.httumConfigs);
  }

  ngOnInit(): void {}

  toggleGl(id: number): void {
    this.glExpanded[id] = !this.glExpanded[id];
  }

  toDate(dateArray: number[] | null): Date | null {
    if (!dateArray) return null;
    const [year, month, day, hour = 0, min = 0, sec = 0] = dateArray;
    return new Date(year, month - 1, day, hour, min, sec);
  }

  getNarrationArray(glEntry: any): any[] {
    if (!glEntry?.narrationConfig) return [];
    return Array.isArray(glEntry.narrationConfig)
      ? glEntry.narrationConfig
      : [glEntry.narrationConfig];
  }

  formatColumnName(column: string): string {
    // Convert camelCase to normal text with spaces
    return column.replace(/([A-Z])/g, ' $1')
    .replace(/^./, str => str.toUpperCase());
  }
}
