import { Component, Inject } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { AddHttumRecordsComponent } from '../dialogs/add-httum-records/add-httum-records.component';

@Component({
  selector: 'app-view-httum-records',
  imports: [],
  templateUrl: './view-httum-records.component.html',
  styleUrl: './view-httum-records.component.sass',
})
export class ViewHttumRecordsComponent {
  private subject = new Subject<void>();

  httum: any;
  loading = false;

  headerTitle = 'HTTUM Transaction Details';
  headerSubtitle = 'View HTTUM Transaction';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];

  showActionColumn = false;

  constructor(
    private dialog: MatDialog,
    public dialogRef: MatDialogRef<ViewHttumRecordsComponent>,
    @Inject(MAT_DIALOG_DATA) public data: any
  ) {}

  ngOnInit(): void {
    this.httum = this.data.httum;

    if (!this.httum) return;

    this.showActionColumn = this.data.title === 'Pending HTTUM';

    this.buildView(this.httum);
  }

  buildView(data: any) {
    this.leftColumnFields = [
      { label: 'Transaction ID', value: data.id },
      { label: 'Module', value: data.module },
      { label: 'Source System', value: data.sourceSystem },
      { label: 'Currency', value: data.currency }
    ].filter(field => field.value != null);

    this.rightColumnFields = [
      { label: 'Status', value: data.status, type: 'badge' },
      { label: 'Created By', value: data.createdBy },
      { label: 'Created On', value: this.formatDate(data.createdAt) },
      { label: 'Approved On', value: this.formatDate(data.approvedAt) }
    ].filter(field => field.value != null);

    // ✅ Top-level edit action (like sample component)
    if (this.showActionColumn) {
      this.entityActions = [
        {
          label: 'Edit',
          icon: 'edit.svg',
          onClick: () => this.updateConfig(data)
        }
      ];
    }

    // ✅ Pre-format particulars data
    const formattedParticulars = (data.particulars || []).map((p: any) => ({
      ...p,
      valueDate: this.formatDate(p.valueDate),
      amount: this.formatCurrency(p.amount),
      tranType: p.tranType === 'D' ? 'Debit'
                : p.tranType === 'C' ? 'Credit'
                : p.tranType
    }));

    this.tabs = [
      {
        label: 'Particulars Details',
        icon: 'conditions_icon.svg',
        data: formattedParticulars,
        columns: [
          { label: 'ID', field: 'id' },
          { label: 'Account', field: 'forAcid' },
          { label: 'Currency', field: 'accCurrency' },
          { label: 'SOL ID', field: 'solId' },
          { label: 'Type', field: 'tranType', type: 'badge' },
          { label: 'Amount', field: 'amount' },
          { label: 'Narration', field: 'narration' },
          { label: 'Value Date', field: 'valueDate' },
          { label: 'Header FK', field: 'headerFK' }
        ],
        actions: []
      }
    ];
  }

  formatCurrency(amount: number): string {
    if (amount == null) return '';
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(amount);
  }

  formatDate(date: any): string {
    if (!date) return '';
    const d = new Date(date);
    return `${d.getDate().toString().padStart(2, '0')}/` +
     `${(d.getMonth() + 1).toString().padStart(2, '0')}/` +
     `${d.getFullYear()}`;
  }

  updateConfig(row: any): void {
    const dialogRef = this.dialog.open(AddHttumRecordsComponent, {
      width: "1200px",
      data: {
        rowData: {
          particulars: row.particulars || [row]
        },
        title: "Pending HTTUM",
        action: "UPDATE"
      },
      disableClose: true
    });

    dialogRef.afterClosed().pipe(takeUntil(this.subject)).subscribe((result) => {
      if (result && this.data.onUpdate) {
        this.data.onUpdate(result);
        this.dialogRef.close(true);
      }
    });
  }

  back(): void {
    this.dialogRef.close();
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
