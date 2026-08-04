import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { HttpParams } from '@angular/common/http';
import { ChangeDetectorRef, Component, OnInit, ViewChild } from '@angular/core';
import { FormGroup, FormControl, Validators } from '@angular/forms';
import { finalize, firstValueFrom, Subject, takeUntil } from 'rxjs';
import { BaseComponent } from 'src/app/shared/components/base/base.component';
import { SnackbarService } from 'src/app/shared/services/snackbar.service';
import { MatDialog } from '@angular/material/dialog';
import { TokenStorageService } from 'src/app/core/service/token-storage.service';
import { PermissionsReference } from 'src/app/data/types/permissions-reference';
import { ServiceService, SourceCategory } from 'src/app/users/services/service.service';
import { SettlementsDashboardTableComponent } from '../settlements-dashboard-table/settlements-dashboard-table.component';
import { SettlementService } from '../../services/settlement-service';
import { TransactionProfileComponent } from 'src/app/users/reconciliation/transaction-profile/transaction-profile.component';
import { SettlementProfileComponent } from '../settlement-profile/settlement-profile.component';
import { ReconType } from 'src/app/users/reconciliation/reconciliation-dashboard/reconciliation-dashboard.component';

interface Session {
  id: number;
  sessionName: string;
  sessionOrder?: number;
}

interface ModuleType {
  id: number;
  name: string;
  currency: string;
  glMaintenances: any[];
  varianceCheck: boolean;
  hasSessions: boolean;
  sessions: Session[];
}
export enum KraType {
  INCOME = 'INCOME',
  CUSTOMS = 'CUSTOMS'
}

@Component({
  selector: 'app-settlement-dashboard',
  standalone: false,
  templateUrl: './settlement-dashboard.component.html',
  styleUrl: './settlement-dashboard.component.scss'
})
export class SettlementDashboardComponent extends BaseComponent implements OnInit {
  protected readonly PermissionsReference = PermissionsReference;
  protected readonly ReconType = ReconType;
  dateForm: FormGroup = new FormGroup({
    reconType: new FormControl(''),
    moduleTypeId: new FormControl('', Validators.required),
    reconDate: new FormControl('', Validators.required),
    sessionId: new FormControl(''),
    startDate: new FormControl(''),
  });

  isLoading: boolean = false;
  loadingModules = false;
  isDownloading: boolean = false;
  isDownloadingReport: boolean = false;
  isDownloadingParticipantFile: boolean = false;
  isViewOnlyMode: boolean = false;
  useDateRange = false;

  // Preview state
  isPreviewing: boolean = false;
  previewParticipants: any[] = [];
  filteredParticipant: any | null = null;
  selectedPicCode: string = '';
  hasPreviewedForSession: boolean = false;

  participantPage: number = 0;
  participantPageSize: number = 10;

  // Table
  tableData: any = null;
  displayedColumns: { label: string; field: string; type?: string }[] = [];

  actions = [
    {
      label: 'View',
      icon: 'visibility',
      onClick: (row: any) => this.viewRecord(row),
    },
  ];

  // Pagination
  currentPage = 0;
  pageSize = 10;

  // Module
  moduleTypes: ModuleType[] = [];
  sessions: Session[] = [];
  selectedModuleType: ModuleType | null = null;
  selectedModuleTypeId!: number;
  selectedProcessingDate!: string;
  selectedSessionId!: number;
  isSettlementDisabled: boolean = false;
selectedKraType: string | null = null;
  sourceOptions = Object.values(SourceCategory).map((value, index) => ({
    id: index,
    name: value
  }));

  maxDate = new Date().toISOString().split('T')[0];

  readonly defaultColumns: string[] = [
    'settlementDate',
    'referenceNumber',
    'settlementAmount',
    'partTranType',
    'transParticular'
  ];

  readonly columnLabelMap: { [key: string]: string } = {
    transactionType: 'Transaction Type',
    glAccount: 'GL Account',
    cardNumber: 'Card Number',
    settlementDate: 'Settlement Date',
    referenceNumber: 'Reference Number',
    settlementAmount: 'Amount',
    subsidiary: 'Subsidiary',
    partTranType: 'Tran Type',
    transParticular: 'Transaction Particular',
  };

