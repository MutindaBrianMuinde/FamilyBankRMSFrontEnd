import { HttpParams } from '@angular/common/http';
import { Component, Inject, OnInit } from '@angular/core';
import { FormGroup, FormBuilder, FormArray } from '@angular/forms';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';

interface VerifyResponse {
  data: {
    statusCode: number;
    message: string;
  };
}

@Component({
  selector: 'app-verify-httum',
  standalone: false,
  templateUrl: './verify-httum.component.html',
  styleUrl: './verify-httum.component.sass',
})
export class VerifyHttumComponent implements OnInit {
  title: any;
  meetingId: any;
  error: any;
  telcom: any;
  glNumber: any;
  date: any;
  reconCount: any;
  loading: boolean = false;
  exceptionsForm: FormGroup;
  exceptions: any[] = [];

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: any,
    public dialogRef: MatDialogRef<VerifyHttumComponent>,
    private fb: FormBuilder,
    private httumService: ServiceService,
    private snackbar: SnackbarService,
  ) { }

  ngOnInit(): void {
    this.title = this.data.title;
    
    this.exceptionsForm = this.createVerifyExceptionsForm();
    this.exceptions = this.data.data;
    const formArray = this.exceptionsForm.get("exceptions") as FormArray;

    this.exceptions.forEach((exceptions) => {
      formArray.push(this.fb.group(exceptions));
    });
  }
  createVerifyExceptionsForm(): FormGroup {
    return this.fb.group({
      exceptions: new FormArray([]),
    });
  }
  verify() {
    this.loading = true; // Show spinner when button is clicked

    if (this.title === 'Pending HTTUM') {
      this.verifyPendingHTTUM();
    } else if (this.title === 'Verify HTTUM') {
      this.verifyPendingHTTUMTrans();
    } else if (this.title === 'Validate HTTUM') {
      this.markPendingHTTUMTrans();
    }
  }

  verifyPendingHTTUM() {
    const params = new HttpParams()
      .set("telcom", this.telcom);
    this.httumService
      .verifyHTTUM(params, this.exceptions)
      .subscribe(
        {
          next: (res: VerifyResponse) => {

            console.log('response', res);

            if (res.data.statusCode == 200) {
              this.snackbar.showNotification("Pending HTTUM verified sucessfully", "snackbar-success");
              this.dialogRef.close();
            } else if (res.data.statusCode != 200) {
              this.dialogRef.close();
              throw new UserError(res.data.message);
            }
          },
          error: (err) => {
            this.dialogRef.close();
            throw new UserError(err.message);;

          }
        }
      );
  }

  verifyPendingHTTUMTrans() {
    const params = new HttpParams()
      .set("telcom", this.telcom);
    this.httumService
      .verifyHTTUM(params, this.exceptions)
      .subscribe(
        {
          next: (res: VerifyResponse) => {

            console.log('response', res);

            if (res.data.statusCode == 200) {
              this.snackbar.showNotification("Pending HTTUM verified sucessfully", "snackbar-success");
              this.dialogRef.close();
            } else if (res.data.statusCode != 200) {
              this.dialogRef.close();
              throw new UserError(res.data.message);
            }
          },
          error: (err) => {
            this.dialogRef.close();
            throw new UserError(err.message);;

          }
        }
      );
  }

  markPendingHTTUMTrans() {
    const params = new HttpParams()
      .set("telcom", this.telcom);
    this.httumService
      .verifyHTTUM(params, this.exceptions)
      .subscribe(
        {
          next: (res: VerifyResponse) => {

            console.log('response', res);

            if (res.data.statusCode == 200) {
              this.snackbar.showNotification("Pending HTTUM verified sucessfully", "snackbar-success");
              this.dialogRef.close();
            } else if (res.data.statusCode != 200) {
              this.dialogRef.close();
              throw new UserError(res.data.message);
            }
          },
          error: (err) => {
            this.dialogRef.close();
            throw new UserError(err.message);;

          }
        }
      );
  }

  onCancel() {
    this.dialogRef.close();
  }
}
