import { Component } from "@angular/core";
import { Router } from "@angular/router";
import { NotificationService } from "src/app/data/services/notification.service";
import { ConfigshandlerService } from "../../services/configshandler.service";
import { MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-add-currency',
  templateUrl: './add-currency.component.html',
  styleUrls: ['./add-currency.component.scss'],
   standalone: false,
})
export class AddCurrencyComponent {
  currencyName: string = '';
  status: boolean = false;
  loading: boolean = false;

  constructor(
    private dialogRef: MatDialogRef<AddCurrencyComponent>,
    private router: Router,
    private notificationService: NotificationService,
    private configservice: ConfigshandlerService
  ) {}

  ngOnInit(): void {}

  onSubmit() {
    this.loading = true;

    const currencyData = {
      currencyName: this.currencyName,
      status: this.status,
    };

    this.configservice.createCurrency(currencyData).subscribe({
      next: (res) => {
        this.notificationService.alertSuccess('Currency added successfully!');
        this.router.navigate(['/admin/configurations/glconfigs/currency']); 
      },
      error: (err) => {
        this.loading = false;
        this.notificationService.alertError('Failed to add currency: ' + err.message);
      },
      complete: () => {
        this.loading = false;
        this.dialogRef.close(); 
        
      }
    });
  }

  onClose() {
    this.dialogRef.close();
  }
}