  readonly columnTypes: { [key: string]: string } = {
    settlementDate: 'date',
    settlementAmount: 'amount',
  };
readonly kraTypes = Object.values(KraType);
  private destroy$ = new Subject<void>();

  @ViewChild('settlementTable') settlementTable!: SettlementsDashboardTableComponent;

  constructor(
    private router: Router,
    private snackbar: SnackbarService,
    private dialog: MatDialog,
    private reconService: ServiceService,
    private settlementService: SettlementService,
    private tokenStorageService: TokenStorageService,
    private _datePipe: DatePipe,
    private changeDetector: ChangeDetectorRef
  ) {
    super();
  }

  ngOnInit(): void {

    // Register sessionId validator toggling ONCE
    this.dateForm.get('moduleTypeId')?.valueChanges
      .pipe(takeUntil(this.subject))
      .subscribe((moduleId) => {
        const selectedModule = this.moduleTypes.find(m => m.id === moduleId);
        this.selectedModuleType = selectedModule || null;
        this.updateSessionValidator(selectedModule);
      });
    this.buildColumns();
    this.getModules();
  }

  private normalizeNameForBackend(name: string): string {
    const cleaned = name.replace(/[\s_]/g, '').toUpperCase();
    if (cleaned === 'MONEYGRAM') return 'MONEYGRAM';
    if (cleaned === 'WESTERNUNION') return 'WESTERNUNION';
    return name;
  }

  isActivityReportModule(name?: string | null): boolean {
    if (!name) return false;
    const cleaned = name.replace(/[\s_]/g, '').toUpperCase();
    return cleaned === 'MONEYGRAM' || cleaned === 'WESTERNUNION';
  }

  // Session Validator Helper
  private updateSessionValidator(module?: ModuleType): void {
    const sessionCtrl = this.dateForm.get('sessionId');
    if (module?.hasSessions) {
      sessionCtrl?.setValidators([Validators.required]);
    } else {
      sessionCtrl?.clearValidators();
      sessionCtrl?.setValue(null, { emitEvent: false });
    }
    sessionCtrl?.updateValueAndValidity({ emitEvent: false });
  }

  // ─── Navigation State (view-only mode from settlement management) ───────────
  private checkNavigationState(): void {
    const navigation = this.router.getCurrentNavigation();
    const state = navigation?.extras?.state || window.history.state;

    if (state?.reconDate && state?.moduleName && state?.navigationId) {
      this.isViewOnlyMode = true;
      this.selectedProcessingDate = state.reconDate;

      const matchingModule = this.moduleTypes.find(m => m.name === state.moduleName);
      if (!matchingModule) return;

      this.selectedModuleType = matchingModule;
      this.selectedModuleTypeId = matchingModule.id;
      this.selectedSessionId = state.sessionId ?? matchingModule.sessions[0]?.id ?? 0;

      this.sessions = matchingModule.hasSessions
        ? matchingModule.sessions.map(s => ({ id: s.id, sessionName: s.sessionName }))
        : [];

      // Patch without emitting so valueChanges subscriber does NOT fire
      this.dateForm.patchValue({
        reconDate: state.reconDate,
        moduleTypeId: matchingModule.id,
        sessionId: this.selectedSessionId || null
      }, { emitEvent: false });

      this.dateForm.disable();

      // Only now trigger a single data load
      this.runPostReconLoad();
    }
  }

  reconTypes: ReconType[] = Object.values(ReconType);
  onReconTypeChange(event: string) {
    this.useDateRange = false;
    //Reset Displayed Modules, Selected Modules and Sessions
    this.moduleTypes = [];
    this.selectedModuleTypeId = 0;
    this.selectedModuleType = null;
    this.dateForm.get('moduleTypeId')?.setValue(null, { emitEvent: false });
    this.dateForm.get('sessionId')?.setValue(null, { emitEvent: false });
    this.dateForm.get('reconDate')?.setValue(null, { emitEvent: false });
    this.sessions = []
    this.selectedSessionId = null;
    this.resetTable();
    this.resetPreview();
    //Filter Modules by Selected Recon Type
    this.getModules();
  }

  private getReconTypeEnumKey(value: string): string | null {
    //return the key corresponding the parsed value
    return Object.keys(ReconType).find(key => ReconType[key as keyof typeof ReconType] === value) || null;
  }

