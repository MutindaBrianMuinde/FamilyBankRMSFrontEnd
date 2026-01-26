import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { BaseComponent } from 'src/app/shared/components/base/base.component'

@Component({
  selector: 'app-view-rollback',
  standalone: false,
  templateUrl: './view-rollback.component.html',
  styleUrl: './view-rollback.component.sass',
})
export class ViewRollbackComponent extends BaseComponent implements OnInit {
  rollback: any;

  constructor(
    public dialogRef: MatDialogRef<any>,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) {
    super();
    this.rollback = data.rollback;
    console.log('Rollback received in dialog:', this.rollback);
  }

  ngOnInit(): void {
  }

  toDate(dateArray: number[] | null): Date | null {
    if (!dateArray) return null;

    const [year, month, day, hour = 0, min = 0, sec = 0] = dateArray;
    return new Date(year, month - 1, day, hour, min, sec);
  }
}
