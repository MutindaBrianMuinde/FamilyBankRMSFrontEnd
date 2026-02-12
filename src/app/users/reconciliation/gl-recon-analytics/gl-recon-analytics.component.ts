import { DatePipe } from '@angular/common';
import { NavigationExtras, Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { Component, computed, OnInit } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { BehaviorSubject, finalize, firstValueFrom, take, takeUntil } from 'rxjs';
import { ConfigshandlerService } from 'src/app/admin/configurations/glconfigs/services/configshandler.service';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatDialog } from '@angular/material/dialog';
import { ConfirmDialogComponent } from 'src/app/shared/components/confirm-dialog/confirm-dialog.component';
import { ServiceService } from '../../services/service.service';
import { ReconService } from 'src/app/admin/configurations/recon-status/recon.service';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { TransactionProfileComponent } from '../transaction-profile/transaction-profile.component';
interface Card {
  title: string;
  subTitle: string;
  count: number;
  icon: string;
  statusKey?: string;
}

export enum ReconType {
  MOBILE = 'Mobile',
  NOSTROS = 'Nostros',
  CARDS = 'Cards',
  IMTS = 'IMTS',
  ATM = 'ATM',
  CONTROLLED = 'Controlled'
}

interface ReconStatus {
  name: string;
  key: string;
}

interface DynamicCard extends Card {
  statusKey?: string;
}

@Component({
  selector: 'app-gl-recon-analytics',
  standalone: false,
  templateUrl: './gl-recon-analytics.component.html',
  styleUrl: './gl-recon-analytics.component.scss',
})
export class GlReconAnalyticsComponent extends BaseComponent implements OnInit {

    dateForm: FormGroup = new FormGroup({
      moduleTypeId: new FormControl("", Validators.required),
      reconDate: new FormControl("", Validators.required),
  
    });
  
    all: BehaviorSubject<any> = new BehaviorSubject([]);
    matched: BehaviorSubject<any> = new BehaviorSubject([]);
    mismatch: BehaviorSubject<any> = new BehaviorSubject([]);
    pending: BehaviorSubject<any> = new BehaviorSubject([]);
    manual: BehaviorSubject<any> = new BehaviorSubject([]);
    debit: BehaviorSubject<any> = new BehaviorSubject([]);
    charges: BehaviorSubject<any> = new BehaviorSubject([]);
    reversal: BehaviorSubject<any> = new BehaviorSubject([]);
    spillovers: BehaviorSubject<any> = new BehaviorSubject([]);
    paidin: BehaviorSubject<any> = new BehaviorSubject([]);
  
    isDataFetched: boolean = false;
    isLoading: boolean = false;
    dateString: string;
  
    statuses: ReconStatus[] = [];
    dynamicStatusCards: DynamicCard[] = [];
    latestStatusBreakdown: any = {};
  
    allRecords = 0;
    matchedRecords = 0;
    mismatchRecords = 0;
    pendingRecords: number = 0;
    manualRecords: number = 0;
    spillOverRecords: number = 0;
    paidInRecords: number = 0;
    debitRecords: number = 0;
    reversalRecords: number = 0;
    chargeRecords: number = 0;
    finChargesRecords: number = 0;
  
    tabTotals: Record<string, number> = {
      'All Records': 0,
      'Matches': 0,
      'Exceptions': 0,
      'Pending': 0,
      'Manual': 0,
      'Auto Reversal': 0,
      'Charges': 0,
      'Spillovers': 0
    };
  
    selectedProcessingDate!: string;
    selectedModuleTypeId!: number;
  
    reconTypes: ReconType[] = Object.values(ReconType);
    ReconType = ReconType;
  
    actions = [
      {
        label: "View",
        icon: "visibility",
        onClick: (row: any) => this.viewRecords(row),
      },
    ];
  
    page = 0;
    size = 10;
    sortBy = "id";
    direction = "asc";
    searchTerm: string = ''
    selectedReconType: string = 'Mobile';
    filteredModuleTypes: string[] = [];
    moduleTypes: { id: number; name: string }[] = [];
    selectedModuleId!: number;
    selectedDate: string = '';
    selectedModuleType = '';
    currentSelectedDate!: string;
    selectedStatus: string;
    parentContainers: DynamicCard[][] = [[], [], []];
  