  // ─── Module Loading ──────────────────────────────────────────────────────────
  getModules(): void {
    this.loadingModules = true;

    let params = new HttpParams()
      .set('page', 0)
      .set('size', 1000)
      .set('sortBy', 'moduleName')
      .set('direction', 'asc');

    if (this.dateForm.get('reconType')?.value) {
      console.log("dateForm.reconType", this.dateForm.get("reconType")?.value)
      params = params.set('reconType', this.getReconTypeEnumKey(this.dateForm.get('reconType')?.value));
    }
    console.log("Params", params)

    this.reconService.fetchModules(params, true).pipe(finalize(() => {
      this.loadingModules = false;
    }),
      takeUntil(this.destroy$)).subscribe({
        next: (res: any) => {
          this.moduleTypes = (res.result?.data || [])
            .filter((m: any) => {
              //If UTILITIES, return all modules regardless of processType -> (KRA Dependendent)
              if (this.dateForm.get('reconType')?.value === ReconType.UTILITIES) {
                return true;
              }
              //Else filter for modules where processType is SETTLEMENT
              else {
                return m.status === true && m.processType === 'SETTLEMENT'
              }
            })
            .map((item: any) => ({
              id: item.id,
              name: item.moduleName,
              currency: item.currency,
              glMaintenances: item.glMaintenances,
              varianceCheck: item.varianceCheck,
              hasSessions: !!item.hasSessions,
              sessions: item.sessions?.map((s: any) => ({
                id: s.id,
                sessionName: s.sessionName,
                sessionOrder: s.sessionOrder
              })) || []
            }));

          this.isLoading = false;


          this.checkNavigationState();
        },
        error: (err) => {
          console.error('Error loading modules', err);
          this.isLoading = false;
        }
      });
  }

  checkModulesOnClick() {
    if (this.moduleTypes.length === 0 && !this.loadingModules) {
      this.snackbar.alertError('No modules found');
    }
  }

  // ─── Form Change Handlers ────────────────────────────────────────────────────
  onModuleTypeChange(moduleTypeId: number): void {
    this.selectedModuleTypeId = moduleTypeId;
    const selectedModule = this.moduleTypes.find(m => m.id === moduleTypeId) || null;
    this.selectedModuleType = selectedModule;

    this.selectedSessionId = 0;
    this.sessions = selectedModule?.hasSessions ? selectedModule.sessions : [];

    if (selectedModule?.hasSessions && this.sessions.length) {
      const firstSessionId = this.sessions[0].id;
      this.dateForm.get('sessionId')?.setValue(firstSessionId, { emitEvent: false });
      this.dateForm.get('sessionId')?.setValidators([Validators.required]);
      this.selectedSessionId = firstSessionId;
    } else {
      this.dateForm.get('sessionId')?.setValue(null, { emitEvent: false });
      this.dateForm.get('sessionId')?.clearValidators();
      this.selectedSessionId = 0;
    }
    this.dateForm.get('sessionId')?.updateValueAndValidity({ emitEvent: false });

    // Sync date from form so runPostReconLoad has the correct state
    const rawDate = this.dateForm.get('reconDate')?.value;
    if (rawDate) {
      this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    }

    this.resetTable();
    this.resetPreview();
    this.runPostReconLoad();
  }

  onSessionChange(sessionId: number): void {
    if (!this.selectedModuleType?.hasSessions) return;
    this.selectedSessionId = sessionId;
    this.resetTable();
    this.resetPreview();
    this.runPostReconLoad();
  }

onDateChange(event: any): void {
    const rawDate = event.target?.value || event.value;
    if (!rawDate) return;
    this.selectedProcessingDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    this.resetTable();
    this.resetPreview();
    this.runPostReconLoad();
  }

  onStartDateChange(event: any): void {
    const rawDate = event.target?.value || event.value;
    this.resetTable();
    this.resetPreview();
    if (rawDate && this.dateForm.get('reconDate')?.value) {
      this.runPostReconLoad();
    }
  }

