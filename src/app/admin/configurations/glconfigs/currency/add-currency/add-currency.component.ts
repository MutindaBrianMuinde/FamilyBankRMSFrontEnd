import { Component, Inject, OnInit } from "@angular/core";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

type ActionType = 'ADD' | 'UPDATE' | 'VIEW' | 'ACTIVATE' | 'DEACTIVATE';



// interface CurrencyDialogData {
//   actionType: ActionType;
//   data?: any;
// }

@Component({
  selector: 'app-add-currency',
  templateUrl: './add-currency.component.html',
  styleUrls: ['./add-currency.component.scss'],
   standalone: false,
})
export class AddCurrencyComponent  implements OnInit{

mode: 'add' | 'view' | 'update' | 'delete' = 'add';
isReadonly = false;

 currencyId: number | null = null;
  currencyName: string = '';
  status: boolean = true;
  loading: boolean = false;
  actionType!: ActionType;

  constructor(
    private dialogRef: MatDialogRef<AddCurrencyComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService,
     @Inject(MAT_DIALOG_DATA) public data: any,
  ) {}

  ngOnInit(): void {

    if (this.data) {
      this.mode =this.data.mode;

      if (this.data.row) {
        const row = this.data.row;
        this.currencyId = row.id;
        this.currencyName = row.currencyName;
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
        this.notificationService.alertError('Failed to delete subsidiary: ' + err.message);
      },
      complete: () => (this.loading = false)
    });
    return;
  }

  // add/update payload
  const payload = {
    currencyName: this.currencyName,
    status: this.status===true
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
      this.notificationService.alertError('Failed to save subsidiary: ' + err.message);
    },
    complete: () => (this.loading = false)
  });
}

  dialogTitle(): string {
    switch(this.mode) {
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