    activeTab: string = 'All Records';
    tabs: string[] = [];
    tableData: any[] = [];
  
    displayedColumns: { label: string; field: string; type?: string }[] = [];
    maxDate = new Date().toISOString().split("T")[0];
  
    //Single-GL Module Settings
    defaultColumns: string[] = ['select', 'rrn', 'tranAmount', 'reconDate', 'tranParticular', 'status', 'tranId'];
    defaultTabs: string[] = ['All Records', 'Matches', 'Pending', 'Manual'];
    allStatusTabs: string[] = [...this.defaultTabs]
  
    //Multiple-GL Module Settings
    multiGLModuleTabs: string[] = ['Variance', 'Reconciliation']
    varianceTabColumns: string[] = ['glName', 'glNumber', 'moduleTypeName', 'currencyName', 'variance', 'status'];
    reconTabColumns: string[] = ['glName', 'glNumber', 'moduleTypeName']; //From this list, append reconstatuses + Actions
  
    defaultTabsStatus(defaultTabName: string): string {
      switch (defaultTabName) {
        case 'All Records': return '*';
        case 'Matches': return 'Match';
        case 'Pending': return 'Pending';
        case 'Manual': return 'Manual';
        default: return defaultTabName;
      }
    }
  
    cardList: Card[] = [];
  
    columnLabelMap: { [key: string]: string } = {
      rrn: 'RRN',
      tranAmount: 'Amount',
      details: 'Details',
      receiptNo: 'Receipt No',
      status: 'Status',
      action: 'Action',
      select: 'Select',
      tranId: 'Tran ID',
      reconDate: 'Recon Date',
      tranParticular: 'Transaction Particular',
      exceptionReason: 'Exception Reason',
      ageInDays: 'Aging',
      initiationTime: 'Initiation Time',
      completionTime: 'Completion Time',
    };
  
    columnTypes: { [key: string]: string } = {
      reconDate: 'date',
      tranAmount: 'amount',
      status: 'badge',
      select: 'checkbox'
    };
  
    private readonly moduleCards: Record<string, () => Card[]> = {
      default: () => [
        { title: 'Total Transactions', subTitle: 'Generate All Transactions Records Excel', count: this.allRecords, icon: 'accounts_icon.svg' },
        { title: 'Matched', subTitle: 'Generate Match Transactions Records Excel', count: this.matchedRecords, icon: 'accounts_icon.svg' },
        { title: 'Exceptions', subTitle: 'Generate Exception Transaction Records Excel', count: this.mismatchRecords, icon: 'accounts_icon.svg' },
        { title: 'Manual Matches', subTitle: 'Generate Manual Match Transactions Records Excel', count: this.manualRecords, icon: 'accounts_icon.svg' }
      ],
    };
  
    currentPage = 0;
    pageSize = 10;
    totalElements = 0;
    currentTabData: any[] = [];
    columnPreferences: any[] = []
    moduleStatuses: any[] = []
    columnReference: Record<string, string[]> = {};
  
    checkedExists: boolean = false;
    checkExistsDate: string;
  
  
  
    // Define variables to hold data
    reconType: string | undefined;
    moduleName: string | undefined;
    reconDate: string | undefined;
  
    constructor(
      private configService: ConfigshandlerService,
      private router: Router,
      private snackbar: SnackbarService,
      private dialog: MatDialog,
      private reconService: ServiceService,
      private reconciliationService: ReconService,
      private tokenStorageService: TokenStorageService,
      private _datePipe: DatePipe,
    ) {
      super();
    }
  
