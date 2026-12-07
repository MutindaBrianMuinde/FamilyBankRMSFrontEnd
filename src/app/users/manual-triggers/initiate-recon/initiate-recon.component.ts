import { Component, ViewChild } from "@angular/core";
import { HttpParams } from "@angular/common/http";
import { ManualReconInitPayload } from "../manual-triggers/manual-triggers.component";
import { NotificationToastService as NotificationService } from "src/app/data/services/notification-toast.service";
import { MatPaginator } from "@angular/material/paginator";
import { MatSort } from "@angular/material/sort";
import { Router } from "@angular/router";
import { ServiceService } from "../../services/service.service";
import { finalize, map, Observable, startWith, Subject, takeUntil } from "rxjs";
import { FormControl, FormGroup, Validators } from "@angular/forms";
import { PermissionsReference } from "src/app/data/types/permissions-reference";
import { NotificationToastService } from 'src/app/data/services/notification-toast.service';
import { DynamicTablesComponent } from "src/app/shared/components/dynamic-tables/dynamic-tables.component";
import { MatDialog } from "@angular/material/dialog";
import { RejectReasonDialogComponent } from "../view-transaction/reject-reason-dialog.component";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
  hasManyToManyManualMatching?: boolean;
  openManualMatching?: boolean;
  varianceCheck?: boolean;
}

interface GlTab {
  id: number;
  glName: string;
  glNumber: string;
  label: string;
  tolerance?: number | null;
}

interface ManualMatchTableColumn {
  label: string;
  field: string;
  type?: string;
  width?: string;
  formatter?: (row: any) => string;
}

interface GlSelectionState {
  selectedIds: number[];
  selectedRows: Map<number, any>;
  selectedContributions: Map<number, number>;
  pairedSelections: Array<{ leftId: number; rightId: number }>;
  pendingSelectionId: number | null;
  netAmount: number;
  withinTolerance: boolean | null;
}

@Component({
  selector: "app-initiate-recon",
  standalone: false,
  templateUrl: "./initiate-recon.component.html",
  styleUrl: "./initiate-recon.component.sass",
})
export class InitiateReconComponent {
  protected readonly permissionsReference = PermissionsReference;
  @ViewChild("transactionsTable") transactionsTable?: DynamicTablesComponent;

  glAccounts: any[] = [];
  filteredGLAccounts: any[] = [];
  model: ManualReconInitPayload = {
    moduleTypeId: 0,
    transactionIds: [],
    transactions: "",
    reason: "",
    action: "MATCH",
  };

  transactions: any[] = [];
  isLoadingTransactions = false;
  showInlineTransactions = false;
  singleTableSelectionInstruction = "";
  pendingSingleSelection: any = null;
  pairedSingleSelections = new Map<number, number>();
  unmatchPairLookup = new Map<number, number>();
  private glSelectionState = new Map<string, GlSelectionState>();
  private suppressSingleTableSelectionChange = false;
  selectedTransactionsPanelOpen = false;
  viewedTransaction: any = null;
  manualManyToManyNetAmount = 0;
  manualManyToManyWithinTolerance: boolean | null = null;
  glTabs: GlTab[] = [];
  selectedGlTabId: number | null = null;
  isLoadingGlTabs = false;
  isLoadingLatestReconDate = false;
  private moduleSelectionExplicit = false;
  transactionsPageIndex = 0;
  transactionsPageSize = 20;
  manualMatchingPageSizeOptions = [5, 10, 20, 25, 50, 100, 500];
  transactionsTotalItems = 0;
  transactionsSearchTerm = "";

  private readonly fixedTableColumns: ManualMatchTableColumn[] = [
    { label: "Select", field: "select", type: "checkbox" },
    { label: "#", field: "index", width: "5ch" }
  ];
  private readonly defaultSelectableColumns: ManualMatchTableColumn[] = [
    { label: "RRN", field: "rrn", width: "12ch" },
    { label: "Amount", field: "tranAmount", formatter: (row: any) => this.formatAmount(row?.tranAmount) },
    { label: "Tran Type", field: "tranType", width: "10ch" },
    { label: "Source", field: "source", width: "10ch" },
    { label: "Tran Particular", field: "tranParticular", width: "18ch" },
    { label: "Status", field: "status", type: "badge", width: "10ch" },
  ];
  singleTableColumns = [...this.fixedTableColumns, ...this.defaultSelectableColumns];
  availableTransactionColumns: ManualMatchTableColumn[] = [];
  selectedTransactionColumnFields: string[] = this.defaultSelectableColumns.map((column) => column.field);
  columnFilterCtrl = new FormControl('');
  filteredAvailableTransactionColumns: ManualMatchTableColumn[] = [];
  private readonly defaultSortFields = ["tranAmount", "rrn"];
  selectedSortFields: string[] = [...this.defaultSortFields];
  sortDirection: 'asc' | 'desc' = 'desc';
  loadingTransactionColumns = false;
  private readonly manualMatchingColumnsStorageKey = "manualMatchingSelectedColumns";
  private readonly manualMatchingPreferencesStorageKey = "manualMatchingTablePreferences";
  singleTableActions = [
    {
      label: "View",
      icon: "visibility",
      onClick: (row: any) => this.openDetail(row),
    },
  ];
  detailFields: { key: string; label: string }[] = [
    { key: "id", label: "ID" },
    { key: "source", label: "Source" },
    { key: "rrn", label: "RRN" },
    { key: "tranType", label: "Type" },
    { key: "tranAmount", label: "Amount" },
    { key: "tranParticular", label: "Particulars" },
    { key: "tranDate", label: "Date" },
    { key: "valueDate", label: "Value Date" },
    { key: "transactionCurrency", label: "Currency" },
    { key: "glName", label: "GL Name" },
    { key: "glNumber", label: "GL Number" },
    { key: "customerAccount", label: "Account Number" },
    { key: "refNum", label: "Reference" },
    { key: "status", label: "Status" },
  ];
  glSearch: string = "";
  maxDate = new Date().toISOString().split("T")[0];

  filteredModuleTypes!: Observable<LookupItem[]>;
  moduleTypeId: number;
  moduleTypes: LookupItem[] = [];
  loadingModuleTypes = false;
  private destroy$ = new Subject<void>();
  step1Form: FormGroup;

