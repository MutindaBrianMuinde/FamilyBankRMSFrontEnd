import { Component, Inject, OnInit } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';

@Component({
  selector: 'app-b2c-imt-view-records',
  standalone: false,
  templateUrl: './b2c-imt-view-records.component.html',
  styleUrl: './b2c-imt-view-records.component.sass'
})
export class B2cImtViewRecordsComponent implements OnInit {
  rawData: any[] = [];
  displayedData: any[] = [];
  
  // Common fields to always display
  commonFields = [
    'rrn',
    'tranId',
    'tranAmount',
    'valueDate',
    'tranParticular',
    'status',
    'exceptionReason',
    'description'
  ];

  constructor(
    public dialogRef: MatDialogRef<B2cImtViewRecordsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    console.log('Dialog data:', this.data); // Debug log
    
    // If columns are provided in data, use them
    if (this.data.columns && this.data.columns.length > 0) {
      this.rawData = this.data.columns;
    } else {
      // Otherwise, extract columns from rowData keys
      this.rawData = this.extractColumnsFromRowData();
    }
    
    // Format the data for display
    this.prepareDisplayData();
  }

  private extractColumnsFromRowData(): string[] {
    if (!this.data.rowData) return [];
    
    // Get all keys from rowData
    const allKeys = Object.keys(this.data.rowData);
    
    // Filter out technical/internal fields
    const excludeFields = [
      'id', 
      'createdAt', 
      'updatedAt', 
      'createdBy', 
      'updatedBy',
      'glMaintenanceId',
      'processedDate',
      'reconDate'
    ];
    
    return allKeys.filter(key => 
      !excludeFields.includes(key) && 
      this.data.rowData[key] !== null &&
      this.data.rowData[key] !== undefined &&
      key !== 'action'
    );
  }

  private prepareDisplayData(): void {
    if (!this.data.rowData || !this.rawData.length) return;
    
    // Create an array of objects with label and value
    this.displayedData = this.rawData
      .filter(column => 
        column !== 'action' && 
        column !== 'select' &&
        this.data.rowData[column] !== null &&
        this.data.rowData[column] !== undefined
      )
      .map(column => ({
        label: this.formatColumnName(column),
        value: this.formatValue(column, this.data.rowData[column]),
        originalKey: column
      }))
      .sort((a, b) => {
        // Sort important fields first
        const order = ['RRN', 'Tran ID', 'Amount', 'Status', 'Value Date', 'Transaction Particular'];
        const indexA = order.indexOf(a.label);
        const indexB = order.indexOf(b.label);
        
        if (indexA !== -1 && indexB !== -1) return indexA - indexB;
        if (indexA !== -1) return -1;
        if (indexB !== -1) return 1;
        return a.label.localeCompare(b.label);
      });
  }

  formatColumnName(column: string): string {
    // Convert camelCase/PascalCase to normal text with spaces
    const result = column
      .replace(/([A-Z])/g, ' $1')
      .replace(/_/g, ' ')
      .replace(/^./, str => str.toUpperCase())
      .trim();
    
    // Specific mappings for common fields
    const mappings: {[key: string]: string} = {
      'rrn': 'RRN',
      'tranId': 'Transaction ID',
      'tranAmount': 'Amount',
      'valueDate': 'Value Date',
      'tranParticular': 'Transaction Particular',
      'tranParticular2': 'Transaction Particular 2',
      'tranRemarks': 'Transaction Remarks',
      'exceptionReason': 'Exception Reason',
      'glName': 'GL Name',
      'glNumber': 'GL Number',
      'tranType': 'Transaction Type',
      'tranDate': 'Transaction Date',
      'source': 'Source',
      'status': 'Status',
      'description': 'Description',
      'isVerified': 'Is Verified',
      'phoneNumber': 'Phone Number',
      'cardNumber': 'Card Number',
      'customerAccount': 'Customer Account',
      'statementAccount': 'Statement Account',
      'channel': 'Channel',
      'branch': 'Branch',
      'agentCode': 'Agent Code',
      'refNum': 'Reference Number',
      'invoiceId': 'Invoice ID',
      'consumerId': 'Consumer ID',
      'paymentTrackingId': 'Payment Tracking ID',
      'fxAmount': 'FX Amount',
      'commissionAmount': 'Commission Amount',
      'feeAmount': 'Fee Amount',
      'totalAmount': 'Total Amount',
      'rate': 'Rate',
      'refCurrency': 'Reference Currency',
      'accountCurrency': 'Account Currency',
      'transactionCurrency': 'Transaction Currency'
    };
    
    return mappings[column] || result;
  }

  formatValue(key: string, value: any): any {
    if (value === null || value === undefined || value === '') {
      return 'N/A';
    }
    
    // Handle date fields
    const dateFields = ['valueDate', 'tranDate', 'reconDate', 'matchDate', 'processedDate'];
    if (dateFields.includes(key) && typeof value === 'number') {
      return this.formatTimestamp(value);
    }
    
    // Handle boolean fields
    if (key === 'isVerified') {
      return value ? 'Yes' : 'No';
    }
    
    // Handle amount fields
    if (key.includes('Amount') || key === 'tranAmount' || key === 'totalAmount') {
      return this.formatAmount(value);
    }
    
    // Handle array fields (like createdAt, updatedAt)
    if (Array.isArray(value)) {
      return value.join(', ');
    }
    
    return value;
  }

  formatTimestamp(timestamp: number): string {
    if (!timestamp) return 'N/A';
    
    // Check if timestamp is in milliseconds (13 digits) or seconds (10 digits)
    const adjustedTimestamp = timestamp.toString().length === 10 
      ? timestamp * 1000 
      : timestamp;
    
    try {
      const date = new Date(adjustedTimestamp);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch (error) {
      console.error('Error formatting timestamp:', timestamp, error);
      return 'Invalid Date';
    }
  }

  formatAmount(amount: number): string {
    if (amount === null || amount === undefined) return 'N/A';
    
    // Format as currency with 2 decimal places
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'TZS', // Change to your currency
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  closeDialog(): void {
    this.dialogRef.close();
  }
}