    ngOnInit(): void {
      this.getModules();
      this.setDefaultCards();
      // this.distributeCards();
      this.setTabs('default');
      this.updateColumns();
  
      const navigation = this.router.getCurrentNavigation();
      const state = navigation?.extras?.state || window.history.state;
  
      if (state?.reconDate && state?.moduleName && state?.navigationId) {
        console.log('Received navigation state:', state);
  
        this.selectedProcessingDate = state.reconDate;
        this.currentSelectedDate = state.reconDate;
  
  
        setTimeout(() => {
          const matchingModule = this.moduleTypes.find(
            m => m.name === state.moduleName
          );
  
          if (matchingModule) {
            this.selectedModuleTypeId = matchingModule.id;
  
            this.dateForm.patchValue({
              reconDate: state.reconDate,
              moduleTypeId: matchingModule.id,
            }, { emitEvent: false });
  
            this.runPostReconLoad();
          }
        }, 500);
      }
    }
  
  
    private distributeCards(): void {
      // Reset
      this.parentContainers = [[], [], []];
  
      this.cardList.forEach((card, index) => {
        const columnIndex = index % 3; // round-robin
        this.parentContainers[columnIndex].push(card);
      });
    }
  
    private normalizeStatus(status: string): string {
      return status
        .replace(/S$/, '')
        .toLowerCase()
        .replace(/\b\w/g, c => c.toUpperCase());
    }
    columnPreferenceData: any;
  
    async onTabChange(tab: string) {
      console.log("Changing Tab")
      this.activeTab = tab;
      this.currentPage = 0;
      this.updateColumns();
      await this.getTransactionsByStatus(this.activeTab);
      this.buildColumnPreferenceData();
      console.log("columnPreferenceData", this.columnPreferenceData)
    }
  
    buildColumnPreferenceData(): any {
      console.log("ColumnReference", this.columnReference)
      console.log("Active Tab", this.activeTab)
      this.columnPreferenceData = {
        id: this.getCreatedStatusClassificationId(this.activeTab),
        email: this.tokenStorageService.getUser().email,
        moduleTypeId: this.selectedModuleTypeId,
        statusClassificationName: this.activeTab,
        allColumns: Object.keys(this.tableData[0]),  //From tableData[0], extract the keys into an array... A list of all columns
        columnPreference: this.columnReference[this.activeTab]  // A list of configured columns... mark this ones as checked
      }
    }
  
