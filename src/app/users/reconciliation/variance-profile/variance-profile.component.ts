import { Component, Inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-variance-profile',
  standalone: false,
  templateUrl: './variance-profile.component.html',
  styleUrl: './variance-profile.component.scss',
})
export class VarianceProfileComponent {

  dialogTitle: string = 'Variance'
  varianceDetails: any;
  constructor(
    private dialogRef: MatDialogRef<VarianceProfileComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    console.log("Data", this.data);
    this.varianceDetails = this.data
  }

  dummy = {
    glName: 'CBK',
    currency: 'Kes',
    sourceVariance: 0,
    destinationVariance: 0,
    netComputedVariance: 0,

    leftData: {
      glNumber: '11124342232323',
      prevSourceClosingBal: 0,
      currentSourceClosingBal: 0,
      currentSourceDebits: 0,
      currentSourceCredits: 0,
      sourceDebitsCarriedForward: 0,
      sourceCreditsCarriedForward: 0,
    },
    rightData: {
      statementAccountNumber: '898989823',
      prevDestinationClosingBal: 0,
      currentDestinationClosingBal: 0,
      currentDestinationDebits: 0,
      currentDestinationCredits: 0,
      destinationDebitsCarriedForward: 0,
      destinationCreditsCarriedForward: 0,
    },

  }

  onClose() {
    this.dialogRef.close();
  }


  // Should be:
  getDetailArray(obj: any) {
    if (!obj) return [];
    return Object.keys(obj).map(key => ({
      key: this.formatKey(key),
      value: obj[key]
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
