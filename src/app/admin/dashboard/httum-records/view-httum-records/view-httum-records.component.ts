import { Component, ViewChild } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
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
  standalone: false,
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
    console.log('Route parameters:', {
      ID: this.ID,
      status: this.status,
      moduleName: this.moduleName,
      date: this.date
    });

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
          const records = res.data || [];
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

  formatTimestamp(timestamp: number): string {
    if (!timestamp) return '';

    const date = new Date(timestamp);

    return `${date.getDate().toString().padStart(2, '0')}/` +
          `${(date.getMonth() + 1).toString().padStart(2, '0')}/` +
          `${date.getFullYear()} ` +
          `${date.getHours().toString().padStart(2, '0')}:` +
          `${date.getMinutes().toString().padStart(2, '0')}`;
  }

  buildView(data: any) {

    this.leftColumnFields = [
      { label: 'Recon Type', value: data.reconType },
      { label: 'Transaction ID', value: data.tranId },
      { label: 'Status', value: data.status }
    ];

    this.rightColumnFields = [
      { label: 'Entered By', value: data.enteredBy },
      { label: 'Entered Date', value: this.formatTimestamp(data.enteredDate) },
      { label: 'Recon Date', value: this.formatTimestamp(data.reconDate) },
      { label: 'Retries', value: data.retries }
    ];

    const formattedParticulars = (data.particulars || []).map((item: any) => ({
      ...item,
      amount: item.amount,
      valueDate: item.valueDate
    }));

    this.tabs = [
      {
        label: 'Particulars',
        icon: 'duplicate_icon.svg',
        data: formattedParticulars,
        columns: [
          { label: 'ID', field: 'id' },
          { label: 'Account', field: 'forAcid' },
          { label: 'Type', field: 'tranType' },
          { label: 'Amount', field: 'amount' },
          { label: 'Narration', field: 'narration' },
          { label: 'Value Date', field: 'valueDate' }
        ],
        actions: data.status === 'PENDING'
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