  //Preview
  async previewSettlement(): Promise<void> {
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;
    const sessionId = this.dateForm.get('sessionId')?.value;
    const reconDate = this.dateForm.get('reconDate')?.value;

    if (!moduleTypeId || !sessionId || !reconDate) {
      this.snackbar.alertError('Please select a module type, session, and date before previewing.');
      return;
    }

    this.isPreviewing = true;
    const settlementDate = this._datePipe.transform(reconDate, 'yyyy-MM-dd')!;

    try {
      const response = await firstValueFrom(
        this.settlementService.previewSettlement({
          moduleTypeId: Number(moduleTypeId),
          settlementDate,
          sessionId: Number(sessionId)
        }).pipe(takeUntil(this.subject))
      );

      this.previewParticipants = response || [];
      // Auto-select first participant
      if (this.previewParticipants.length) {
        this.selectParticipant(this.previewParticipants[0].picCode);
      }
      this.hasPreviewedForSession = true;
    } catch (error: any) {
      const message = error?.error?.message || error?.message || 'Failed to load preview data';
      this.snackbar.alertError(message);
      this.previewParticipants = [];
      this.hasPreviewedForSession = false;
    } finally {
      this.isPreviewing = false;
    }
  }

  selectParticipant(picCode: string): void {
    this.selectedPicCode = picCode;
    this.participantPage = 0;
    this.filteredParticipant = this.previewParticipants.find(p => p.picCode === picCode) || null;
  }

  get pagedParticipantRows(): any[] {
    if (!this.filteredParticipant) return [];
    const start = this.participantPage * this.participantPageSize;
    return this.filteredParticipant.rows.slice(start, start + this.participantPageSize);
  }

  get participantTotalPages(): number {
    if (!this.filteredParticipant) return 0;
    return Math.ceil(this.filteredParticipant.rows.length / this.participantPageSize);
  }

  changeParticipantPage(page: number): void {
    if (page < 0 || page >= this.participantTotalPages) return;
    this.participantPage = page;
  }



  onParticipantPageSizeChange(newSize: number): void {
    this.participantPageSize = newSize;
    this.participantPage = 0;
  }

  getParticipantPageRange(): number[] {
    const total = this.participantTotalPages;
    const current = this.participantPage;
    const maxPills = 5;

    if (total <= maxPills) {
      return Array.from({ length: total }, (_, i) => i);
    }

    let start = Math.max(0, current - Math.floor(maxPills / 2));
    let end = start + maxPills;

    if (end > total) {
      end = total;
      start = Math.max(0, end - maxPills);
    }

    return Array.from({ length: end - start }, (_, i) => start + i);
  }


  clearPreview(): void {
    this.previewParticipants = [];
    this.filteredParticipant = null;
    this.selectedPicCode = '';
    this.hasPreviewedForSession = false;
    this.participantPage = 0;
  }

  // Also update resetPreview():
  private resetPreview(): void {
    this.previewParticipants = [];
    this.filteredParticipant = null;
    this.selectedPicCode = '';
    this.hasPreviewedForSession = false;
    this.participantPage = 0;
  }




  // ─── Settlement Initiation ───────────────────────────────────────────────────

  initSettlement(): void {
    if (this.isSettlementDisabled) {
      this.snackbar.alertError(
        'Settlement has already been processed for this date. You cannot initiate again.'
      );
      return;
    }

    if (this.selectedModuleType?.hasSessions && !this.hasPreviewedForSession) {
      this.snackbar.alertError('Please preview the settlement records before initiating settlement.');
      return;
    }

    this.isLoading = true;

    const rawDate = this.dateForm.get('reconDate')?.value;
    const moduleTypeId = this.dateForm.get('moduleTypeId')?.value;
    const sessionId = this.dateForm.get('sessionId')?.value;
    const selectedModule = this.moduleTypes.find(m => m.id === moduleTypeId);
    const rawStartDate = this.dateForm.get('startDate')?.value;


    if (selectedModule?.hasSessions && !sessionId) {
      this.isLoading = false;
      this.snackbar.alertError(
        `This module requires a session. Available sessions: ${selectedModule.sessions
          .map(s => `${s.id}=${s.sessionName}`)
          .join(', ')}`
      );
      return;
    }

    const settlementDate = this._datePipe.transform(rawDate, 'yyyy-MM-dd')!;
    const payload: any = { moduleTypeId: Number(moduleTypeId), settlementDate };

    if (selectedModule?.hasSessions && sessionId) {
      payload.sessionId = Number(sessionId);
    }
   
if (this.dateForm.get('reconType')?.value === ReconType.UTILITIES && rawStartDate) {
  payload.startDate = this._datePipe.transform(rawStartDate, 'yyyy-MM-dd')!;
}

    this.settlementService.processSettlement(payload).subscribe({
      next: (response) => {
        this.isLoading = false;
        this.snackbar.showNotification(
          response?.message || 'Settlement initiated successfully',
          'snackbar-success'
        );

        // Sync all selected values from the form so runPostReconLoad
        // has the correct state when the user later changes date/module
        this.selectedProcessingDate = settlementDate;
        this.selectedModuleTypeId = Number(moduleTypeId);
        this.selectedSessionId = sessionId ? Number(sessionId) : 0;
        this.selectedModuleType = selectedModule || null;

        this.clearPreview();

        // Immediately fetch the completed settlement transactions
        this.runPostReconLoad();
      },
      error: (err) => {
        this.isLoading = false;
        const message = err?.error?.message || err?.message || 'Failed to initiate settlement';
        this.snackbar.alertError(message);
      }
    });
  }

