import { Injectable } from "@angular/core";
import {
  MatSnackBar,
  MatSnackBarHorizontalPosition,
  MatSnackBarVerticalPosition,
} from "@angular/material/snack-bar";

@Injectable({
  providedIn: "root",
})
export class NotificationService {
  horizontalPosition: MatSnackBarHorizontalPosition = "end";
  verticalPosition: MatSnackBarVerticalPosition = "top";

  constructor(private _snackBar: MatSnackBar) {}

  alertSuccess(
    message: string,
    action: string = "OK",
    duration: number = 5000,
  ): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration,
      panelClass: ["snackbar-success"],
    });
  }

  alertError(
    message: string,
    action: string = "X",
    duration: number = 6000,
  ): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration,
      panelClass: ["snackbar-danger"],
    });
  }

  alertWarning(
    message: string,
    action: string = "X",
    duration: number = 5000,
  ): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration,
      panelClass: ["snackbar-warning"],
    });
  }

  alertInfo(
    message: string,
    action: string = "OK",
    duration: number = 4000,
  ): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration,
      panelClass: ["snackbar-info"],
    });
  }

  dismissAll(): void {
    this._snackBar.dismiss();
  }

  showCustom(
    message: string,
    action: string = "OK",
    duration: number = 5000,
    panelClass: string[] = [],
  ): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: duration,
      panelClass: panelClass,
    });
  }
}
