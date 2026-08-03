import { Component, Inject, OnInit } from "@angular/core";
import { Router } from "@angular/router";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
@Component({
  selector: 'app-add-currency',
  templateUrl: './add-currency.component.html',
  styleUrls: ['./add-currency.component.scss'],
  standalone: false,
})
export class AddCurrencyComponent implements OnInit {
  mode: 'add' | 'view' | 'update' | 'delete' = 'add';
  isReadonly = false;
  currencyId: number | null = null;
  currencyName: string = '';
  currencyCode: string = '';
  status: boolean = true;
  loading: boolean = false;
  constructor(
    private dialogRef: MatDialogRef<AddCurrencyComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
    @Inject(MAT_DIALOG_DATA) public data: any,
  ) { }

  ngOnInit(): void {

    if (this.data) {
      this.mode = this.data.mode;

      if (this.data.row) {
        const row = this.data.row;
        this.currencyId = row.id;
        this.currencyName = row.currencyName;
        this.currencyCode= row.currencyCode;
        this.status = row.status;
      }
    }

    if (this.mode === 'view') {
      this.isReadonly = true;
    }
  }
  onSubmit() {
    if (this.isReadonly) return;

    this.loading = true;

    if (this.mode === 'delete') {
      // call delete service
      this.configservice.deleteCurrency(this.currencyId).subscribe({
        next: (response) => {
          this.notificationService.alertSuccess(response.message);
          this.dialogRef.close();
        },
        error: (err) => {
          this.loading = false;
          const errorMessage = err.error?.message || err.message || 'Failed to delete currency';
          this.notificationService.alertError(errorMessage);
        },
        complete: () => (this.loading = false)
      });
      return;
    }
    const payload = {
      currencyName: this.currencyName,
      currencyCode: this.currencyCode,
      status: this.status
    };

    let request$;
    if (this.mode === 'update') {
      request$ = this.configservice.updateCurrency(this.currencyId, payload);
    } else if (this.mode === 'add') {
      request$ = this.configservice.createCurrency(payload);
    } else {
      return;
    }

    request$.subscribe({
      next: (response) => {
        this.notificationService.alertSuccess(response.message);
        this.dialogRef.close();
      },
      error: (err) => {
        this.loading = false;
        const errorMessage = err.error?.message || err.message || 'Failed to save currency';
        this.notificationService.alertError(errorMessage);
      },
      complete: () => (this.loading = false)
    });
  }

  dialogTitle(): string {
    switch (this.mode) {
      case 'add': return 'Add Currency';
      case 'update': return 'Update Currency';
      case 'view': return 'View Currency';
      case 'delete': return 'Delete Currency';
      default: return 'Currency';
    }
  }
  onClose() {
    this.dialogRef.close();
  }
}