  // // ─── Data Loading ────────────────────────────────────────────────────────────

  public runPostReconLoad(): void {
    if (!this.selectedProcessingDate || !this.selectedModuleTypeId) return;
    if (this.useDateRange && !this.dateForm.get('startDate')?.value) return;

    this.selectedModuleType = this.moduleTypes.find(m => m.id === this.selectedModuleTypeId) ?? null;
    this.buildColumns();
    this.getSettlementTransactions();
  }

  // async getSettlementTransactions(): Promise<void> {
  //   if (!this.selectedProcessingDate || !this.selectedModuleTypeId) return;

  //   this.isLoading = true;
  //   try {
  //     const response = await firstValueFrom(
  //       this.settlementService.getSettlementTransactions({
  //         moduleTypeId: this.selectedModuleTypeId,
  //         settlementDate: this.selectedProcessingDate,
  //         page: this.currentPage,
  //         size: this.pageSize,
  //         // Only pass sessionId when it is a valid non-zero value
  //         ...(this.selectedSessionId ? { sessionId: this.selectedSessionId } : {})
  //       }).pipe(takeUntil(this.subject))
  //     );

  //     const contentWithNumbers = (response.content || []).map((item: any, index: number) => ({
  //       ...item,
  //       number: index + 1 + this.currentPage * this.pageSize,
  //     }));

  //     this.tableData = {
  //       ...response,
  //       content: contentWithNumbers
  //     };

