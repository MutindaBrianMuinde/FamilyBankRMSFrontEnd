import { DatePipe } from '@angular/common';
import { Component, Inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';

@Component({
  selector: 'app-previewconfig-dialog',
  templateUrl: './previewconfig-dialog.component.html',
  standalone: false,
  styleUrls: ['./previewconfig-dialog.component.scss']
})
export class PreviewconfigDialogComponent implements OnInit {

  loading: boolean
  initiationForm: FormGroup
  previewDate: any
  action: string = "Saved"

  constructor(
    public dialogRef: MatDialogRef<any>,
    private datePipe: DatePipe,
    private fb: FormBuilder,
    private router: Router,
    @Inject(MAT_DIALOG_DATA) public data,
  ) { 
    this.action = this.data.action ? "Updated" : this.action
  }

  ngOnInit(): void {
    this.initiationForm = this.fb.group({
      tolerance: ["", [Validators.required]],
    })
  }

  previewConfig() {
    this.dialogRef.close(this.previewDate)
  }

  pastDateOnly = (d: Date | null): boolean => {
    const currentDate = new Date()
    if (d) {
      return d <= currentDate;
    }
    return false;
  }

  onDateSelect(event) {
    const date = (<any>event.target).value;
    this.previewDate = this.datePipe.transform(date, "yyyy-MM-dd");
  }

  createNewConfig() {
    this.dialogRef.close()
    this.router.navigate(['/admin/configurations/global-files-reader'])
  }

  viewConfigurations() {
    this.dialogRef.close()
    this.router.navigate(['/admin/configurations/global-files-reader/view'])
  }

}
