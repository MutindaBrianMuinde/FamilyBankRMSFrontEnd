import { Component, Inject } from '@angular/core';
import { ConfigshandlerService } from '../../services/configshandler.service';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-view-currency',
  templateUrl: './view-currency.component.html',
  styleUrl: './view-currency.component.scss',
  standalone: false,

})
export class ViewCurrencyComponent {
  currency: any;
  isLoading = true;

  constructor(
    private configService: ConfigshandlerService,
    public dialogRef: MatDialogRef<ViewCurrencyComponent>,
    @Inject(MAT_DIALOG_DATA) public data: { id: string }
  ) { }
  ngOnInit(): void {
    this.loadCurrency();
  }

  loadCurrency() {
    this.isLoading = true;
    const currencyId = Number(this.data.id); 
    this.configService.getCurrencyById(currencyId).subscribe({
      next: (res: any) => {
        this.currency = res; 
        this.isLoading = false;
      },
      error: (err) => {
        console.error('Error fetching currency:', err);
        this.isLoading = false;
      },
    });
  }

  close() {
    this.dialogRef.close();
  }

  getCreatedAt(): Date | null {
    if (!this.currency?.createdAt) return null;
    const c = this.currency.createdAt;
    return new Date(
      c[0],
      c[1] - 1,
      c[2],
      c[3], c[4], c[5], c[6] / 1000000
    );
  }
}