  //     this.isSettlementDisabled = !!this.tableData.content?.length;
  //   } catch (error) {
  //     console.error('Error fetching settlement transactions:', error);
  //     this.tableData = { content: [], totalElements: 0, size: this.pageSize, number: 0 };
  //     this.isSettlementDisabled = false;
  //   } finally {
  //     this.isLoading = false;
  //   }
  // }


//   async getSettlementTransactions(): Promise<void> {
//   if (!this.selectedProcessingDate || !this.selectedModuleTypeId) return;

//   this.isLoading = true;

//   try {

//     // UTILS uses the KRA summary endpoint
//     if (this.dateForm.get('reconType')?.value === ReconType.UTILITIES) {

//       const rawStartDate = this.dateForm.get('startDate')?.value;
//       const response = await firstValueFrom(
//   this.settlementService.getKraSummary({
//     glMaintenanceId: this.selectedModuleTypeId,
//     settlementDate: this.selectedProcessingDate,
//     pageNumber: this.currentPage,
//     pageSize: this.pageSize,
//     kraType: this.selectedKraType,
//     ...(this.useDateRange && rawStartDate
//       ? { startDate: this._datePipe.transform(rawStartDate, 'yyyy-MM-dd')! }
//       : {}),
//   }).pipe(takeUntil(this.subject))
// );

// const contentWithNumbers = (response.content || []).map((item: any, index: number) => ({
//   ...item,
//   number: index + 1 + this.currentPage * this.pageSize
// }));

// if (contentWithNumbers.length > 0) {
//   this.displayedColumns = [
//     { field: 'number', label: '#', type: 'number' },
//     ...Object.keys(contentWithNumbers[0])
//       .filter(field => !['number', 'id', 'glId'].includes(field))
//       .map(field => ({
//         field,
//         label: this.columnLabelMap[field] || this.toTitleCase(field),
//         type: this.columnTypes[field] || 'text'
//       }))
//   ];
// }

// this.tableData = {
//   ...response,
//   content: contentWithNumbers
// };

// // this.isSettlementDisabled = !!this.tableData.content?.length;

//     } else {

//       // Existing logic remains exactly as it was
//       const response = await firstValueFrom(
//         this.settlementService.getSettlementTransactions({
//           moduleTypeId: this.selectedModuleTypeId,
//           settlementDate: this.selectedProcessingDate,
//           page: this.currentPage,
//           size: this.pageSize,
//           ...(this.selectedSessionId ? { sessionId: this.selectedSessionId } : {})
//         }).pipe(takeUntil(this.subject))
//       );

//       const contentWithNumbers = (response.content || []).map((item: any, index: number) => ({
//         ...item,
//         number: index + 1 + this.currentPage * this.pageSize,
//       }));

//       this.tableData = {
//         ...response,
//         content: contentWithNumbers
//       };
//            this.isSettlementDisabled = !!this.tableData.content?.length;

//     }
  

 
//   } catch (error) {
//     console.error('Error fetching settlement transactions:', error);
//     this.tableData = {
//       content: [],
//       totalElements: 0,
//       size: this.pageSize,
//       number: 0
//     };
//     this.isSettlementDisabled = false;
//   } finally {
//     this.isLoading = false;
//   }
// }

async getSettlementTransactions(): Promise<void> {
  if (!this.selectedProcessingDate || !this.selectedModuleTypeId) return;

  this.isLoading = true;

  try {

    // UTILS uses the KRA summary endpoint
    if (this.dateForm.get('reconType')?.value === ReconType.UTILITIES) {

      const rawStartDate = this.dateForm.get('startDate')?.value;
      const startDateParam = this.useDateRange && rawStartDate
        ? { startDate: this._datePipe.transform(rawStartDate, 'yyyy-MM-dd')! }
        : {};

      // Combine one call per active glMaintenanceId belonging to the selected module
      const activeGlMaintenances = (this.selectedModuleType?.glMaintenances || [])
        .filter((gl: any) => gl.status === true);

      if (!activeGlMaintenances.length) {
        this.tableData = { content: [], totalElements: 0, size: this.pageSize, number: 0 };
        this.isSettlementDisabled = false;
        return;
      }

      const responses = await Promise.all(
        activeGlMaintenances.map((gl: any) =>
          firstValueFrom(
            this.settlementService.getKraSummary({
              glMaintenanceId: gl.id,
              settlementDate: this.selectedProcessingDate,
              pageNumber: this.currentPage,
              pageSize: this.pageSize,
              kraType: this.selectedKraType,
              ...startDateParam,
            }).pipe(takeUntil(this.subject))
          )
        )
      );

      const combinedContent = responses.flatMap((r: any) => r.content || []);
      const totalElements = responses.reduce((sum: number, r: any) => sum + (r.totalElements || 0), 0);

      const contentWithNumbers = combinedContent.map((item: any, index: number) => ({
        ...item,
        number: index + 1 + this.currentPage * this.pageSize
      }));

      if (contentWithNumbers.length > 0) {
        this.displayedColumns = [
          { field: 'number', label: '#', type: 'number' },
          ...Object.keys(contentWithNumbers[0])
            .filter(field => !['number', 'id', 'glId'].includes(field))
            .map(field => ({
              field,
              label: this.columnLabelMap[field] || this.toTitleCase(field),
              type: this.columnTypes[field] || 'text'
            }))
        ];
      }

      this.tableData = {
        content: contentWithNumbers,
        totalElements,
        size: this.pageSize,
        number: this.currentPage
      };

      // this.isSettlementDisabled = !!this.tableData.content?.length;

    } else {

      // Existing logic remains exactly as it was
      const response = await firstValueFrom(
        this.settlementService.getSettlementTransactions({
          moduleTypeId: this.selectedModuleTypeId,
          settlementDate: this.selectedProcessingDate,
          page: this.currentPage,
          size: this.pageSize,
          ...(this.selectedSessionId ? { sessionId: this.selectedSessionId } : {})
        }).pipe(takeUntil(this.subject))
      );

      const contentWithNumbers = (response.content || []).map((item: any, index: number) => ({
        ...item,
        number: index + 1 + this.currentPage * this.pageSize,
      }));

      this.tableData = {
        ...response,
        content: contentWithNumbers
      };
      this.isSettlementDisabled = !!this.tableData.content?.length;

    }

  } catch (error) {
    console.error('Error fetching settlement transactions:', error);
    this.tableData = {
      content: [],
      totalElements: 0,
      size: this.pageSize,
      number: 0
    };
    this.isSettlementDisabled = false;
  } finally {
    this.isLoading = false;
  }
}