  loading = false;
  totalElements: number = 0;
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private notificationService: NotificationService,
    private router: Router,
    private reconService: ServiceService,
    private snackbar: NotificationToastService,
    private dialog: MatDialog,
  ) {
  }

  ngOnInit(): void {
    this.step1Form = new FormGroup({
      moduleTypeSearch: new FormControl('', Validators.required),
      moduleTypeId: new FormControl(null),
      transactionDate: new FormControl(null, Validators.required)
    });
    const state = history.state;
    this.loadModuleTypes(state);
    this.filteredModuleTypes = this.step1Form.get('moduleTypeSearch')!.valueChanges.pipe(
      startWith(''),
      map(value => this._filterModuleTypes(value))
    );
    this.step1Form.get('moduleTypeId')?.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((moduleTypeId: number | null) => {
        if (!moduleTypeId) {
          return;
        }
        this.initializeSelectedColumns();
        if (this.model.action === "MATCH" && this.moduleSelectionExplicit) {
          this.prepopulateReconDateForMatch();
        }
      });
    if (state) {
      if (state.transactionIds && Array.isArray(state.transactionIds) && state.transactionIds.length > 0) {
        this.model.transactionIds = [...state.transactionIds];
        this.model.transactions = state.transactions || state.transactionIds.join(', ');
      }

      if (state.pairs && Array.isArray(state.pairs) && state.pairs.length > 0) {
        this.model.transactionIds = [];
        const displayStrings: string[] = [];
        state.pairs.forEach(pair => {
          this.model.transactionIds.push(pair.leftTransactionId);
          this.model.transactionIds.push(pair.rightTransactionId);
          displayStrings.push(`${pair.leftTransactionId}-${pair.rightTransactionId}`);
        });
        this.model.transactions = displayStrings.join(', ');
      }

      if (state.transactionDate) {
        this.step1Form.patchValue({ transactionDate: this.toDateInputValue(state.transactionDate) });
      }

      if (state.status) {
        const statusMap: Record<string, "MATCH" | "UNMATCH"> = {
          Exception: "MATCH",
          Match: "UNMATCH"
        };
        this.model.action = statusMap[state.status] ?? "MATCH";
      }
    }

    this.updateReconDateControlState();
    this.loadManualMatchingColumns();
    this.columnFilterCtrl.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe((value) => this.applyColumnFilter(value));

    if (this.model.action === "MATCH" && this.step1Form.value.moduleTypeId && !this.getSelectedTransactionDate()) {
      this.prepopulateReconDateForMatch();
    }

    if (this.model.action === "MATCH" && this.step1Form.value.moduleTypeId && this.getSelectedTransactionDate()) {
      this.showInlineTransactions = true;
      this.loadGlTabsAndFetchTransactions(this.step1Form.value.moduleTypeId);
    }
  }

  formatAmount(value: string | number | null | undefined): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }
    const numeric = Number(String(value).replace(/,/g, '').trim());
    if (Number.isNaN(numeric)) {
      return String(value);
    }
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    }).format(numeric);
  }

  private loadModuleTypes(state?: any): void {
  this.loadingModuleTypes = true;
  const params = new HttpParams()
    .set('page', 0)
    .set('size', 1000)
    .set('sortBy', 'moduleName')
    .set('direction', 'asc');
  this.reconService.fetchModules(params, true).pipe(
    finalize(() => this.loadingModuleTypes = false),
    takeUntil(this.destroy$)
  ).subscribe({
    next: (response) => {
      const data = response?.result?.data || response?.data || response;
      this.moduleTypes = Array.isArray(data) ? data.filter((module: any) => module.status === true && module.processType === 'RECONCILIATION')
        .map((item: any) => ({
          id: item.id,
          name: item.moduleName || item.name,
          hasManyToManyManualMatching: item.hasManyToManyManualMatching ?? false,
          openManualMatching: item.openManualMatching ?? false,
          varianceCheck: item.varianceCheck ?? false
        })) : [];

      let moduleToRestore = null;
      if (state?.moduleTypeId) {
        moduleToRestore = this.moduleTypes.find(m => m.id === state.moduleTypeId);
      } else {
        const draft = this.reconService.getDraft();
        if (draft?.id) {
          moduleToRestore = this.moduleTypes.find(m => m.id === draft.id);
        }
      }

      if (moduleToRestore) {
        this.step1Form.patchValue({
          moduleTypeId: moduleToRestore.id,
          moduleTypeSearch: moduleToRestore 
        });
        if (this.model.action === "MATCH" && !this.getSelectedTransactionDate()) {
          this.prepopulateReconDateForMatch();
        }
      }
      this.filteredModuleTypes = this.step1Form.get('moduleTypeSearch')!.valueChanges.pipe(
        startWith(this.step1Form.get('moduleTypeSearch')!.value || ''),  
        map(value => this._filterModuleTypes(value))
      );
    },
    error: (error) => {
      console.error('Error loading module types:', error);
      this.snackbar.alertError('Failed to load module types');
    }
  });
}

  manualMatch(): void {
    if (this.model.transactionIds.length === 0) {
      this.notificationService.alertError('No transactions selected');
      return;
    }
    const isManualManyToMany = this.isManyToManyManualEnabled();
    if (isManualManyToMany && this.isVarianceCheckEnabledForSelectedModule()) {
      const tolerance = this.getSelectedGlTolerance();
      console.log("tolerance", tolerance);
      if (tolerance != null && Math.abs(this.manualManyToManyNetAmount) > Math.abs(tolerance)) {
        this.notificationService.alertError(
          `Cannot proceed. C - D (${this.manualManyToManyNetAmount.toFixed(2)}) exceeds allowed variance (${Math.abs(tolerance).toFixed(2)}).`
        );
        return;
      }
    }

    const dialogRef = this.dialog.open(RejectReasonDialogComponent, {
      width: "420px",
      disableClose: true,
      data: {
        title: "Submit Manual Matching",
        subtitle: "Please input a comment before submitting the selected transactions.",
        label: "Comment",
        placeholder: "Enter comment",
      },
    });

    dialogRef.afterClosed()
      .pipe(takeUntil(this.destroy$))
      .subscribe((comment: string | null) => {
        if (!comment) {
          return;
        }
        this.model.reason = comment;
        this.submitManualMatch(comment, isManualManyToMany);
      });
  }

  private submitManualMatch(reason: string, isManualManyToMany: boolean): void {
    const transactionDate: Date | null = this.getSelectedTransactionDate();
    const formattedDate = transactionDate ? new Date(transactionDate.getTime() - transactionDate.getTimezoneOffset() * 60000).toISOString().split("T")[0] : null;
    
    const payload: any = {
      moduleTypeId: this.step1Form.value.moduleTypeId,
      reason,
      manualMatchAction: this.model.action,
      manualMatchReconDate: formattedDate,
    };

    if (isManualManyToMany) {
      payload.transactionIds = [...this.model.transactionIds];
    } else {
      const transactionPairs = [];
      for (let i = 0; i < this.model.transactionIds.length; i += 2) {
        transactionPairs.push({
          leftTransactionId: this.model.transactionIds[i],
          rightTransactionId: this.model.transactionIds[i + 1],
        });
      }
      payload.transactionPairs = transactionPairs;
    }

    this.loading = true;
    this.reconService.manualMatch(payload).subscribe({
      next: (res) => {
        this.notificationService.alertSuccess('Transaction requests sent successfully');
        this.loading = false;
        this.reconService.clearDraft();
        this.close();
        this.model.transactions = '';
        this.model.transactionIds = [];
        this.model.reason = '';
        this.model.moduleTypeId = 0;
      },
      error: (err) => {
        const errorMsg = err.error?.message || 'Failed to match transactions';
        this.notificationService.alertError(errorMsg);
        this.loading = false;
      },
    });
  }

  close(): void {
    this.router.navigate(["users/manual-triggers"]);
  }

  transactionLookup() {
    const moduleTypeId = this.step1Form.value.moduleTypeId;
    const transactionDate: Date | null = this.getSelectedTransactionDate();

    if (!moduleTypeId) {
      this.snackbar.alertError('Please select a module type');
      return;
    }
    if (!transactionDate) {
      this.snackbar.alertError('Please select a transaction date');
      return;
    }

    const selectedModule = this.moduleTypes.find(m => m.id === moduleTypeId);
    if (selectedModule) {
      this.reconService.saveDraft(selectedModule);
    }

    this.showInlineTransactions = true;
    if (this.model.action === "UNMATCH") {
      this.fetchTransactionsForManualUnmatching();
      return;
    }

    this.loadGlTabsAndFetchTransactions(moduleTypeId);
  }

  onActionChange(): void {
    this.updateReconDateControlState();
    this.resetInlineTransactionState();
    this.showInlineTransactions = false;
    if (this.moduleSelectionExplicit) {
      this.prepopulateReconDateForMatch();
    }
  }

  private updateReconDateControlState(): void {
    const control = this.step1Form?.get('transactionDate');
    if (!control) {
      return;
    }

    if (this.model.action === "UNMATCH") {
      control.enable({ emitEvent: false });
      return;
    }

    control.disable({ emitEvent: false });
  }

  getSelectedTransactionDate(): Date | null {
    const value = this.step1Form?.get('transactionDate')?.value;
    if (!value) {
      return null;
    }
    const parsed = value instanceof Date ? value : new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  get readableReconDate(): string {
    const value = this.step1Form?.get('transactionDate')?.value;
    if (!value) return '';

    const normalized = this.toDateInputValue(value);
    const parts = normalized.split('-').map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return '';

    const [year, month, day] = parts;
    const monthYear = new Intl.DateTimeFormat('en-GB', {
      month: 'short',
      year: 'numeric'
    }).format(new Date(year, month - 1, day));

    return `${day}${this.getOrdinalSuffix(day)} ${monthYear}`;
  }

  private getOrdinalSuffix(day: number): string {
    if (day > 3 && day < 21) return 'th';
    switch (day % 10) {
      case 1: return 'st';
      case 2: return 'nd';
      case 3: return 'rd';
      default: return 'th';
    }
  }

  onLookupContextChanged(): void {
    this.resetInlineTransactionState();
    this.showInlineTransactions = false;
  }

  private prepopulateReconDateForMatch(): void {
    const moduleTypeId = this.step1Form?.value?.moduleTypeId;
    if (!moduleTypeId || this.model.action !== "MATCH") {
      return;
    }

    this.step1Form.patchValue({ transactionDate: "" }, { emitEvent: false });
    this.isLoadingLatestReconDate = true;
    this.reconService.getLatestSuccessfulReconDate(moduleTypeId)
      .pipe(
        finalize(() => this.isLoadingLatestReconDate = false),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response: any) => {
          if (this.step1Form?.value?.moduleTypeId !== moduleTypeId || this.model.action !== "MATCH") {
            return;
          }

          const dateText = response?.reconDate || response?.payload?.reconDate || response?.entity?.reconDate;
          if (!dateText) {
            this.step1Form.patchValue({ transactionDate: "" }, { emitEvent: false });
            return;
          }

          const dateInputValue = this.toDateInputValue(dateText);
          if (!dateInputValue) {
            this.step1Form.patchValue({ transactionDate: "" }, { emitEvent: false });
            return;
          }

          this.step1Form.patchValue({ transactionDate: dateInputValue });
        },
        error: () => {
          this.step1Form.patchValue({ transactionDate: "" }, { emitEvent: false });
        }
      });
  }

  private toDateInputValue(value: string | Date): string {
    if (!value) {
      return "";
    }

    if (value instanceof Date) {
      if (Number.isNaN(value.getTime())) {
        return "";
      }
      return new Date(value.getTime() - value.getTimezoneOffset() * 60000).toISOString().split("T")[0];
    }

    const text = String(value).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      return text;
    }

    const parsedDate = new Date(text);
    if (Number.isNaN(parsedDate.getTime())) {
      return "";
    }

    return new Date(parsedDate.getTime() - parsedDate.getTimezoneOffset() * 60000).toISOString().split("T")[0];
  }

  get hasSelectedTransactions(): boolean {
    return this.pairedSingleSelections.size > 0;
  }

  fetchTransactionsForManualMatching(): void {
    const moduleTypeId = this.step1Form.value.moduleTypeId;
    const transactionDate: Date | null = this.getSelectedTransactionDate();

    if (!moduleTypeId || !transactionDate) {
      return;
    }

    const formattedDate = new Date(transactionDate.getTime() - transactionDate.getTimezoneOffset() * 60000).toISOString().split("T")[0];
    this.isLoadingTransactions = true;

    const glMaintenanceId = this.selectedGlTabId ?? undefined;
    this.reconService.getTransactionsForManualMatching(
      formattedDate,
      moduleTypeId,
      this.transactionsPageIndex,
      this.transactionsPageSize,
      glMaintenanceId,
      undefined,
      this.selectedSortFields,
      this.sortDirection,
      this.transactionsSearchTerm
    ).subscribe({
      next: (res) => {
        const entity = res?.entity || {};
        const content = entity?.content || [];
        this.transactions = content.map((tx: any) => ({
          ...tx,
          amount: tx.tranAmount,
          selected: false,
        }));
        this.transactionsTotalItems = Number(entity?.totalItems ?? this.transactions.length) || 0;
        this.transactionsPageIndex = Number(entity?.currentPage ?? this.transactionsPageIndex) || 0;
        this.hydrateColumnsFromTransactions(this.transactions);
        this.restoreSelectedTransactionPairs();
        this.isLoadingTransactions = false;
      },
      error: () => {
        this.isLoadingTransactions = false;
      },
    });
  }

  fetchTransactionsForManualUnmatching(): void {
    this.isLoadingTransactions = true;
    this.transactionsTotalItems = 0;
    const moduleTypeId = this.step1Form.value.moduleTypeId;
    const transactionDate = this.getSelectedTransactionDate();
    const formattedDate = transactionDate ? this.toDateInputValue(transactionDate) : null;

    this.reconService.getTransactionPairs(0, 200, formattedDate, moduleTypeId).subscribe({
      next: (res: any) => {
        const content = res?.entity?.content || [];
        const flattened: any[] = [];
        this.unmatchPairLookup.clear();

        content.forEach((pair: any, index: number) => {
          const left = pair?.left ?? pair?.leftTransaction;
          const right = pair?.right ?? pair?.rightTransaction;
          if (!left || !right) {
            return;
          }

          const leftId = left.id;
          const rightId = right.id;
          if (leftId != null && rightId != null) {
            this.unmatchPairLookup.set(leftId, rightId);
            this.unmatchPairLookup.set(rightId, leftId);
          }

          flattened.push({
            ...left,
            index: index * 2 + 1,
            source: left?.source ?? "SOURCE",
            selected: false,
          });
          flattened.push({
            ...right,
            index: index * 2 + 2,
            source: right?.source ?? "DESTINATION",
            selected: false,
          });
        });

        this.transactions = flattened;
        this.hydrateColumnsFromTransactions(this.transactions);
        this.applyTransactionSorting();
        this.restoreSelectedTransactionPairs();
        this.isLoadingTransactions = false;
      },
      error: () => {
        this.isLoadingTransactions = false;
      }
    });
  }

  private loadGlTabsAndFetchTransactions(moduleTypeId: number): void {
    this.isLoadingGlTabs = true;
    this.reconService.getActiveGlMaintenanceByModuleType(moduleTypeId).subscribe({
      next: (gls) => {
        const list = Array.isArray(gls) ? gls : [];
        this.glTabs = list.map((gl: any) => ({
          id: gl.id,
          glName: gl.glName,
          glNumber: gl.glNumber,
          label: this.buildGlTabLabel(gl),
          tolerance: this.getNumericValue(gl?.tolerance)
        }));

        if (this.glTabs.length > 1) {
          this.selectedGlTabId = this.glTabs[0].id;
        } else if (this.glTabs.length === 1) {
          this.selectedGlTabId = this.glTabs[0].id;
        } else {
          this.selectedGlTabId = null;
        }

        this.fetchTransactionsForManualMatching();
        this.isLoadingGlTabs = false;
      },
      error: () => {
        this.glTabs = [];
        this.selectedGlTabId = null;
        // Fallback to module-level fetch if GL tabs fail to load.
        this.fetchTransactionsForManualMatching();
        this.isLoadingGlTabs = false;
      }
    });
  }

  private buildGlTabLabel(gl: any): string {
    const glNumber = String(gl?.glNumber ?? "").trim();
    const glName = String(gl?.glName ?? "").trim();

    if (glNumber && glName) {
      return `${glNumber} - ${glName}`;
    }
    if (glNumber) {
      return glNumber;
    }
    if (glName) {
      return glName;
    }
    return `GL ${gl?.id ?? ""}`.trim();
  }

  onGlTabSelected(glMaintenanceId: number): void {
    if (this.selectedGlTabId === glMaintenanceId) {
      return;
    }

    this.saveCurrentGlSelectionState();
    this.selectedGlTabId = glMaintenanceId;
    this.resetVisibleSelectionState();
    this.fetchTransactionsForManualMatching();
  }

  onTransactionColumnToggle(field: string, selected: boolean): void {
    if (selected) {
      if (!this.selectedTransactionColumnFields.includes(field)) {
        this.selectedTransactionColumnFields = [...this.selectedTransactionColumnFields, field];
      }
    } else {
      this.selectedTransactionColumnFields = this.selectedTransactionColumnFields.filter((item) => item !== field);
    }

    if (this.selectedTransactionColumnFields.length === 0) {
      const fallback = this.availableTransactionColumns[0]?.field;
      if (fallback) {
        this.selectedTransactionColumnFields = [fallback];
      }
    }

    this.persistSelectedColumns();
    this.rebuildSingleTableColumns();
  }

  isTransactionColumnSelected(field: string): boolean {
    return this.selectedTransactionColumnFields.includes(field);
  }

  onSelectedTransactionColumnsChange(fields: string[] | null): void {
    const incomingFields = Array.isArray(fields) ? fields : [];
    this.selectedTransactionColumnFields = this.mergeSelectionOrder(this.selectedTransactionColumnFields, incomingFields);
    if (this.selectedTransactionColumnFields.length === 0) {
      const fallback = this.availableTransactionColumns[0]?.field;
      if (fallback) {
        this.selectedTransactionColumnFields = [fallback];
      }
    }
    const selectedSet = new Set(this.selectedTransactionColumnFields);
    this.selectedSortFields = this.selectedSortFields.filter((field) => selectedSet.has(field));
    if (this.selectedSortFields.length === 0 && this.selectedTransactionColumnFields.length > 0) {
      this.selectedSortFields = [this.selectedTransactionColumnFields[0]];
    }
    this.persistSelectedColumns();
    this.rebuildSingleTableColumns();
    this.refreshTransactionsForCurrentSort();
  }

  onSortColumnsChange(fields: string[] | null): void {
    const incomingFields = Array.isArray(fields) ? fields : [];
    const allowedSet = new Set(this.selectedTransactionColumnFields);
    const filteredIncoming = incomingFields.filter((field) => allowedSet.has(field));
    this.selectedSortFields = this.mergeSelectionOrder(this.selectedSortFields, filteredIncoming);
    this.persistManualMatchingPreferences();
    this.refreshTransactionsForCurrentSort();
  }

  toggleSortDirection(): void {
    this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    this.persistManualMatchingPreferences();
    this.refreshTransactionsForCurrentSort();
  }

  private refreshTransactionsForCurrentSort(): void {
    if (this.model.action === "MATCH") {
      this.transactionsPageIndex = 0;
      this.fetchTransactionsForManualMatching();
      return;
    }

    this.applyTransactionSorting();
  }

  private loadManualMatchingColumns(): void {
    this.loadingTransactionColumns = true;
    this.reconService.fetchColumnsConfig()
      .pipe(
        finalize(() => this.loadingTransactionColumns = false),
        takeUntil(this.destroy$)
      )
      .subscribe({
        next: (response: any) => {
          const apiColumns = Array.isArray(response?.columns) ? response.columns : [];
          if (apiColumns.length > 0) {
            this.availableTransactionColumns = apiColumns
              .map((column: any) => String(column || "").trim())
              .filter((column: string) => !!column)
              .map((column: string) => this.createDynamicColumnConfig(column));
          } else {
            this.availableTransactionColumns = [...this.defaultSelectableColumns];
          }
          this.initializeSelectedColumns();
        },
        error: () => {
          this.availableTransactionColumns = [...this.defaultSelectableColumns];
          this.initializeSelectedColumns();
        }
      });
  }

  private initializeSelectedColumns(): void {
    if (this.availableTransactionColumns.length === 0) {
      return;
    }

    const availableFields = new Set(this.availableTransactionColumns.map((column) => column.field));
    const preferences = this.getManualMatchingPreferencesForCurrentModule();
    const savedFields = preferences?.columns || this.getLegacySavedColumnFields();
    const filteredSaved = savedFields.filter((field) => availableFields.has(field));
    const defaultFields = this.defaultSelectableColumns
      .map((column) => column.field)
      .filter((field) => availableFields.has(field));

    this.selectedTransactionColumnFields = filteredSaved.length > 0
      ? filteredSaved
      : defaultFields;

    if (this.selectedTransactionColumnFields.length === 0 && this.availableTransactionColumns.length > 0) {
      this.selectedTransactionColumnFields = [this.availableTransactionColumns[0].field];
    }

    const selectedSet = new Set(this.selectedTransactionColumnFields);
    const savedSortFields = preferences?.sortFields || [];
    const filteredSavedSort = savedSortFields.filter((field) => selectedSet.has(field));
    const defaultSort = this.defaultSortFields.filter((field) => selectedSet.has(field));

    this.selectedSortFields = filteredSavedSort.length > 0
      ? filteredSavedSort
      : defaultSort;

    if (this.selectedSortFields.length === 0 && this.selectedTransactionColumnFields.length > 0) {
      this.selectedSortFields = [this.selectedTransactionColumnFields[0]];
    }

    this.sortDirection = preferences?.sortDirection === 'asc' || preferences?.sortDirection === 'desc'
      ? preferences.sortDirection
      : 'desc';

    this.applyColumnFilter(this.columnFilterCtrl.value);
    this.rebuildSingleTableColumns();
  }

  private parseSavedColumnFields(raw: string): string[] {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
    } catch {
      return [];
    }
  }

  private getLegacySavedColumnFields(): string[] {
    const saved = localStorage.getItem(this.manualMatchingColumnsStorageKey);
    return saved ? this.parseSavedColumnFields(saved) : [];
  }

  private getManualMatchingPreferencesForCurrentModule(): { columns: string[]; sortFields: string[]; sortDirection: 'asc' | 'desc' } | null {
    const moduleTypeId = this.step1Form?.value?.moduleTypeId;
    if (!moduleTypeId) {
      return null;
    }

    try {
      const allPreferences = JSON.parse(localStorage.getItem(this.manualMatchingPreferencesStorageKey) || '{}');
      const preference = allPreferences?.[String(moduleTypeId)];
      if (!preference || typeof preference !== 'object') {
        return null;
      }

      return {
        columns: Array.isArray(preference.columns) ? preference.columns.map((item: unknown) => String(item)) : [],
        sortFields: Array.isArray(preference.sortFields) ? preference.sortFields.map((item: unknown) => String(item)) : [],
        sortDirection: preference.sortDirection === 'asc' ? 'asc' : 'desc',
      };
    } catch {
      return null;
    }
  }

  private persistManualMatchingPreferences(): void {
    const moduleTypeId = this.step1Form?.value?.moduleTypeId;
    if (!moduleTypeId) {
      return;
    }

    try {
      const allPreferences = JSON.parse(localStorage.getItem(this.manualMatchingPreferencesStorageKey) || '{}');
      allPreferences[String(moduleTypeId)] = {
        columns: this.selectedTransactionColumnFields,
        sortFields: this.selectedSortFields,
        sortDirection: this.sortDirection,
      };
      localStorage.setItem(this.manualMatchingPreferencesStorageKey, JSON.stringify(allPreferences));
    } catch {
      localStorage.setItem(this.manualMatchingPreferencesStorageKey, JSON.stringify({
        [String(moduleTypeId)]: {
          columns: this.selectedTransactionColumnFields,
          sortFields: this.selectedSortFields,
          sortDirection: this.sortDirection,
        }
      }));
    }
  }

  private persistSelectedColumns(): void {
    localStorage.setItem(this.manualMatchingColumnsStorageKey, JSON.stringify(this.selectedTransactionColumnFields));
    this.persistManualMatchingPreferences();
  }

  private rebuildSingleTableColumns(): void {
    const selected = this.selectedTransactionColumnFields
      .map((field) => this.availableTransactionColumns.find((column) => column.field === field))
      .filter((column) => !!column) as ManualMatchTableColumn[];

    this.singleTableColumns = [...this.fixedTableColumns, ...selected];
  }

  private hydrateColumnsFromTransactions(rows: any[]): void {
    if (!Array.isArray(rows) || rows.length === 0) {
      return;
    }
    if (this.availableTransactionColumns.length > 0) {
      return;
    }

    const firstRow = rows[0] || {};
    const keys = Object.keys(firstRow)
      .filter((key) => !["selected", "amount", "index"].includes(key));

    this.availableTransactionColumns = keys.map((key) => this.createDynamicColumnConfig(key));
    this.initializeSelectedColumns();
  }

  private createDynamicColumnConfig(field: string): ManualMatchTableColumn {
    const normalizedField = String(field || "").trim();
    if (normalizedField === "tranAmount" || normalizedField === "amount") {
      return {
        label: "Amount",
        field: normalizedField,
        formatter: (row: any) => this.formatAmount(row?.[normalizedField])
      };
    }
    if (normalizedField === "status") {
      return { label: "Status", field: normalizedField, type: "badge", width: "10ch" };
    }
    return { label: this.humanizeFieldName(normalizedField), field: normalizedField };
  }

  private humanizeFieldName(field: string): string {
    return field
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/_/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\b\w/g, (match) => match.toUpperCase());
  }

  private mergeSelectionOrder(previous: string[], incoming: string[]): string[] {
    const previousList = Array.isArray(previous) ? previous : [];
    const incomingList = Array.isArray(incoming) ? incoming : [];
    const incomingSet = new Set(incomingList);

    // Keep existing sequence for still-selected items.
    const ordered = previousList.filter((item) => incomingSet.has(item));

    // Append newly added items in the order they were introduced.
    for (const item of incomingList) {
      if (!ordered.includes(item)) {
        ordered.push(item);
      }
    }

    return ordered;
  }

  private applyTransactionSorting(): void {
    if (!Array.isArray(this.transactions) || this.transactions.length === 0 || this.selectedSortFields.length === 0) {
      return;
    }

    this.transactions = [...this.transactions].sort((left, right) => {
      const direction = this.sortDirection === 'asc' ? 1 : -1;
      for (const field of this.selectedSortFields) {
        const leftValue = left?.[field];
        const rightValue = right?.[field];

        if (leftValue == null && rightValue == null) {
          continue;
        }
        if (leftValue == null) return 1 * direction;
        if (rightValue == null) return -1 * direction;

        const leftNumber = Number(String(leftValue).replace(/,/g, '').trim());
        const rightNumber = Number(String(rightValue).replace(/,/g, '').trim());
        const bothNumeric = !Number.isNaN(leftNumber) && !Number.isNaN(rightNumber);

        if (bothNumeric) {
          const numericDiff = (leftNumber - rightNumber) * direction;
          if (numericDiff !== 0) {
            return numericDiff;
          }
          continue;
        }

        const stringDiff = String(leftValue).localeCompare(String(rightValue), undefined, { sensitivity: 'base' }) * direction;
        if (stringDiff !== 0) {
          return stringDiff;
        }
      }

      return 0;
    });
  }

  private applyColumnFilter(rawSearch: string | null): void {
    const search = String(rawSearch || "").trim().toLowerCase();
    if (!search) {
      this.filteredAvailableTransactionColumns = [...this.availableTransactionColumns];
      return;
    }

    this.filteredAvailableTransactionColumns = this.availableTransactionColumns.filter((column) =>
      column.label.toLowerCase().includes(search) || column.field.toLowerCase().includes(search)
    );
  }

  get selectedTransactionColumnOptions(): ManualMatchTableColumn[] {
    return this.selectedTransactionColumnFields
      .map((field) => this.availableTransactionColumns.find((column) => column.field === field))
      .filter((column): column is ManualMatchTableColumn => !!column);
  }

  getColumnLabel(field: string): string {
    return this.availableTransactionColumns.find((column) => column.field === field)?.label || field;
  }

  getSortPriorityLabel(): string {
    return this.selectedSortFields.map((field) => this.getColumnLabel(field)).join(' -> ');
  }

  get selectedColumnsTriggerLabel(): string {
    return this.selectedTransactionColumnOptions.map((column) => column.label).join(', ');
  }

  get selectedSortTriggerLabel(): string {
    return this.selectedSortFields.map((field) => this.getColumnLabel(field)).join(', ');
  }

  private restoreSelectedTransactionPairs(): void {
    this.pairedSingleSelections.clear();
    this.pendingSingleSelection = null;
    const currentState = this.getCurrentGlSelectionState();

    if (this.isManyToManyManualEnabled()) {
      const selectedIds = new Set<number>(currentState?.selectedIds || []);
      this.transactions = this.transactions.map((tx) => ({
        ...tx,
        selected: selectedIds.has(tx.id),
      }));
      this.singleTableSelectionInstruction = "";
      this.manualManyToManyNetAmount = currentState?.netAmount ?? 0;
      this.manualManyToManyWithinTolerance = currentState?.withinTolerance ?? null;
      this.suppressSingleTableSelectionChange = true;
      setTimeout(() => {
        this.transactionsTable?.syncSelectionState();
        this.suppressSingleTableSelectionChange = false;
      });
      return;
    }

    if (!currentState || (currentState.pairedSelections.length === 0 && currentState.pendingSelectionId == null)) {
      this.singleTableSelectionInstruction = "";
      this.suppressSingleTableSelectionChange = true;
      setTimeout(() => {
        this.transactionsTable?.syncSelectionState();
        this.suppressSingleTableSelectionChange = false;
      });
      return;
    }

    for (const pair of currentState.pairedSelections) {
      const leftId = pair.leftId;
      const rightId = pair.rightId;
      if (leftId != null && rightId != null) {
        this.pairedSingleSelections.set(leftId, rightId);
      }
    }

    this.transactions = this.transactions.map((tx) => ({
      ...tx,
      selected: this.isAlreadyPaired(tx.id) || tx.id === currentState.pendingSelectionId,
    }));

    if (currentState.pendingSelectionId != null) {
      this.pendingSingleSelection = this.transactions.find((tx) => tx.id === currentState.pendingSelectionId) || null;
    }

    this.updateSingleTableInstruction();
    this.suppressSingleTableSelectionChange = true;
    setTimeout(() => {
      this.transactionsTable?.syncSelectionState();
      this.suppressSingleTableSelectionChange = false;
    });
  }

  private resetInlineTransactionState(): void {
    this.transactions = [];
    this.transactionsPageIndex = 0;
    this.transactionsTotalItems = 0;
    this.glTabs = [];
    this.selectedGlTabId = null;
    this.unmatchPairLookup.clear();
    this.glSelectionState.clear();
    this.clearCurrentSelectionState();
  }

  onTransactionsPaginationChange(event: { pageNumber: number; pageSize: number }): void {
    if (this.model.action !== "MATCH") {
      return;
    }
    this.transactionsPageIndex = event?.pageNumber ?? 0;
    this.transactionsPageSize = event?.pageSize ?? this.transactionsPageSize;
    this.fetchTransactionsForManualMatching();
  }

  onTransactionsSearch(searchTerm: string): void {
    if (this.model.action !== "MATCH") {
      return;
    }

    this.transactionsSearchTerm = String(searchTerm || "").trim();
    this.transactionsPageIndex = 0;
    this.fetchTransactionsForManualMatching();
  }


  private clearCurrentSelectionState(): void {
    this.glSelectionState.clear();
    this.resetVisibleSelectionState();
    this.model.transactionIds = [];
    this.model.transactions = "";
  }

  private resetVisibleSelectionState(): void {
    this.pendingSingleSelection = null;
    this.pairedSingleSelections.clear();
    this.singleTableSelectionInstruction = "";
    this.manualManyToManyNetAmount = 0;
    this.manualManyToManyWithinTolerance = null;
    this.viewedTransaction = null;
  }

  isSingleTableCheckboxDisabled = (row: any): boolean => {
    if (this.model.action === "UNMATCH") {
      return false;
    }

    if (this.isManyToManyManualEnabled()) {
      return false;
    }

    if (!row) {
      return false;
    }

    if (this.isAlreadyPaired(row.id)) {
      return false;
    }

    if (!this.pendingSingleSelection) {
      return false;
    }

    if (this.pendingSingleSelection.id === row.id) {
      return false;
    }

    if (this.normalizeSource(row.source) === this.normalizeSource(this.pendingSingleSelection.source)) {
      return true;
    }

    return !this.isWithinTolerance(this.pendingSingleSelection, row);
  };

  onSingleTableSelectionToggle(event: { row: any; selected: boolean }): void {
    if (this.model.action === "UNMATCH") {
      const { row, selected } = event;
      const target = this.transactions.find(tx => tx.id === row?.id);
      if (!target) {
        return;
      }

      const partnerId = this.unmatchPairLookup.get(target.id);
      const partner = partnerId != null ? this.transactions.find(tx => tx.id === partnerId) : null;

      if (!selected) {
        target.selected = false;
        if (partner) {
          partner.selected = false;
          this.transactionsTable?.selection.deselect(partner);
        }

        this.pairedSingleSelections.delete(target.id);
        if (partnerId != null) {
          for (const [key, value] of Array.from(this.pairedSingleSelections.entries())) {
            if (key === partnerId || value === target.id || value === partnerId) {
              this.pairedSingleSelections.delete(key);
            }
          }
        }

        this.pendingSingleSelection = null;
        this.singleTableSelectionInstruction = "";
        this.syncSelectedTransactions();
        return;
      }

      target.selected = true;
      if (partner) {
        partner.selected = true;
        this.transactionsTable?.selection.select(partner);
        this.pairedSingleSelections.set(target.id, partner.id);
      } else {
        this.pairedSingleSelections.delete(target.id);
      }

      this.pendingSingleSelection = null;
      this.singleTableSelectionInstruction = "";
      this.syncSelectedTransactions();
      return;
    }

    if (this.isManyToManyManualEnabled()) {
      return;
    }

    const { row, selected } = event;
    const target = this.transactions.find(tx => tx.id === row?.id);

    if (!target) {
      return;
    }

    if (!selected) {
      if (this.pendingSingleSelection?.id === target.id) {
        this.pendingSingleSelection = null;
      }

      const partnerId = this.pairedSingleSelections.get(target.id);
      if (partnerId != null) {
        this.pairedSingleSelections.delete(target.id);
        const partner = this.transactions.find(tx => tx.id === partnerId);
        if (partner) {
          partner.selected = false;
          this.transactionsTable?.selection.deselect(partner);
        }
      } else {
        for (const [leftId, rightId] of this.pairedSingleSelections.entries()) {
          if (rightId === target.id) {
            this.pairedSingleSelections.delete(leftId);
            const partner = this.transactions.find(tx => tx.id === leftId);
            if (partner) {
              partner.selected = false;
              this.transactionsTable?.selection.deselect(partner);
            }
            break;
          }
        }
      }

      target.selected = false;
      this.updateSingleTableInstruction();
      this.syncSelectedTransactions();
      return;
    }

    if (!this.pendingSingleSelection) {
      target.selected = true;
      this.pendingSingleSelection = target;
      this.updateSingleTableInstruction();
      this.syncSelectedTransactions();
      return;
    }

    if (this.pendingSingleSelection.id === target.id) {
      target.selected = true;
      this.updateSingleTableInstruction();
      this.syncSelectedTransactions();
      return;
    }

    if (this.normalizeSource(target.source) === this.normalizeSource(this.pendingSingleSelection.source)) {
      target.selected = false;
      this.transactionsTable?.syncSelectionState();
      return;
    }

    if (!this.isWithinTolerance(this.pendingSingleSelection, target)) {
      const tolerance = this.getApplicableTolerance(this.pendingSingleSelection, target);
      this.notificationService.alertError(
        `Selected transaction is outside allowed tolerance (${tolerance}).`
      );
      target.selected = false;
      this.transactionsTable?.syncSelectionState();
      return;
    }

    const first = this.pendingSingleSelection;
    const second = target;
    const sourceTx = this.normalizeSource(first.source) === "SOURCE" ? first : second;
    const destinationTx = sourceTx.id === first.id ? second : first;

    this.pairedSingleSelections.set(sourceTx.id, destinationTx.id);
    first.selected = true;
    second.selected = true;
    this.pendingSingleSelection = null;
    this.updateSingleTableInstruction();
    this.syncSelectedTransactions();
  }

  onSingleTableSelectionChange(rows: any[]): void {
    if (this.suppressSingleTableSelectionChange) {
      return;
    }

    const currentPageIds = new Set(this.transactions.map(tx => tx.id));
    const currentPageRows = new Set(this.transactions);
    // SelectionModel retains row objects from earlier pages. Match by object identity
    // so a stale row with the same transaction ID cannot undo a current deselection.
    const rowsOnCurrentPage = rows.filter((row) => currentPageRows.has(row));

    if (this.model.action === "UNMATCH") {
      const selectedIds = new Set(rowsOnCurrentPage.map(row => row.id));
      this.transactions.forEach(tx => {
        tx.selected = selectedIds.has(tx.id);
      });
      this.pendingSingleSelection = null;
      this.singleTableSelectionInstruction = "";
      this.syncSelectedTransactions();
      return;
    }

    if (this.isManyToManyManualEnabled()) {
      const selectedIdsOnPage = new Set(rowsOnCurrentPage.map(row => row.id));
      const currentState = this.ensureCurrentGlSelectionState();
      const hadSelections = currentState.selectedIds.length > 0;
      const mergedSelectedIds = new Set<number>(currentState.selectedIds);
      currentPageIds.forEach((id) => mergedSelectedIds.delete(id));
      selectedIdsOnPage.forEach((id) => mergedSelectedIds.add(id));

      // Keep original row object references so DynamicTables selection highlighting remains in sync.
      this.transactions.forEach(tx => {
        tx.selected = mergedSelectedIds.has(tx.id);
      });
      this.pendingSingleSelection = null;
      this.pairedSingleSelections.clear();
      this.singleTableSelectionInstruction = "";

      currentState.selectedIds = Array.from(mergedSelectedIds);
      currentState.pairedSelections = [];
      currentState.pendingSelectionId = null;
      this.updateManyToManyContributions(
        currentState,
        currentPageIds,
        this.transactions.filter(tx => tx.selected),
      );
      this.updateManualManyToManyNetAmount(currentState.selectedContributions.values());
      currentState.netAmount = this.manualManyToManyNetAmount;
      currentState.withinTolerance = this.manualManyToManyWithinTolerance;
      if (!hadSelections && currentState.selectedIds.length > 0) {
        this.selectedTransactionsPanelOpen = true;
      }
      this.rebuildSelectionModel();
      return;
    }

    const selectedIdsOnPage = new Set(rowsOnCurrentPage.map(row => row.id));
    const currentlySelected = this.transactions.filter(tx => selectedIdsOnPage.has(tx.id));
    this.transactions = this.transactions.map(tx => ({
      ...tx,
      selected: selectedIdsOnPage.has(tx.id) || this.isAlreadyPaired(tx.id),
    }));

    if (this.pendingSingleSelection && currentPageIds.has(this.pendingSingleSelection.id) && !selectedIdsOnPage.has(this.pendingSingleSelection.id)) {
      this.pendingSingleSelection = null;
    }

    for (const [leftId, rightId] of Array.from(this.pairedSingleSelections.entries())) {
      const leftOnPage = currentPageIds.has(leftId);
      const rightOnPage = currentPageIds.has(rightId);
      const leftSelected = leftOnPage ? selectedIdsOnPage.has(leftId) : true;
      const rightSelected = rightOnPage ? selectedIdsOnPage.has(rightId) : true;
      if (leftSelected && rightSelected) {
        continue;
      }

      const counterpartId = leftSelected ? rightId : (rightSelected ? leftId : null);
      if (counterpartId != null && currentPageIds.has(counterpartId)) {
        selectedIdsOnPage.delete(counterpartId);
        const counterpart = this.transactions.find(tx => tx.id === counterpartId);
        if (counterpart) {
          counterpart.selected = false;
          this.transactionsTable?.selection.deselect(counterpart);
        }
      }

      this.pairedSingleSelections.delete(leftId);
    }

    if (!this.pendingSingleSelection && currentlySelected.length === 1 && !this.isAlreadyPaired(currentlySelected[0].id)) {
      this.pendingSingleSelection = currentlySelected[0];
    }

    this.updateSingleTableInstruction();
    this.syncSelectedTransactions();
  }

  private syncSelectedTransactions(): void {
    this.saveCurrentGlSelectionState();
    this.rebuildSelectionModel();
    this.suppressSingleTableSelectionChange = true;
    setTimeout(() => {
      this.transactionsTable?.syncSelectionState();
      this.suppressSingleTableSelectionChange = false;
    });
  }

  private getCurrentSelectionStateKey(): string {
    return this.selectedGlTabId != null ? `gl:${this.selectedGlTabId}` : "__module__";
  }

  private getCurrentGlSelectionState(): GlSelectionState | null {
    return this.glSelectionState.get(this.getCurrentSelectionStateKey()) || null;
  }

  private ensureCurrentGlSelectionState(): GlSelectionState {
    const key = this.getCurrentSelectionStateKey();
    const existing = this.glSelectionState.get(key);
    if (existing) {
      return existing;
    }

    const created: GlSelectionState = {
      selectedIds: [],
      selectedRows: new Map<number, any>(),
      selectedContributions: new Map<number, number>(),
      pairedSelections: [],
      pendingSelectionId: null,
      netAmount: 0,
      withinTolerance: null,
    };
    this.glSelectionState.set(key, created);
    return created;
  }

  private saveCurrentGlSelectionState(): void {
    const state = this.ensureCurrentGlSelectionState();
    const hadSelections = state.selectedIds.length > 0;
    state.pendingSelectionId = this.pendingSingleSelection?.id ?? null;
    state.netAmount = this.manualManyToManyNetAmount;
    state.withinTolerance = this.manualManyToManyWithinTolerance;

    if (this.isManyToManyManualEnabled()) {
      const currentPageIds = new Set(this.transactions.map((tx) => tx.id));
      const mergedSelectedIds = new Set<number>(state.selectedIds);
      currentPageIds.forEach((id) => mergedSelectedIds.delete(id));
      this.transactions
        .filter((tx) => tx.selected)
        .map((tx) => tx.id)
        .filter((id) => id != null)
        .forEach((id) => mergedSelectedIds.add(id));
      state.selectedIds = Array.from(mergedSelectedIds);
      this.updateManyToManyContributions(
        state,
        currentPageIds,
        this.transactions.filter((tx) => tx.selected),
      );
      this.updateManualManyToManyNetAmount(state.selectedContributions.values());
      state.netAmount = this.manualManyToManyNetAmount;
      state.withinTolerance = this.manualManyToManyWithinTolerance;
      state.pairedSelections = [];
      return;
    }

    state.pairedSelections = Array.from(this.pairedSingleSelections.entries()).map(([leftId, rightId]) => ({
      leftId,
      rightId,
    }));
    state.selectedIds = state.pairedSelections.flatMap((pair) => [pair.leftId, pair.rightId]);
    if (state.pendingSelectionId != null && !state.selectedIds.includes(state.pendingSelectionId)) {
      state.selectedIds.push(state.pendingSelectionId);
    }
    const currentPageIds = new Set(this.transactions.map((tx) => tx.id));
    currentPageIds.forEach((id) => state.selectedRows.delete(id));
    this.transactions
      .filter((tx) => tx.selected && tx.id != null)
      .forEach((tx) => state.selectedRows.set(tx.id, tx));
    if (!hadSelections && state.selectedIds.length > 0) {
      this.selectedTransactionsPanelOpen = true;
    }
  }

  private rebuildSelectionModel(): void {
    const transactionIds: number[] = [];
    const displayValues: string[] = [];

    for (const state of this.glSelectionState.values()) {
      if (this.isManyToManyManualEnabled()) {
        transactionIds.push(...state.selectedIds);
        displayValues.push(...state.selectedIds.map((id) => String(id)));
        continue;
      }

      for (const pair of state.pairedSelections) {
        transactionIds.push(pair.leftId, pair.rightId);
        displayValues.push(`${pair.leftId}-${pair.rightId}`);
      }
    }

    this.model.transactionIds = transactionIds;
    this.model.transactions = displayValues.join(", ");
  }

  private isAlreadyPaired(transactionId: number): boolean {
    if (this.pairedSingleSelections.has(transactionId)) {
      return true;
    }

    return Array.from(this.pairedSingleSelections.values()).includes(transactionId);
  }

  private normalizeSource(source: any): string {
    return String(source ?? "").trim().toUpperCase();
  }

  isManyToManyManualEnabled(): boolean {
    if (this.model.action !== "MATCH") {
      return false;
    }

    const selectedModuleTypeId = this.step1Form?.value?.moduleTypeId;
    if (!selectedModuleTypeId) {
      return false;
    }

    const selectedModule = this.moduleTypes.find(m => m.id === selectedModuleTypeId);
    return Boolean(selectedModule?.hasManyToManyManualMatching);
  }

  private isVarianceCheckEnabledForSelectedModule(): boolean {
    const selectedModuleTypeId = this.step1Form?.value?.moduleTypeId;
    if (!selectedModuleTypeId) {
      return false;
    }
    const selectedModule = this.moduleTypes.find(m => m.id === selectedModuleTypeId);
    return Boolean(selectedModule?.varianceCheck);
  }

  private isOpenManualMatchingEnabled(): boolean {
    const selectedModuleTypeId = this.step1Form?.value?.moduleTypeId;
    if (!selectedModuleTypeId) {
      return false;
    }
    const selectedModule = this.moduleTypes.find(m => m.id === selectedModuleTypeId);
    return Boolean(selectedModule?.openManualMatching);
  }

  isManualMatchSubmitDisabled(): boolean {
    if (!this.isManyToManyManualEnabled()) {
      return false;
    }
    if (this.isOpenManualMatchingEnabled()) {
      return false;
    }
    return this.manualManyToManyWithinTolerance === false;
  }

  private updateManyToManyContributions(
    state: GlSelectionState,
    currentPageIds: Set<number>,
    selectedRows: any[],
  ): void {
    currentPageIds.forEach((id) => {
      state.selectedContributions.delete(id);
      state.selectedRows.delete(id);
    });
    selectedRows.forEach((row) => {
      if (row?.id != null) {
        state.selectedContributions.set(row.id, this.getSignedManualMatchAmount(row));
        state.selectedRows.set(row.id, row);
      }
    });
  }

  get selectedTransactionsForCurrentGl(): any[] {
    const state = this.getCurrentGlSelectionState();
    if (!state) {
      return [];
    }
    const selectedIds = new Set(state.selectedIds);
    return Array.from(state.selectedRows.values()).filter((row) => selectedIds.has(row?.id));
  }

  get selectedTransactionsPopupColumns(): ManualMatchTableColumn[] {
    const columns = this.selectedTransactionColumnOptions.slice(0, 3);
    if (!columns.some((column) => column.field === "tranAmount")) {
      const amountColumn = this.availableTransactionColumns.find(
        (column) => column.field === "tranAmount",
      ) || this.defaultSelectableColumns.find((column) => column.field === "tranAmount");
      if (amountColumn) {
        columns.push(amountColumn);
      }
    }
    return columns;
  }

  formatSelectedTransactionValue(row: any, column: ManualMatchTableColumn): string {
    const value = column.formatter ? column.formatter(row) : row?.[column.field];
    return value == null || value === "" ? "-" : String(value);
  }

  removeSelectedTransaction(row: any): void {
    const id = row?.id;
    const state = this.getCurrentGlSelectionState();
    if (id == null || !state) {
      return;
    }

    const idsToRemove = new Set<number>([id]);
    if (!this.isManyToManyManualEnabled()) {
      const pair = state.pairedSelections.find((item) => item.leftId === id || item.rightId === id);
      if (pair) {
        idsToRemove.add(pair.leftId);
        idsToRemove.add(pair.rightId);
        state.pairedSelections = state.pairedSelections.filter((item) => item !== pair);
        this.pairedSingleSelections.delete(pair.leftId);
      }
      if (state.pendingSelectionId === id) {
        state.pendingSelectionId = null;
        this.pendingSingleSelection = null;
      }
    }

    state.selectedIds = state.selectedIds.filter((selectedId) => !idsToRemove.has(selectedId));
    idsToRemove.forEach((selectedId) => {
      state.selectedRows.delete(selectedId);
      state.selectedContributions.delete(selectedId);
      const visibleRow = this.transactions.find((tx) => tx.id === selectedId);
      if (visibleRow) {
        visibleRow.selected = false;
        this.transactionsTable?.selection.deselect(visibleRow);
      }
    });

    if (this.isManyToManyManualEnabled()) {
      this.updateManualManyToManyNetAmount(state.selectedContributions.values());
      state.netAmount = this.manualManyToManyNetAmount;
      state.withinTolerance = this.manualManyToManyWithinTolerance;
    }
    if (state.selectedIds.length === 0) {
      this.selectedTransactionsPanelOpen = false;
    }
    this.updateSingleTableInstruction();
    this.rebuildSelectionModel();
  }

  private getSignedManualMatchAmount(row: any): number {
    const amount = this.getNumericValue(row?.tranAmount) ?? 0;
    const type = String(row?.tranType ?? "").trim().toUpperCase();
    return type === "C" ? amount : type === "D" ? -amount : 0;
  }

  private updateManualManyToManyNetAmount(contributions: Iterable<number>): void {
    this.manualManyToManyNetAmount = Array.from(contributions).reduce(
      (runningTotal, contribution) => runningTotal + contribution,
      0,
    );

    const tolerance = this.getSelectedGlTolerance();
    if (tolerance == null) {
      this.manualManyToManyWithinTolerance = null;
      return;
    }

    this.manualManyToManyWithinTolerance =
      Math.abs(this.manualManyToManyNetAmount) <= Math.abs(tolerance);
  }

  private getSelectedGlTolerance(): number | null {
    if (this.selectedGlTabId == null) {
      return null;
    }
    const selectedTab = this.glTabs.find(tab => tab.id === this.selectedGlTabId);
    return this.getNumericValue(selectedTab?.tolerance) ?? 0;
  }

  private getNumericValue(value: any): number | null {
    if (value == null || value === "") {
      return null;
    }

    if (typeof value === "number") {
      return Number.isFinite(value) ? value : null;
    }

    const parsed = Number(String(value).replace(/,/g, "").trim());
    return Number.isFinite(parsed) ? parsed : null;
  }

  private getApplicableTolerance(first: any, second: any): number {
    const candidates = [
      first?.glTolerance,
      second?.glTolerance,
      first?.tolerance,
      second?.tolerance,
    ];

    for (const candidate of candidates) {
      const parsed = this.getNumericValue(candidate);
      if (parsed != null) {
        return parsed;
      }
    }

    return 0;
  }

  private isWithinTolerance(first: any, second: any): boolean {
    const tolerance = this.getApplicableTolerance(first, second);

    const firstAmount = this.getNumericValue(first?.tranAmount);
    const secondAmount = this.getNumericValue(second?.tranAmount);
    if (firstAmount == null || secondAmount == null) {
      return true;
    }

    return Math.abs(firstAmount - secondAmount) <= Math.abs(tolerance);
  }

  private updateSingleTableInstruction(): void {
    if (!this.pendingSingleSelection) {
      this.singleTableSelectionInstruction = "";
      return;
    }

    if (this.normalizeSource(this.pendingSingleSelection.source) === "SOURCE") {
      this.singleTableSelectionInstruction = "Source record selected. Select the corresponding record from destination.";
      return;
    }

    if (this.normalizeSource(this.pendingSingleSelection.source) === "DESTINATION") {
      this.singleTableSelectionInstruction = "Destination record selected. Select the corresponding record from source.";
      return;
    }

    this.singleTableSelectionInstruction = "Select the corresponding record from the opposite source.";
  }

  openDetail(row: any): void {
    this.viewedTransaction = row;
  }

  closeDetail(): void {
    this.viewedTransaction = null;
  }

  private _filterModuleTypes(value: string | LookupItem): LookupItem[] {
    if (value && typeof value === 'object') {
      return this.moduleTypes;
    }

    const filterValue = typeof value === 'string' ? value.toLowerCase() : '';
  
    return this.moduleTypes.filter(m => m.name.toLowerCase().includes(filterValue));
  }

  onModuleTypeSearchInput(event: Event): void {
    const searchText = (event.target as HTMLInputElement)?.value ?? '';
    const selectedModuleTypeId = this.step1Form.get('moduleTypeId')?.value;
    const selectedModule = this.moduleTypes.find(module => module.id === selectedModuleTypeId);

    if (selectedModule && selectedModule.name !== searchText) {
      this.step1Form.patchValue({ moduleTypeId: null }, { emitEvent: false });
      this.onLookupContextChanged();
    }
  }

  onModuleTypeSelected(event: any): void {
    const moduleType = event.option.value as LookupItem;
    this.moduleSelectionExplicit = true;
    this.step1Form.patchValue({
      moduleTypeId: moduleType.id,
      moduleTypeSearch: moduleType
    });
    this.initializeSelectedColumns();
    this.onLookupContextChanged();
    this.prepopulateReconDateForMatch();
  }
  displayModuleType = (item: LookupItem | string): string => {
    if (typeof item === 'string') {
      return item;
    }
    return item?.name || '';
  }
}
