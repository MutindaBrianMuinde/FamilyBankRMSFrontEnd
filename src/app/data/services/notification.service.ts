import { Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  alertInfo(arg0: string) {
    throw new Error("Method not implemented.");
  }
  alertError(arg0: string) {
    throw new Error("Method not implemented.");
  }
  horizontalPosition: MatSnackBarHorizontalPosition = 'end';
  verticalPosition: MatSnackBarVerticalPosition = 'top';

  constructor(
    private _snackBar: MatSnackBar
  ) {
  }
  alertSuccess(message: any) {
    this._snackBar.open(
      message, "OK",
      {
        horizontalPosition: this.horizontalPosition,
        verticalPosition: this.verticalPosition,
        duration: 5000,
        panelClass: ["snackbar-success"]
      }
    );
  }
  alertWarning(message: any) {
    this._snackBar.open(message, "X", {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: 5000,
      panelClass: ["snackbar-danger"]
    });
  }
}