  onPageChange(event: { pageIndex: number; pageSize: number }): void {
    this.currentPage = event.pageIndex;
    this.pageSize = event.pageSize;
    if (this.settlementTable && this.settlementTable.searchValue) {
      this.onSearch([this.currentPage, this.pageSize, this.settlementTable.searchValue]);
    } else {
      this.getSettlementTransactions();
    }
  }





  async onSearch(event: any[]): Promise<void> {
    const [pageIndex, pageSize, searchValue] = event;

    this.currentPage = pageIndex;
    this.pageSize = pageSize;

    if (!searchValue) {
      this.getSettlementTransactions();
      return;
    }

    this.isLoading = true;
    try {
      const response = await firstValueFrom(
        this.settlementService.searchSettlements({
          moduleTypeId: this.selectedModuleTypeId,
          search: searchValue,
          page: this.currentPage,
          size: this.pageSize
        }).pipe(takeUntil(this.subject))
      );

      const contentWithNumbers = (response.data || []).map((item: any, index: number) => ({
        ...item,
        number: index + 1 + this.currentPage * this.pageSize,
      }));

      this.tableData = {
        content: contentWithNumbers,
        totalElements: response.totalItems,
        totalPages: response.totalPages,
        size: this.pageSize,
        number: this.currentPage,
      };

    } catch (error) {
      console.error('Error searching settlements:', error);
      this.tableData = { content: [], totalElements: 0, size: this.pageSize, number: this.currentPage };
    } finally {
      this.isLoading = false;
    }
  }





  // ─── Columns ─────────────────────────────────────────────────────────────────

  buildColumns(): void {
    this.displayedColumns = [
      { field: 'number', label: '#', type: 'number' },
      ...this.defaultColumns.map(field => ({
        field,
        label: this.columnLabelMap[field] || this.toTitleCase(field),
        type: this.columnTypes[field] || 'text'
      }))
    ];
  }

