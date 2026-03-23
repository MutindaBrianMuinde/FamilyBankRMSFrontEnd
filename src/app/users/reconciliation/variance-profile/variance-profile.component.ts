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
      destVariance: data?.destinationVariance,
      netVariance: data?.netComputedVariance,
      hasMTs: data?.hasMTs,
      leftData: {
        prevSourceClosingBal: data?.prevSourceClosingBal,
        sourceDebitsCarriedForward: data?.sourceDebitsCarriedForward,
        sourceCreditsCarriedForward: data?.sourceCreditsCarriedForward,
        currentSourceDebits: data?.currentSourceDebits,
        currentSourceCredits: data?.currentSourceCredits,
        currentSourceClosingBal: data?.currentSourceClosingBal,
      },
      rightData: {
        prevDestClosingBal: data?.prevDestinationClosingBal,
        destDebitsCarriedForward: data?.destinationDebitsCarriedForward,
        destCreditsCarriedForward: data?.destinationCreditsCarriedForward,
        currentDestDebits: data?.currentDestinationDebits,
        currentDestCredits: data?.currentDestinationCredits,
        currentDestClosingBal: data?.currentDestinationClosingBal,
      },
    }

     // Precompute arrays for template binding (defensive)
     this.leftDetails = this.getDetailArray(this.varianceDetails.leftData);
     this.rightDetails = this.getDetailArray(this.varianceDetails.rightData);
  }

  getHasMTs(hasMTs: boolean): {text: string, class: string} {
    if( hasMTs === true) {
      return {
        text: 'Yes',
        class: 'text-[#2A5CAA] bg-[#2A5CAA]/10'
      }}else 
        return {
          text: 'No',
          class: 'text-white bg-[#2A5CAA]'
        }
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