    public runPostReconLoad(): void {
      if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
        return;
      }
      this.getCheckedExists();
      this.getTransactionAnalytics();
      this.getTransactionsByStatus('All Records');
    }
  
    selectedModuleFields: string[] = [];
    updateColumns() {
      this.selectedModuleFields = this.columnReference[this.activeTab] || [];
  
      if (this.selectedModuleFields.length === 0) { this.selectedModuleFields = this.defaultColumns }
  
      console.log('Fields:', this.selectedModuleFields);
      this.displayedColumns = this.selectedModuleFields.map(field => ({
        field,
        label: this.columnLabelMap[field] || this.toTitleCase(field),
        type: this.columnTypes[field] || 'text'
      }));
  
      console.log('Displayed columns:', this.displayedColumns);
    }
  
    toTitleCase(value: string): string {
      return value
        .replace(/([A-Z])/g, ' $1')      // split camelCase
        .replace(/^./, str => str.toUpperCase()) // capitalize first letter
        .trim();
    }
  
    onReconTypeChange(value: string): void {
      this.selectedReconType = value;
    }
  
    initReconDate(): void {
      this.isLoading = true;
  
      const rawDate = this.dateForm.get('reconDate')?.value;
      const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;
  
      console.log('Initiating recon for date:', rawDate, 'and moduleTypeId:', moduleTypeId);
  
      if (!rawDate || !moduleTypeId) {
        this.isLoading = false;
        this.snackbar.alertError('Please select module type and processing date');
        return;
      }
  
      this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd');
      this.currentSelectedDate = this.selectedProcessingDate;
      this.selectedModuleTypeId = Number(moduleTypeId);
  
      const body = {
        moduleTypeId: this.selectedModuleTypeId,
        reconDate: this.selectedProcessingDate
      };
  
      console.log('Reconciliation initiation body:', body);
  
      this.reconService.initReconDate(body).subscribe({
        next: (response) => {
          this.isLoading = false;
  
          console.log('Recon initiation response:', response);
          this.snackbar.showNotification(response?.message || 'Reconciliation initiated successfully', 'snackbar-success');
          this.runPostReconLoad();
        },
  
        error: (err) => {
          this.isLoading = false;
  
          console.error('Recon initiation error:', err);
          const message = err?.error?.message || err?.message;
          this.snackbar.alertError(message || 'Failed to initiate reconciliation');
        }
      });
    }
  
    getCheckedExists() {
      this.checkedExists = false;
  
      const params = new HttpParams()
        .set('reconDate', this.selectedProcessingDate)
        .set('moduleTypeId', this.selectedModuleTypeId);
      console.log('params', params)
      this.reconService.checkExists(params)
        .pipe(takeUntil(this.subject))
        .subscribe({
          next: (res) => {
            console.log('checkExists response:', res);
  
            if (res && res.message && res.message.toLowerCase().includes("true")) {
              this.checkedExists = true;
            } else {
              this.checkedExists = false;
            }
          },
          error: (err) => {
            console.log("No data", err);
            this.checkedExists = false;
          }
        });
    }
    
     viewRecords(row: any) {
        // const columns = this.displayedColumns
        //   .map(col => col.field)
        //   .filter(field => field !== 'action' && field !== 'select');
    
        // const dialogRef = this.dialog.open(B2cImtViewRecordsComponent, {
        //   width: '60%',
        //   autoFocus: false,
        //   disableClose: false,
        //   data: {
        //     rowData: row,
        //     columns: columns
        //   }
        // });
    
        const dialogRef = this.dialog.open(TransactionProfileComponent, {
          width: '30%',
          height: '100vh',
          position: {
            top: '0',
            right: '0',
          },
          panelClass: 'right-side-dialog',
          data: {
            ...row
          }
        })
      }

    getTransactionAnalytics() {
      if (!this.selectedProcessingDate || !this.selectedModuleTypeId) return;
  
      const params = new HttpParams()
        .set('date', this.selectedProcessingDate)
        .set('moduleId', this.selectedModuleTypeId);
  
      this.reconService.getTransactionAnalytics(params)
        .pipe(takeUntil(this.subject))
        .subscribe({
          next: (res) => {
            const analytics = res?.entity?.[0];
            if (!analytics) {
              this.resetAnalytics();
              return;
            }
  
            this.allRecords = analytics.totalCount ?? 0;
            this.latestStatusBreakdown = analytics.statusBreakdown ?? {};
  
            const distinctStatuses = analytics.distinctStatuses || [];
  
            this.statuses = distinctStatuses.map((status: string) => {
              const normalized = this.normalizeStatus(status);
              return {
                name: normalized,
                key: normalized
              };
            });
  
            this.matchedRecords = analytics.statusBreakdown?.Match?.count || 0;
            this.manualRecords = analytics.statusBreakdown?.Manual?.count || 0;
  
            this.buildCards();
          },
          error: () => this.resetAnalytics()
        });
    }
  
    public resetAnalytics() {
      this.latestStatusBreakdown = {};
      this.statuses = [];
      // this.cardList = [];
    }
  
    async getTablePreferences() {
      //Synchronous work
      this.allStatusTabs = [
        ...this.defaultTabs,
        ...this.moduleStatuses.map((status: any) => status.statusName)
      ]
      console.log("allStatusTabs", this.allStatusTabs)
      try {
        //Do HTTP Request and await response
        const response = await firstValueFrom(
          this.reconciliationService
            .searchTablePreference({ email: this.tokenStorageService.getUser().email, moduleId: this.selectedModuleTypeId })
            .pipe(takeUntil(this.subject))
        )
  
        //Run on Success
        this.columnPreferences = response?.result?.content || [];
        this.columnReference = this.allStatusTabs.reduce(
          (acc: Record<string, string[]>, statusName: string) => {
            const pref = this.columnPreferences.find(
              (p: any) => p.statusClassificationName === statusName
            );
            acc[statusName] = pref?.columnPreference ?? this.defaultColumns;
            return acc;
          }, {});
        console.log(" builded  columnReference", this.columnReference)
      } catch (error) {
        //Catch Error
        console.error('Error fetching table preferences details', error);
        // fallback to defaults
        this.columnReference = this.allStatusTabs.reduce(
          (acc: Record<string, string[]>, statusName: string) => {
            acc[statusName] = this.defaultColumns;
            return acc;
          },
          {}
        );
  
        //Run regardless of HTTP success /error
      } finally {
        // this.activeTab = this.allStatusTabs[0]
        // this.updateColumns();
      }
    }
  
    onColumnsChanged(event: any) {
      const oldColumnRef = { ...this.columnReference }
      this.columnReference = { ...this.columnReference, [this.activeTab]: [...event] }
      this.updateColumns()
      this.buildColumnPreferenceData()
    }
  
    async getStatus(page: number, size: number) {
      if (!this.selectedModuleTypeId) return;
  
      const params = new HttpParams()
        .set('page', page.toString())
        .set('size', size.toString())
        .set('moduleTypeId', this.selectedModuleTypeId);
  
      try {
        const response = await firstValueFrom(
          this.reconService.fetchStatus(params)
            .pipe()
        )
  
        this.moduleStatuses = response?.entity?.data || [];
        this.statuses = response?.entity?.data.map((item: any) => {
          const normalized = this.normalizeStatus(item.statusName);
          return {
            name: normalized,
            key: normalized
          };
        });
        console.log("mmm:", this.moduleStatuses);
        console.log("Fetched statuses:", this.statuses);
      } catch (error) {
        this.statuses = [];
      }
    }
    //Fetch Transaction for selected status
    async getTransactionsByStatus(status: string) {
      if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
        return;
      }
  
      const params = new HttpParams()
        .set('date', this.selectedProcessingDate)
        .set('moduleId', this.selectedModuleTypeId)
        .set('status', this.defaultTabsStatus(status))
        .set('page', this.currentPage.toString())
        .set('size', this.pageSize.toString());
  
      try {
        const response = await firstValueFrom(
          this.reconService.getByStatus(params)
            .pipe(takeUntil(this.subject))
        )
  
        const rows = response?.entity?.content ?? [];
        this.tableData = rows;
        this.totalElements = response?.entity?.totalElements ?? 0;
  
      } catch (error) {
        console.error("Error", error);
        this.isLoading = false;
      } finally {
  
      }
  
    }
  
    private buildCards(): void {
      if (this.latestStatusBreakdown && Object.keys(this.latestStatusBreakdown).length > 0) {
        this.buildCardsFromAnalytics();
      } else {
        this.buildCardsFromStatuses();
      }
      this.distributeCards();
    }
  
    private buildCardsFromAnalytics(): void {
      const breakdown = this.latestStatusBreakdown || {};
  
      const totalCard = {
        title: 'Total Transactions',
        subTitle: 'Generate All Transactions Records Excel',
        count: this.allRecords,
        icon: 'accounts_icon.svg',
        statusKey: 'All'
      };
  
      const matchCard = {
        title: 'Matched',
        subTitle: 'Generate Match Transactions Records Excel',
        count: this.matchedRecords,
        icon: 'accounts_icon.svg',
        statusKey: 'Match'
      };
  
      const manualCard = {
        title: 'Manual',
        subTitle: 'Generate Manual Transactions Records Excel',
        count: this.manualRecords,
        icon: 'accounts_icon.svg',
        statusKey: 'Manual'
      };
  
      const statusCards = Object.keys(breakdown)
        .filter(status => status !== 'Match' && status !== 'Manual')
        .map(statusKey => {
          const normalizedName = this.normalizeStatus(statusKey);
  
          return {
            title: normalizedName,
            subTitle: `Generate ${normalizedName} Transactions Records Excel`,
            count: breakdown[statusKey]?.count ?? 0,
            icon: 'accounts_icon.svg',
            statusKey
          };
        });
  
      this.cardList = [totalCard, matchCard, ...statusCards, manualCard];
    }
  
    private buildCardsFromStatuses(): void {
      const breakdown = this.latestStatusBreakdown || {};
  
      const totalCard = {
        title: 'Total Transactions',
        subTitle: 'Generate All Transactions Records Excel',
        count: this.allRecords,
        icon: 'accounts_icon.svg',
        statusKey: 'All'
      };
  
      const matchCard = {
        title: 'Matched',
        subTitle: 'Generate Match Transactions Records Excel',
        count: this.matchedRecords,
        icon: 'accounts_icon.svg',
        statusKey: 'Match'
      };
  
      const manualCard = {
        title: 'Manual',
        subTitle: 'Generate Manual Transactions Records Excel',
        count: this.manualRecords,
        icon: 'accounts_icon.svg',
        statusKey: 'Manual'
      };
  
      const statusCards = this.statuses
        .filter(status => status.name !== 'Matched' && status.name !== 'Manual')
        .map(status => ({
          title: status.name,
          subTitle: `Generate ${status.name} Transactions Records Excel`,
          count: breakdown[status.key]?.count ?? 0,
          icon: 'accounts_icon.svg',
          statusKey: status.key
        }));
  
      this.cardList = [totalCard, matchCard, ...statusCards, manualCard];
    }
  
    onPageChange(event: { pageIndex: number, pageSize: number }): void {
      console.log('Page changed:', event);
      this.currentPage = event.pageIndex;
      this.pageSize = event.pageSize;
      this.getTransactionsByStatus(this.activeTab);
    }

  handleCardClick(card: Card): void {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) {
      this.snackbar.alertError('Please select Module and Date first');
      return;
    }
    
    if (card.statusKey) {
      this.generateExcelReport(card);
    } else {
      this.generateSummaryExcelReport(card);
    }
  }

  generateExcelReport(card: Card): void {
      const status = card.statusKey;
      console.log("Selected status for verification:", status);
      console.log("Selected date for verification:", this.selectedProcessingDate);
  
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: '600px',
        data: {
          title: `Generate ${status} Transaction Records Excel`,
          message: `Are you sure you want to generate excel report?`,
          confirmText: 'Generate',
          cancelText: 'Cancel',
        }
      });
      
      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          const params = new HttpParams()
            .set("date", this.selectedProcessingDate)  
            .set("moduleId", this.selectedModuleTypeId)
            .set("status", status)
          console.log("Parameters for Excel report generation:", params);
          this.reconService.generateExcelReport(params).subscribe({
            next: (res) => {
              const a = document.createElement("a");
              document.body.appendChild(a);
              const blob: any = new Blob([res.data], {
                type: "octet/stream",
              });
              const url = window.URL.createObjectURL(blob);
              a.href = url;
              a.download = `${this.getSelectedModuleName()}_${status}_Report_${this.selectedProcessingDate}.xlsx`;
              a.click();
              window.URL.revokeObjectURL(url);
              this.snackbar.showNotification(
                "Report generated successfully",
                "snackbar-success"
              );
            },
            error: (err) => {
              console.error('Delete failed:', err);
              this.snackbar.showNotification(
                "Excel File could not be generated",
                "snackbar-danger"
              );
            }
          });
        }
      });
    }
  
    generateSummaryExcelReport(card: Card): void {
      console.log("Selected date for verification:", this.selectedProcessingDate);
  
      const dialogRef = this.dialog.open(ConfirmDialogComponent, {
        width: '600px',
        data: {
          title: `Generate Summary Transaction Records Excel`,
          message: `Are you sure you want to generate summary report?`,
          confirmText: 'Generate',
          cancelText: 'Cancel',
        }
      });
      
      dialogRef.afterClosed().subscribe(result => {
        if (result) {
          const params = new HttpParams()
            .set("reconDate", this.selectedProcessingDate)  
            .set("moduleTypeId", this.selectedModuleTypeId)
          console.log("Parameters for Excel report generation:", params);
          this.reconService.generateSummaryExcelReport(params).subscribe({
            next: (res) => {
              const a = document.createElement("a");
              document.body.appendChild(a);
              const blob: any = new Blob([res.data], {
                type: "octet/stream",
              });
              const url = window.URL.createObjectURL(blob);
              a.href = url;
              a.download = `${this.getSelectedModuleName()}_Summary_Report_${this.selectedProcessingDate}.xlsx`;
              a.click();
              window.URL.revokeObjectURL(url);
              this.snackbar.showNotification(
                "Report generated successfully",
                "snackbar-success"
              );
            },
            error: (err) => {
              console.error('Delete failed:', err);
              this.snackbar.showNotification(
                "Excel File could not be generated",
                "snackbar-danger"
              );
            }
          });
        }
      });
    }

  
  
    setDefaultCards(): void {
      this.cardList = this.moduleCards['default']();
      this.distributeCards();
    }
  
    setTabs(moduleType: string): void {
      this.activeTab = this.allStatusTabs[0];
      this.updateColumns();
    }
  
    public resetUIForNewSelection(): void {
      this.tableData = [];
      this.totalElements = 0;
      this.resetAnalytics()
    }
  
    onDateChange(event: any): void {
      const rawDate = event.target?.value || event.value;
      if (!rawDate) return;
  
      this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
      this.resetUIForNewSelection();
      this.runPostReconLoad();
      // this.getStatus(0, this.pageSize);
    }
    selectedModule: any;
    moduleMode: string = 'single-gl'
    async onModuleTypeChange(moduleTypeId: number) {
      console.log("Selected Module Type ID:", moduleTypeId);
      this.selectedModuleTypeId = +moduleTypeId;
      this.dateForm.get('moduleTypeId')?.setValue(this.selectedModuleTypeId);
  
      //Regardless of Number of GLs in Module, check if Recon exists & Fetch Analytics
      this.resetUIForNewSelection();
      this.runPostReconLoad();
  
      // Determine number of GLs in selected module
      this.selectedModule = this.moduleTypes.find(
        (module: any) => module.id === this.selectedModuleTypeId
      );
  
      if (this.selectedModule && Array.isArray(this.selectedModule?.gls) && this.selectedModule?.gls?.length > 1) {
        // Show Multi GL Tabs
        this.moduleMode = 'multi-gl';
        // Select the First Tab
        // Parse details to the Table ie 
        // do your GL logic here
      } else {
        await this.getStatus(0, this.pageSize);
        this.buildCards();
        await this.getTablePreferences();
        this.onTabChange(this.allStatusTabs[0]);
      }
  
  
    }
  
    getCreatedStatusClassificationId(statusName: string): number | null {
      const status = this.columnPreferences.find((status: any) => status.statusClassificationName === statusName)
      return status?.id ?? null
    }
  
    getSelectedModuleName(): string {
      const selectedId = this.dateForm.get('moduleTypeId')?.value;
      const module = this.moduleTypes.find(m => m.id === selectedId);
  
      if (!module) return '';
  
      return module.name.replace(/\s+/g, '_').toUpperCase();
    }
  
    getPageTitle(): string {
      const moduleName = this.getSelectedModuleName();
      return moduleName ? `${moduleName} Reconciliation` : 'Reconciliation Dashboard';
    }
  
    getTableSubtitle(): string {
      return `${this.activeTab} (${this.tabTotals[this.activeTab] || 0})`;
    }
  
    getTabIcon(tab: string): string {
      const iconMap: { [key: string]: string } = {
        'All Records': 'records.svg',
        'Exceptions': 'exceptions.svg',
        'Matches': 'matched.svg',
        'Auto Reversal': 'reversals.svg',
        'Pending': 'transaction.svg',
      };
      return iconMap[tab] || 'records.svg';
    }
  
    getModules(): void {
      this.isLoading = true;
  
      this.configService
        .getAllModuleTypes(this.page, this.size, this.sortBy, this.direction)
        .subscribe({
          next: (res: any) => {
            this.moduleTypes = (res.result?.data || []).map((item: any) => ({
              id: item.id,
              name: item.moduleName,
              gls: item.gls,
              currency: item.currency,
              variance: item.variance
            })) as any[]
  
            console.log('Fetched module types:', this.moduleTypes);
            this.isLoading = false;
          },
          error: (err) => {
            console.log("error loading auto reversal", err);
            this.isLoading = false;
          }
        });
    }
    selectGL(gl: any) {}
    filterGLs(searchTerm: string): string[]{
      return ['Onese', 'Gachogu','Irungu']
    }
}

