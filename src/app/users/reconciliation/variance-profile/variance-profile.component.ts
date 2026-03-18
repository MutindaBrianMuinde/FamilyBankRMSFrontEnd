import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-variance-profile',
  standalone: false,
  templateUrl: './variance-profile.component.html',
  styleUrl: './variance-profile.component.scss',
})
export class VarianceProfileComponent {

  dialogTitle: string = 'Variance Details'
  varianceDetails: any;

  leftDetails: { key: string; value: any }[] = [];
  rightDetails: { key: string; value: any }[] = [];
  constructor(
    private dialogRef: MatDialogRef<VarianceProfileComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    console.log("Data", this.data);
    this.varianceDetails = {
      glName: data?.glName,
      statementAccountNumber: data?.statementAccountNumber,
      glNumber: data?.glNumber,
      currency: data?.currency,
      sourceVariance: data?.sourceVariance,
      destinationVariance: data?.destinationVariance,
      netComputedVariance: data?.netComputedVariance,
      hasMTs: data?.hasMTs,
      leftData: {
        prevSourceClosingBal: data?.prevSourceClosingBal,
        currentSourceClosingBal: data?.currentSourceClosingBal,
        currentSourceDebits: data?.currentSourceDebits,
        currentSourceCredits: data?.currentSourceCredits,
        sourceDebitsCarriedForward: data?.sourceDebitsCarriedForward,
        sourceCreditsCarriedForward: data?.sourceCreditsCarriedForward,
      },
      rightData: {
        prevDestinationClosingBal: data?.prevDestinationClosingBal,
        currentDestinationClosingBal: data?.currentDestinationClosingBal,
        currentDestinationDebits: data?.currentDestinationDebits,
        currentDestinationCredits: data?.currentDestinationCredits,
        destinationDebitsCarriedForward: data?.destinationDebitsCarriedForward,
        destinationCreditsCarriedForward: data?.destinationCreditsCarriedForward,
      },
    }

     // Precompute arrays for template binding (defensive)
     this.leftDetails = this.getDetailArray(this.varianceDetails.leftData);
     this.rightDetails = this.getDetailArray(this.varianceDetails.rightData);
  }

  onClose() {
    this.dialogRef.close();
  }


  // Should be:
  getDetailArray(obj: any) {
    if (!obj) return [];
    return Object.keys(obj).map(key => ({
      key: this.formatKey(key),
      value: obj[key] ?? '_'
    }));
  }

  formatKey(key: string): string {
    // Convert camelCase to Title Case
    return key
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }
}
