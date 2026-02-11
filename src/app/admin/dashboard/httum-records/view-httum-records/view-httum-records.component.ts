import { Component, Inject, ViewChild } from '@angular/core';
import { MatDialogRef, MAT_DIALOG_DATA, MatDialog } from '@angular/material/dialog';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ViewDetailsComponent, ViewTab } from 'src/app/shared/components/view-details/view-details.component';
import { AddHttumRecordsComponent } from '../dialogs/add-httum-records/add-httum-records.component';
import { HttpParams } from '@angular/common/http';
import { ActivatedRoute, Router } from '@angular/router';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { ServiceService } from 'src/app/users/services/service.service';

@Component({
  selector: 'app-view-httum-records',
  imports: [],
  templateUrl: './view-httum-records.component.html',
  styleUrl: './view-httum-records.component.sass',
})
export class ViewHttumRecordsComponent {
  private subject = new Subject<void>();

  httumRecord: any;
  loading = true;

  headerTitle = 'HTTUM Record Details';
  headerSubtitle = 'View HTTUM transaction record';

  leftColumnFields: any[] = [];
  rightColumnFields: any[] = [];
  entityActions: any[] = [];
  tabs: ViewTab<any>[] = [];
  ID: number;
  status: string;
  moduleName: string;
  date: string;
  params: any;

  @ViewChild(ViewDetailsComponent) viewDetailsComponent!: ViewDetailsComponent;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private dialog: MatDialog,
    private httumService: ServiceService,
    private snackbar: SnackbarService
  ) {}

  ngOnInit(): void {
    this.ID = Number(this.route.snapshot.paramMap.get('id'));
    this.status = this.route.snapshot.queryParamMap.get('status');
    this.moduleName = this.route.snapshot.queryParamMap.get('moduleName');
    this.date = this.route.snapshot.queryParamMap.get('date');

    if (!this.ID) return;

    const id = this.ID;

    this.params = new HttpParams()
      .set("page", 0)
      .set("size", 10)
      .set('moduleName', this.moduleName)
      .set('date', this.date)
      .set('status', this.status)

    this.fetchRecords(this.params, id);
  }

  fetchRecords(params: HttpParams, id: number) {
    this.loading = true;

    this.httumService.fetchAllHTTUM(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (res) => {
          const records = res || [];
          const record = records.find((r: any) => r.id === id);

          if (!record) {
            this.snackbar.alertError('HTTUM Record not found');
            this.loading = false;
            return;
          }

          this.httumRecord = record;
          this.buildView(record);
          this.loading = false;
        },
        error: () => {
          this.snackbar.alertError('Failed to load HTTUM records');
          this.loading = false;
        }
      });
  }

  formatDotNetDate(dateArray: number[]): string {
    if (!dateArray || dateArray.length < 3) return '';
    const [year, month, day] = dateArray;
    const jsDate = new Date(year, month - 1, day);
    return `${jsDate.getDate().toString().padStart(2, '0')}/` +
           `${(jsDate.getMonth() + 1).toString().padStart(2, '0')}/` +
           `${jsDate.getFullYear()}`;
  }

  buildView(data: any) {
    this.leftColumnFields = [
      { label: 'Module Name', value: data.moduleName },
      { label: 'Batch Number', value: data.batchNumber },
      { label: 'Transaction Type', value: data.transactionType },
      { label: 'Approval Status', value: data.approvalStatus }
    ];

    this.rightColumnFields = [
      { label: 'Created By', value: data.createdBy },
      { label: 'Created On', value: this.formatDotNetDate(data.createdAt) },
      { label: 'Verified By', value: data.verifiedBy },
      { label: 'Verified On', value: this.formatDotNetDate(data.verifiedDate) }
    ];

    const formattedParticulars = (data.particulars || []).map((item: any) => ({
      ...item,
      amount: item.amount != null
        ? new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: item.accCurrency || 'USD'
          }).format(item.amount)
        : '',
      valueDate: this.formatDotNetDate(item.valueDate)
    }));

    this.tabs = [
      {
        label: 'Particulars',
        icon: 'duplicate_icon.svg',
        data: formattedParticulars,
        columns: [
          { label: 'ID', field: 'id' },
          { label: 'Account', field: 'forAcid' },
          { label: 'Currency', field: 'accCurrency' },
          { label: 'SOL ID', field: 'solId' },
          { label: 'Type', field: 'tranType' },
          { label: 'Amount', field: 'amount' },
          { label: 'Narration', field: 'narration' },
          { label: 'Value Date', field: 'valueDate' },
          { label: 'Header FK', field: 'headerFK' }
        ],
        actions: data.approvalStatus === 'Pending'
          ? [
              {
                label: 'Edit',
                icon: 'edit.svg',
                onClick: (row: any) => this.editParticular(row)
              }
            ]
          : []
      }
    ];
  }

  back(): void {
    this.router.navigate(['/admin/dashboard/httum-records']);
  }

  editParticular(row: any): void {
    const dialogRef = this.dialog.open(AddHttumRecordsComponent, {
      width: '1200px',
      disableClose: true,
      data: {
        rowData: {
          particulars: [row]
        },
        title: 'Pending HTTUM',
        action: 'UPDATE'
      }
    });

    dialogRef.afterClosed().subscribe((result) => {
      if (result) {
        this.fetchRecords(this.params, this.ID);
      }
    });
  }

  ngOnDestroy(): void {
    this.subject.next();
    this.subject.complete();
  }
}
