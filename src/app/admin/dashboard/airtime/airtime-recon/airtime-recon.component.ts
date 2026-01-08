import { SelectionModel } from '@angular/cdk/collections';
import { DatePipe } from '@angular/common';
import { HttpParams } from '@angular/common/http';
import { Component, EventEmitter, OnInit, Output, ViewChild } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { BehaviorSubject, Subject, takeUntil } from 'rxjs';
import { pastDateOnly, dateRange } from 'src/app/Validators/date-validators';
import { UserError } from 'src/app/shared/data/error';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { MatTabChangeEvent } from '@angular/material/tabs';
import { B2cService } from '../services/b2c.service';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';

@Component({
  selector: 'app-airtime-recon',
  standalone: false,
  templateUrl: './airtime-recon.component.html',
  styleUrl: './airtime-recon.component.sass'
})
export class AirtimeReconComponent extends BaseComponent implements OnInit{
  dateForm: FormGroup = new FormGroup({
    date: new FormControl("", Validators.required),
  });
  readonly pastDateOnly = pastDateOnly;
  all: BehaviorSubject<any> = new BehaviorSubject([]);
  matched: BehaviorSubject<any> = new BehaviorSubject([]);
  mismatch: BehaviorSubject<any> = new BehaviorSubject([]);
  manual: BehaviorSubject<any> = new BehaviorSubject([]);
  debit: BehaviorSubject<any> = new BehaviorSubject([]);
  charges: BehaviorSubject<any> = new BehaviorSubject([]);
  reversal: BehaviorSubject<any> = new BehaviorSubject([]);
  failed: BehaviorSubject<any> = new BehaviorSubject([]);
  spillovers: BehaviorSubject<any> = new BehaviorSubject([]);
  paidin: BehaviorSubject<any> = new BehaviorSubject([]);
  finCharges: BehaviorSubject<any> = new BehaviorSubject([]);

  loading: boolean = false;
  readonly dateRange = dateRange;
  date: any;
  hideData: boolean = false;
  pages: number[] = []; 
  totalRows = 0;
  pageSize = 10;
  currentPage = 0;
  pageSizeOptions: number[] = [10, 25, 50, 75];
  page = 0;
  size = 10;
  sortBy = "id";
  direction = "asc";
  selection = new SelectionModel<any>(true, []);
  selectedDateString: string = null;

  allRecords = 0;
  matchedRecords = 0;
  mismatchRecords = 0;
  totalRecords: number = 0;
  manualRecords: number = 0;
  spillOverRecords: number = 0;
  paidInRecords: number = 0;
  finChargesRecords: number = 0;
  unMatchedRecords: number = 0;
  debitRecords: number = 0;
  spillOverAmount: number = 0;
  manualAmount: number = 0;
  exceptionAmount: number = 0;
  totalAmount: number = 0;
  matchedAmount: number = 0;
  unmatchedAmount: number = 0;
  settledFloatAmount: number = 0;
  manualReversalAmount: number = 0;
  onNav: boolean = true;
  isReconciliationInitiated = false;
  isLoading: boolean = true;
  totalItems = 0;
  data: any[] = [];
  totalPages = 0;

  received_Subsidiary: string;
  dataSource!: MatTableDataSource<any>;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;
  destroy$: Subject<boolean> = new Subject<boolean>();
  finacleClosingBal: any;
  finacleOpeningBal: any;
  totalException: any;
  totalManual: any;
  webClosingBalance: any;
  totalCharges: any;
  variance: any;
  dateString: string;
  isDataFetched: boolean;
  thirdPartyName: string;
  activeTab: string = 'All Records';
  @Output() activeTabChange: EventEmitter<string> = new EventEmitter<string>();
  dateToPass: string;
  balancesReconDate: any;
  chargeRecords: number = 0;
  reversalRecords: number = 0;
  failedRecords: number = 0;

  selectedReconType: string = 'Mobile';
  filteredModuleTypes: string[] = [];
  moduleTypes: String[] = []; 
  selectedModuleType = '';

