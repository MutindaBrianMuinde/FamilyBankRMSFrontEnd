import { Component, EventEmitter, Inject, OnInit, Output } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { AddHttumRecordsComponent } from '../add-httum-records/add-httum-records.component';

@Component({
  selector: 'app-view-httum-records',
  standalone: false,
  templateUrl: './view-httum-records.component.html',
  styleUrls: ['./view-httum-records.component.sass']
})
export class ViewHttumRecordsComponent implements OnInit {
  columns: string[] = [];
  dataSource: MatTableDataSource<any>;
  @Output() refreshTrigger: EventEmitter<void> = new EventEmitter<void>();
  particularsHeaders: string[] = ['ID', 'Account', 'Currency', 'SOL ID', 'Type', 'Amount', 'Narration', 'valueDate', 'headerFK'];
  dateColumns = ['valueDate', 'postedOn', 'settlementDate', 'reconDate', 'enteredDate', 'postedDate', 'verifiedDate', 'tranDate'];
  showActionColumn: boolean = false;

  constructor(
    private dialog: MatDialog,
    public dialogRef: MatDialogRef<ViewHttumRecordsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {
    this.dataSource = new MatTableDataSource(this.data.httum.particulars || [this.data.httum]);
  }

  ngOnInit(): void {
    // Get all columns from the rowData object except 'particulars'
    this.columns = Object.keys(this.data.httum).filter(col => col !== 'particulars');

    // Flatten forAcid with tranType info if particulars exist
    if (this.data.httum.particulars && this.data.httum.particulars.length > 0) {
      this.data.httum.particulars.forEach((item: any, index: number) => {
        let accountLabel = '';
        if (item.tranType === 'D') {
          accountLabel = 'Debit Account';
        } else if (item.tranType === 'C') {
          accountLabel = 'Credit Account';
        } else {
          accountLabel = `Account ${index + 1}`;
        }

        this.data.httum[accountLabel] = item.forAcid;
        this.columns.push(accountLabel);
      });
    }

    // Show action column ONLY for 'Pending HTTUM' title
    if (this.data.title === 'Pending HTTUM') {
      this.particularsHeaders = [...this.particularsHeaders, 'Action']; // Add Action to the end
      this.showActionColumn = true;
    }
  }

  refresh() {
    const filterInputElement = document.getElementById('search-input') as HTMLInputElement;
    if (filterInputElement) {
      filterInputElement.value = '';
      this.dataSource.filter = '';
    }
    this.refreshTrigger.emit();
    this.dataSource.data = this.data.httum.particulars || [this.data.httum];
  }

  isDateColumn(column: string): boolean {
    return this.dateColumns.includes(column);
  }

  formatColumnName(column: string): string {
    return column.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
  }

  updateConfig(row: any): void {
    const dialogRef = this.dialog.open(AddHttumRecordsComponent, {
      width: "1200px",
      data: {
        rowData: {
          particulars: row.particulars || [row]
        },
        title: "All Pending HTTUM Records",
        action: "UPDATE"
      },
      disableClose: true
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.refresh();
        if (this.data.onUpdate) {
          this.data.onUpdate(result);
        }
      }
    });
  }
}