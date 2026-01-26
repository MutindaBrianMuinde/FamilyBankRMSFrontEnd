import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-b2c-imt-view-records',
  standalone: false,
  templateUrl: './b2c-imt-view-records.component.html',
  styleUrl: './b2c-imt-view-records.component.sass'
})
export class B2cImtViewRecordsComponent implements OnInit {

  displayedData: {
    label: string;
    value: any;
    originalKey: string;
  }[] = [];

  /** Fields that should never be shown */
  private excludeFields = [
    'action',
    'select'
  ];

  constructor(
    public dialogRef: MatDialogRef<B2cImtViewRecordsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    if (!this.data?.rowData) {
      return;
    }

    this.prepareDisplayData();
  }

  private prepareDisplayData(): void {
    const rowData = this.data.rowData;

    this.displayedData = Object.keys(rowData)
      .filter(key => !this.excludeFields.includes(key))
      .map(key => ({
        originalKey: key,
        label: this.formatColumnName(key),
        value: this.formatValue(key, rowData[key])
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  /** Converts camelCase / snake_case into readable labels */
  private formatColumnName(column: string): string {
    return column
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^./, c => c.toUpperCase())
      .trim();
  }

  private formatValue(key: string, value: any): any {
    if (value === null || value === undefined || value === '') {
      return 'N/A';
    }

    if ((key === 'createdAt' || key === 'updatedAt') && Array.isArray(value)) {
      return this.formatDateArray(value);
    }

    // Date fields (timestamps)
    if (this.isDateField(key) && typeof value === 'number') {
      return this.formatTimestamp(value);
    }

    // Boolean
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    // Amounts / rates
    if (this.isAmountField(key) && !isNaN(value)) {
      return this.formatAmount(value);
    }

    // Arrays
    if (Array.isArray(value)) {
      return value.join(', ');
    }

    return value;
  }

  private isDateField(key: string): boolean {
    return key.toLowerCase().includes('date') || key.toLowerCase().includes('updatedAt');
  }

  private isAmountField(key: string): boolean {
    return key.toLowerCase().includes('amount') || key.toLowerCase().includes('rate');
  }

  private formatTimestamp(timestamp: number): string {
    const ts = timestamp.toString().length === 10
      ? timestamp * 1000
      : timestamp;

    return new Date(ts).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  private formatDateArray(dateArr: number[]): string {
    const [year, month, day, hour, minute, second] = dateArr;

    const date = new Date(
      year,
      month - 1, // JS months are 0-based
      day,
      hour,
      minute,
      second
    );

    return date.toLocaleString('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  }

  private formatAmount(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  closeDialog(): void {
    this.dialogRef.close();
  }
}