  toTitleCase(value: string): string {
    return value
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, str => str.toUpperCase())
      .trim();
  }

  // ─── Download ────────────────────────────────────────────────────────────────

  // downloadPostingFile(): void {
  //   if (!this.selectedModuleTypeId || !this.selectedProcessingDate) {
  //     this.snackbar.alertError('Please select a module type and date first');
  //     return;
  //   }

  //   this.isDownloading = true;

  //   this.settlementService.downloadTransactions(
  //     this.buildSettlementPayload()
  //   ).subscribe({
  //     next: (blob: Blob) => {
  //       const url = window.URL.createObjectURL(blob);
  //       const a = document.createElement('a');
  //       a.href = url;
  //       a.download = `${this.getSelectedModuleName()}_Settlement_Transactions_${this.selectedProcessingDate}.xlsm`;
  //       document.body.appendChild(a);
  //       a.click();
  //       document.body.removeChild(a);
  //       window.URL.revokeObjectURL(url);
  //       this.isDownloading = false;
  //       this.snackbar.showNotification('Transactions downloaded successfully', 'snackbar-success');
  //     },
  //     error: (err) => {
  //       this.isDownloading = false;
  //       this.snackbar.alertError(err?.error?.message || 'Failed to download transactions');
  //     }
  //   });
  // }
  // settlement-dashboard.component.ts - downloadPostingFile method ONLY

  downloadPostingFile(): void {
    if (!this.selectedModuleTypeId || !this.selectedProcessingDate) {
      this.snackbar.alertError('Please select a module type and date first');
      return;
    }

    this.isDownloading = true;

    this.settlementService.downloadTransactions(
      this.buildSettlementPayload()
    ).subscribe({
      next: (blob: Blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        const reconType = this.dateForm.get('reconType')?.value;
        console.log('reconType value:', reconType); // check this in browser console
        const extension = reconType?.toLowerCase() === 'utilities' ? 'pdf' : 'xlsm';
        a.download = `${this.getSelectedModuleName()}_Settlement_Transactions_${this.selectedProcessingDate}.${extension}`;

        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        this.isDownloading = false;
        this.snackbar.showNotification('Transactions downloaded successfully', 'snackbar-success');
      },
      error: (err) => {
        this.isDownloading = false;
        this.snackbar.alertError(err?.error?.message || 'Failed to download transactions');
      }
    });
  }

  downloadActivityReport(): void {
    if (!this.selectedModuleTypeId || !this.selectedProcessingDate) {
      this.snackbar.alertError('Please select a module type and date first');
      return;
    }

    this.isDownloadingReport = true;

    this.settlementService.generateActivityReport(
      this.buildSettlementPayload()
    ).subscribe({
      next: (blob: Blob) => {
        this.triggerDownload(blob, 'Activity_Report', 'xlsx');
        this.isDownloadingReport = false;
      },
      error: () => {
        this.isDownloadingReport = false;
        this.snackbar.alertError('Failed to download activity report');
      }
    });
  }

  downloadParticipantFile(): void {
    if (!this.filteredParticipant?.picCode) {
      this.snackbar.alertError('Please select a participant first');
      return;
    }

    this.isDownloadingParticipantFile = true;

    this.settlementService.downloadParticipantFile({
      ...this.buildSettlementPayload(),
      picCode: this.filteredParticipant.picCode
    }).subscribe({
      next: (blob: Blob) => {
        this.triggerDownload(blob, `${this.filteredParticipant.participantName}_Participant_File`, 'xlsx');
        this.isDownloadingParticipantFile = false;
      },
      error: (err) => {
        this.isDownloadingParticipantFile = false;
        this.snackbar.alertError(err?.error?.message || 'Failed to download participant file');
      }
    });
  }

  private buildSettlementPayload(): {
    moduleTypeId: number;
    settlementDate: string;
    sessionId?: number;
  } {
    const payload: any = {
      moduleTypeId: this.selectedModuleTypeId,
      settlementDate: this.selectedProcessingDate,
    };

    if (this.selectedModuleType?.hasSessions && this.selectedSessionId !== null && this.selectedSessionId !== undefined) {
      payload.sessionId = this.selectedSessionId;
    }

    return payload;
  }

  private triggerDownload(blob: Blob, type: string, extension: string): void {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');

    a.href = url;
    a.download = `${this.getSelectedModuleName()}_${type}_${this.selectedProcessingDate}.${extension}`;

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    window.URL.revokeObjectURL(url);

    this.snackbar.showNotification(`${type} downloaded successfully`, 'snackbar-success');
  }

  viewRecord(row: any) {
    this.dialog.open(SettlementProfileComponent, {
      width: '30%',
      height: '100vh',
      position: { top: '0', right: '0' },
      panelClass: 'right-side-dialog',
      data: row,
    });
  }

  // ─── Utilities ───────────────────────────────────────────────────────────────

  private resetTable(): void {
    this.tableData = null;
    this.currentPage = 0;
  }

  // private resetPreview(): void {
  //   this.previewData = null;
  //   this.hasPreviewedForSession = false;
  //   this.previewPage = 0;
  // }

  getSelectedModuleName(): string {
    const selectedId = this.dateForm.get('moduleTypeId')?.value;
    const module = this.moduleTypes.find(m => m.id === selectedId);
    if (!module) return '';
    // Normalize for backend/filename use only — display name is untouched
    return this.normalizeNameForBackend(module.name).replace(/\s+/g, '_');
  }

  getPageTitle(): string {
    const moduleName = this.getSelectedModuleName();
    return moduleName ? `${moduleName} Settlement` : 'Settlement Dashboard';
  }

  getTableSubtitle(): string {
    return 'Settlement Transactions';
  }


  toggleDateMode(): void {
    this.useDateRange = !this.useDateRange;
    this.dateForm.patchValue({ reconDate: '', startDate: '' }, { emitEvent: false });

    const startDate = this.dateForm.get('startDate');
    if (this.useDateRange) {
      startDate?.setValidators([Validators.required]);
    } else {
      startDate?.clearValidators();
    }
    startDate?.updateValueAndValidity({ emitEvent: false });

    this.selectedProcessingDate = '';
    this.resetTable();
    this.resetPreview();
  }
}