  constructor(
    private _datePipe: DatePipe,
    private dialog: MatDialog,
    private snackbar: SnackbarService,
    private b2cImtService: B2cService,
    private configService: ConfigshandlerService,
  ) { 
    super();
  }

  cardList = [
    { title: 'Total Transactions', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Matched', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Exceptions', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Manual Validation', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Manual Verification', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Reimbursed', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Auto Reversal', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Spillovers', count: 0, icon: 'accounts_icon.svg' },
    { title: 'Posting File', count: 0, icon: 'accounts_icon.svg' }
  ];

  ngOnDestroy(): void {
    this.destroy$.next(true);
    this.destroy$.complete();
  }

  onTabChange(event: MatTabChangeEvent) {
    const activeTab = event.tab.textLabel;
    this.activeTabChange.emit(activeTab);
    console.log("active tab: ", activeTab)
  }

  onReconTypeChange(value: string): void {
    this.selectedReconType = value;
  }

  /** Fetch modules */
  getModules(): void {
    this.isLoading = true;

    this.configService
      .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
      .subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || []).map(
            (item: any) => item.moduleName
          );
          console.log('Fetched module types:', this.moduleTypes);
          this.isLoading = false;
        },
        error: (err) => {
          this.snackbar.alertError('Failed to load module types');
          this.isLoading = false;
        }
      });
  }

  onModuleTypeChange(moduleType: string): void {
    this.selectedModuleType = moduleType;
    console.log('Selected module type:', this.selectedModuleType);
    // const cards = this.moduleCards[moduleType] || this.moduleCards.default;
    // this.cardList = this.createCards(cards);
  }

  initReconDate() {
    this.loading = true;
    const params = new HttpParams()
      .set("date", this.dateString)
    this.b2cImtService.initReconDate(params).subscribe({
      next: (response) => {
        this.loading = false;

        if (response.statusCode != 200) {

          throw new UserError(response.message);
          // this.snackbar.showNotification(response.message, "snackbar-danger")
        }
        else {

          this.snackbar.showNotification(response.message, "snackbar-success");
          this.getAllTrans(0, 10);
          this.getAllMatched(0, 10);
          this.getAllMisMatched(0, 10);
          this.getAllManual(0, 10);
          this.getAllReversals(0, 10);
          this.getAllCharges(0, 10);
          this.getAllFailed(0, 10);
          this.getAllSpillovers(0, 10);
          this.getAllPaidIns(0, 10);
          this.getAllFinCharges(0, 10);
          this.getAllDebit(0, 10);
          this.getTransactionAnalytics();
          this.getWebTransactionAnalytics();
          this.getFinChargesCount();
          this.getSummary();

          // Set the flag to true after the first successful reconciliation
          // this.isReconciliationInitiated = true;
        }

      },
      error: (error) => {
        this.loading = false;
        console.log(error, 'error after initiating ria rwanda');

        throw new UserError(error);

      },
      complete: () => (this.loading = false),
    });
  }



  getAllTrans(page, size) {
    // this.isDataFetched = false
    const params = new HttpParams()
      .set("page", page)
      .set("size", size)
      .set("date", this.dateString)
      .set("status", "All")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('all', data)
          this.all.next(data);
        },

        error: (err) => console.log("fetch all failed"),
      });
  }


  getAllMatched(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Match")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log("match", data);

          this.matched.next(data);
        },
        error: (err) => {
          console.log("error");
          this.loading = false;
        },
      });
  }



  getAllMisMatched(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Exception")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('exceptions', data)
          this.mismatch.next(data);
        },
        error: (err) => {
          console.log("error");
          this.loading = false;
        },
      });
  }


  selectedDate: string = "";
  onDateChange(event) {
    const date = event.value;
    this.selectedDate = this._datePipe.transform(date, "yyyy-MM-dd")

    this.dateTransform();
    this.getTransactionAnalytics();
    this.getWebTransactionAnalytics()
    this.getFinChargesCount();
    this.getSummary();
    this.getAllTrans(0, 10);
    this.getAllMatched(0, 10);
    this.getAllMisMatched(0, 10);
    this.getAllManual(0, 10);
    this.getAllReversals(0, 10);
    this.getAllCharges(0, 10);
    this.getAllFailed(0, 10);
    this.getAllSpillovers(0, 10);
    this.getAllPaidIns(0, 10);
    this.getAllDebit(0, 10);
    this.getAllFinCharges(0, 10);
    this.hideData = true;
    this.onNav = false;
  }


  onSelect(event) {
    const select = event.value;
    this.getTransactionAnalytics();
    this.getWebTransactionAnalytics()
    this.getFinChargesCount();
    this.getSummary();
    this.dateTransform();
    this.getAllTrans(0, 10);
    this.getAllMatched(0, 10);
    this.getAllMisMatched(0, 10);
    this.getAllManual(0, 10);
    this.getAllReversals(0, 10);
    this.getAllCharges(0, 10);
    this.getAllFailed(0, 10);
    this.getAllSpillovers(0, 10);
    this.getAllPaidIns(0, 10);
    this.getAllDebit(0, 10);
    this.getAllFinCharges(0, 10);

    this.hideData = true;
    this.onNav = false;
  }


  getAllManual(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Manual")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('manual', data)
          this.manual.next(data);
        },
        error: (err) => {
          // console.log("error");
          this.loading = false;
        },
      });
  }

  getAllDebit(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Debit")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('debit', data)
          this.debit.next(data);
        },
        error: (err) => {
          // console.log("error");
          this.loading = false;
        },
      });
  }

  getAllReversals(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Reversal")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('reversal', data)
          this.reversal.next(data);
        },
        error: (err) => {
          // console.log("error");
          this.loading = false;
        },
      });
  }

  getAllCharges(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Charge")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('charges', data)
          this.charges.next(data);
        },
        error: (err) => {
          // console.log("error");
          this.loading = false;
        },
      });
  }

  getAllFailed(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    .set("status", "Failed")
    this.b2cImtService
      .getByStatus(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log('failed', data)
          this.failed.next(data);
        },
        error: (err) => {
          // console.log("error");
          this.loading = false;
        },
      });
  }

  getAllSpillovers(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    this.b2cImtService
      .getSpillovers(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log("spillovers", data);

          this.spillovers.next(data);
        },
        error: (err) => {
          console.log("error");
          this.loading = false;
        },
      });
  }


  getAllPaidIns(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    this.b2cImtService
      .getPaidIn(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log("paid ins", data);

          this.paidin.next(data);
        },
        error: (err) => {
          console.log("error");
          this.loading = false;
        },
      });
  }

  getAllFinCharges(page, size) {
    const params = new HttpParams()
    .set("page", page)
    .set("size", size)
    .set("date", this.dateString)
    this.b2cImtService
      .getFinCharges(params)
      .pipe(takeUntil(this.subject))
      .subscribe({
        next: (data) => {
          console.log("fin charges", data);

          this.finCharges.next(data);
        },
        error: (err) => {
          console.log("error");
          this.loading = false;
        },
      });
  }

  dateTransform() {
    this.dateString = this._datePipe.transform(
      this.dateForm.value.date,
      "yyyy-MM-dd")
  }





  updateAllTable(event: number) {
    this.getAllTrans(event[0], event[1]);
  }

  updateMatchedTable(event: number) {
    this.getAllMatched(event[0], event[1]);
  }

  updateMisMatchedTable(event: number) {
    this.getAllMisMatched(event[0], event[1]);
    this.getAllManual(event[0], event[1]);
    this.getSummary();
  }

  updateManualTable(event: number) {
    this.getAllManual(event[0], event[1]);
  }

  updateDebitTable(event: number) {
    this.getAllDebit(event[0], event[1]);
  }

  updateReversalsTable(event: number) {
    this.getAllReversals(event[0], event[1]);
  }
  updateChargesTable(event: number) {
    this.getAllCharges(event[0], event[1]);
  }

  updateFailedTable(event: number) {
    this.getAllFailed(event[0], event[1]);
  }

  updateSpilloverTable(event: number) {
    this.getAllSpillovers(event[0], event[1]);
  }

  updatePaidInTable(event: number) {
    this.getAllPaidIns(event[0], event[1]);
  }

  getTransactionAnalytics() {
    this.isDataFetched = false;
    const params = new HttpParams()
      .set("date", this.dateString)
    this.b2cImtService
      .getTransactionAnalytics(params)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          console.log('analytics response', res);

          if ((res.message == "Found")) {
            this.isDataFetched = true; 
            this.allRecords = parseInt(res.entity.all)
            this.debitRecords = parseInt(res.entity.debit);
            this.mismatchRecords = parseInt(res.entity.exception);
            this.matchedRecords = parseInt(res.entity.match);
            this.chargeRecords = parseInt(res.entity.charge);
            this.reversalRecords = parseInt(res.entity.reversal);
            this.failedRecords = parseInt(res.entity.failed);
            this.spillOverRecords = parseInt(res.entity.spillover);
          } else {
            this.matchedRecords = 0;
            this.mismatchRecords = 0;
            this.debitRecords = 0;
            this.allRecords = 0;
            this.chargeRecords= 0;
            this.reversalRecords = 0;
            this.failedRecords = 0;
            this.spillOverRecords = 0;
          }
        },
        (err) => {
          console.log("No data", err);
        }
      );
  }


  getWebTransactionAnalytics() {
    this.isDataFetched = false;
    const params = new HttpParams()
      .set("date", this.dateString)
    this.b2cImtService
      .getWebTransactionAnalytics(params)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          console.log('web analytics response', res);

          if ((res.message == "Found")) {
            this.paidInRecords =  parseInt(res.entity.paidIn);
          } else {
            this.paidInRecords = 0;
          }
        },
        (err) => {
          console.log("No web data", err);
        }
      );
  }


   getFinChargesCount() {
      this.isDataFetched = false;
      const params = new HttpParams()
        .set("date", this.dateString)
      this.b2cImtService
        .getFinChargesCount(params)
        .pipe(takeUntil(this.subject))
        .subscribe(
          (res) => {
            console.log('web analytics response', res);

            if ((res.message == "Found")) {
              this.finChargesRecords =  parseInt(res.entity.totalCharges);
            } else {
              this.finChargesRecords = 0;
            }
          },
          (err) => {
            console.log("No web data", err);
          }
        );
    }


  getSummary(){
    this.isDataFetched = false;
    const params = new HttpParams()
      .set("date", this.dateString)
    this.b2cImtService
      .getSummary(params)
      .pipe(takeUntil(this.subject))
      .subscribe(
        (res) => {
          console.log('summary responses ......', res)
          this.isDataFetched = true;
          this.finacleClosingBal = res[0].finacleClosingBal;
          this.finacleOpeningBal = res[0].finacleOpeningBal;
          this.webClosingBalance = res[0].webClosingBal;
          this.variance = res[0].variance;
          this.totalCharges = res[0].totalCharges;
          this.totalException = res[0].totalException;
          this.totalManual = res[0].totalManual;
          this.balancesReconDate = res[0].date;

            // this.openingBalance = res[0].openingBalance
          },
          (err) => {
            console.log("No data", err);
          }
      );
  }

  searchGen(target: BehaviorSubject<any>, page, size, value: string, status) {
    const params = new HttpParams()
      .set("page", 0)
      .set("size", size)
      .set("date", this.dateString)
      .set("status", status)
      .set("searchValue", value)
    this.b2cImtService
      .globalSearch(params)
      .subscribe({
        next: (data) => {
          this.loading = false;
          target.next(data)
          console.log("search", data);
        },
      });
  }
  updateSearch(target: BehaviorSubject<any>, event: any[], status) {
    this.searchGen(target, event[0], event[1], event[2], status)
  }
}
