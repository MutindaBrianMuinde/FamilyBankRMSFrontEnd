import { Component, Inject} from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';

@Component({
  selector: 'app-transaction-profile',
  standalone: false,
  templateUrl: './transaction-profile.component.html',
  styleUrl: './transaction-profile.component.scss',
})
export class TransactionProfileComponent {

  constructor(
    public dialogRef: MatDialogRef<TransactionProfileComponent>,
    private snackbar: NotificationToastService,
    @Inject(MAT_DIALOG_DATA) public transactionData: any
  ){}

  transactionDetails: any = {
    rrn: 'QWE234DE33',
    tranAmount: '45000',
    status: 'Match',
    tranType: 'Debit',
    valueDate: '2023-01-01',
    tranDate: '2023-01-01',
    tranParticular: 'Account to Mobile Money Transfer: QWE234DE33 : 0767203111',
    tranRemarks: 'Transfer to Mobile Money: QWE234DE33 : 0767203111',
  }

  ngOnInit(){
    console.log("Transaction Data", this.transactionData)
  }

  copyRRN(rrn: string, item: string){
    navigator.clipboard.writeText(rrn)
    this.snackbar.alertSuccess(`${item} copied to clipboard!`);
  }

  formatDotNetDate(dateArray: number[]): string {
    if (!dateArray || dateArray.length < 3) return '';
    const [year, month, day] = dateArray;
    const jsDate = new Date(year, month - 1, day);
    return `${jsDate.getDate().toString().padStart(2, '0')}/` +
    `${(jsDate.getMonth() + 1).toString().padStart(2, '0')}/` +
    `${jsDate.getFullYear()}`;
  }

  close(){
    this.dialogRef.close();
  }
  
}
