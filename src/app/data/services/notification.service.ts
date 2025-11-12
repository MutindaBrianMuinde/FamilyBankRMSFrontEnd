import { Injectable } from '@angular/core';
import { MatSnackBar, MatSnackBarHorizontalPosition, MatSnackBarVerticalPosition } from '@angular/material/snack-bar';

@Injectable({
  providedIn: 'root'
})
export class NotificationService {
  horizontalPosition: MatSnackBarHorizontalPosition = 'end';
  verticalPosition: MatSnackBarVerticalPosition = 'top';

  constructor(
    private _snackBar: MatSnackBar
  ) {}

  /**
   * Show success notification (green)
   * @param message - Success message to display
   * @param action - Action button text (default: "OK")
   * @param duration - Duration in milliseconds (default: 5000)
   */
  alertSuccess(message: string, action: string = "OK", duration: number = 5000): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: duration,
      panelClass: ["snackbar-success"]
    });
  }

  /**
   * Show error notification (red)
   * @param message - Error message to display
   * @param action - Action button text (default: "X")
   * @param duration - Duration in milliseconds (default: 6000)
   */
  alertError(message: string, action: string = "X", duration: number = 6000): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: duration,
      panelClass: ["snackbar-error", "snackbar-danger"] // Added snackbar-error for consistency
    });
  }

  /**
   * Show warning notification (orange/yellow)
   * @param message - Warning message to display
   * @param action - Action button text (default: "X")
   * @param duration - Duration in milliseconds (default: 5000)
   */
  alertWarning(message: string, action: string = "X", duration: number = 5000): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: duration,
      panelClass: ["snackbar-warning", "snackbar-danger"] // Kept snackbar-danger for backward compatibility
    });
  }

  /**
   * Show info notification (blue)
   * @param message - Info message to display
   * @param action - Action button text (default: "OK")
   * @param duration - Duration in milliseconds (default: 4000)
   */
  alertInfo(message: string, action: string = "OK", duration: number = 4000): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: duration,
      panelClass: ["snackbar-info"]
    });
  }

  /**
   * Dismiss all currently visible snackbars
   */
  dismissAll(): void {
    this._snackBar.dismiss();
  }

  /**
   * Show custom notification with custom panel classes
   * @param message - Message to display
   * @param action - Action button text
   * @param duration - Duration in milliseconds
   * @param panelClass - Custom CSS classes
   */
  showCustom(message: string, action: string = "OK", duration: number = 5000, panelClass: string[] = []): void {
    this._snackBar.open(message, action, {
      horizontalPosition: this.horizontalPosition,
      verticalPosition: this.verticalPosition,
      duration: duration,
      panelClass: panelClass
    });
  }
}